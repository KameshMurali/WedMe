import type { UserRole } from "@prisma/client";
import { cache } from "react";
import { type JWTPayload, SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { authCookieName } from "@/lib/constants";
import { env } from "@/lib/env";
import { demoCurrentUser, isDemoUserId } from "@/server/services/demo-site";

const sessionKey = new TextEncoder().encode(env.AUTH_SECRET);
const sessionMaxAge = 60 * 60 * 24 * 14;

// Dashboard sessions and guest site-unlock cookies are signed with the SAME key
// (both derive from AUTH_SECRET: see src/server/services/site-access.ts). Until
// this audience existed, neither verifier checked what a token was FOR, so an
// unlock cookie — which any guest at a password-protected wedding is handed
// legitimately — verified as a session when pasted into the session cookie.
//
// Verification now REQUIRES it. When the audience was introduced it was minted
// but not required, because requiring it would have invalidated every session
// and every guest unlock already in the wild; the hole was closed by validating
// the payload instead (isSessionPayload below), which an unlock token can never
// satisfy.
//
// We did not wait the 14 and 30 days for those tokens to age out. AUTH_SECRET
// was rotated in the same deploy that turned this check on, and rotation
// invalidates every previously issued token on the signature alone — so the
// audience requirement costs nothing on top of a forced logout that was already
// happening. Paying that cost once is why these two changes shipped together.
//
// This is defence in depth, not the fix for the original hole: isSessionPayload
// still stands and is what makes an unlock token unusable here. The audience
// matters for what comes NEXT — it is structural rather than shape-based, so a
// third token type that happens to carry userId/email/role could not be
// replayed as a session the way the unlock token was.
const SESSION_AUDIENCE = "tnb:session";

export type SessionPayload = {
  userId: string;
  email: string;
  role: UserRole;
};

export async function createSessionToken(payload: SessionPayload) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setAudience(SESSION_AUDIENCE)
    .setExpirationTime(`${sessionMaxAge}s`)
    .sign(sessionKey);
}

// `jwtVerify<SessionPayload>` is a TypeScript assertion, not a runtime check:
// it validates the SIGNATURE and nothing about the claims. Any token signed with
// this key used to be accepted as a session whatever it contained.
//
// Measured consequence, before this guard: a guest's unlock cookie (payload
// `{ siteId }`) verified, `session.userId` came back `undefined`, and
// `prisma.user.findUnique({ where: { id: undefined } })` threw a
// PrismaClientValidationError — which the catch below turned into an
// authenticated user with `id: undefined`. Every `...ForUser(undefined)` lookup
// then dropped its tenant predicate, because Prisma strips `undefined` filter
// fields: `where: { couple: { primaryUserId: undefined } }` compiled to
// `SELECT ... FROM "WeddingSite" WHERE 1=1 LIMIT 1` and returned an ARBITRARY
// tenant's site, exposing another wedding's full guest list over
// /api/dashboard/rsvps/export.
function isSessionPayload(payload: JWTPayload): payload is JWTPayload & SessionPayload {
  return (
    typeof payload.userId === "string" &&
    payload.userId.length > 0 &&
    typeof payload.email === "string" &&
    payload.email.length > 0 &&
    typeof payload.role === "string" &&
    payload.role.length > 0
  );
}

export async function verifySessionToken(token: string) {
  // Algorithms pinned. With a symmetric key jose already refuses `none` and
  // will not use this key for RSA, so this is hygiene rather than a live fix —
  // but it keeps the guarantee local instead of depending on that behaviour.
  const { payload } = await jwtVerify(token, sessionKey, {
    algorithms: ["HS256"],
    audience: SESSION_AUDIENCE,
  });

  if (!isSessionPayload(payload)) {
    throw new Error("Token verified but is not a session token.");
  }

  return payload;
}

const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: sessionMaxAge,
} as const;

// The cookie as data, so a Route Handler can attach it to a NextResponse.
//
// setSessionCookie below goes through next/headers `cookies()`, which only
// works inside a Server Action or Route Handler. A Route Handler that returns a
// redirect is better served setting the cookie on the response object directly,
// and both paths must agree on the options or sessions silently differ in
// lifetime or scope depending on how you signed in.
export async function buildSessionCookie(payload: SessionPayload) {
  return {
    name: authCookieName,
    value: await createSessionToken(payload),
    options: sessionCookieOptions,
  };
}

export async function setSessionCookie(payload: SessionPayload) {
  const cookie = await buildSessionCookie(payload);
  const cookieStore = await cookies();
  cookieStore.set(cookie.name, cookie.value, cookie.options);
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(authCookieName);
}

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(authCookieName)?.value;

  if (!token) {
    return null;
  }

  try {
    return await verifySessionToken(token);
  } catch {
    return null;
  }
}

const loadCurrentUser = cache(async () => {
  const session = await getSession();
  if (!session) return null;

  if (isDemoUserId(session.userId)) {
    return demoCurrentUser;
  }

  try {
    const { prisma } = await import("@/server/prisma");

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    return user;
  } catch (error) {
    // Deliberate availability tradeoff: a Postgres blip should not sign everyone
    // out. It is only sound because getSession has already validated that the
    // payload carries a real userId, email and role — this used to be reachable
    // with `userId: undefined` and it MINTED an authenticated identity from a
    // token that was never a session.
    //
    // A validation error is a bug in a query, not an outage, so never fall back
    // on one: that is precisely the error that was being swallowed.
    const name = error instanceof Error ? error.constructor.name : "";
    if (name === "PrismaClientValidationError") {
      console.error("getCurrentUser: invalid query, refusing to synthesize a user", error);
      return null;
    }

    console.error("getCurrentUser failed", error);
    return {
      id: session.userId,
      email: session.email,
      role: session.role,
    };
  }
});

export async function getCurrentUser() {
  return loadCurrentUser();
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return user;
}

// Admin = DB role ADMIN, or email present in the ADMIN_EMAILS allowlist.
// The allowlist lets you grant access via an env var without a DB write.
export function isAdminEmail(email: string): boolean {
  const allow = (env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allow.includes(email.trim().toLowerCase());
}

export function isAdminUser(
  user: { role: UserRole; email: string } | null | undefined,
): boolean {
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  return isAdminEmail(user.email);
}

export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdminUser(user)) {
    // Hide existence from non-admins.
    redirect("/dashboard");
  }
  return user;
}
