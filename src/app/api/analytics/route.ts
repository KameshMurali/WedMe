import { type Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/server/prisma";
import { consumeRateLimit } from "@/server/security/rate-limit";

// Serialized `metadata` is capped so an unauthenticated caller cannot use this
// endpoint to write arbitrarily large JSON blobs. Nothing sends metadata today
// — SiteActivityTracker posts slug/type/path only, and the RSVP, message and
// upload events are written server-side inside their own routes — so this is a
// ceiling on an unused field rather than a limit on real traffic.
const MAX_METADATA_BYTES = 2048;

const analyticsSchema = z.object({
  slug: z.string().min(3).transform((value) => value.trim().toLowerCase()),
  type: z.enum(["PAGE_VIEW", "CTA_CLICK", "RSVP_SUBMITTED", "MESSAGE_SUBMITTED", "UPLOAD_SUBMITTED"]),
  // Bounded: `path` is attacker-controlled and goes straight into a TEXT column.
  path: z.string().max(512).optional(),
  metadata: z.unknown().optional(),
});

function metadataWithinLimit(metadata: unknown) {
  if (metadata === undefined || metadata === null) {
    return true;
  }

  try {
    return JSON.stringify(metadata).length <= MAX_METADATA_BYTES;
  } catch {
    // Circular or otherwise unserializable — Prisma would reject it anyway.
    return false;
  }
}

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = analyticsSchema.safeParse(json);

    // The limit is consumed BEFORE the site lookup, so a flood costs one bucket
    // upsert rather than a bucket upsert plus an indexed lookup plus an insert.
    //
    // 60 events per 10 minutes per (IP, user-agent, slug). A guest reading a
    // wedding site fires one PAGE_VIEW per mount, so a single visitor never
    // approaches this; the headroom is for several guests sharing one office or
    // hotel NAT with the same browser version, who share a bucket because
    // getClientIp can only see the one forwarded address. Being wrong in the
    // strict direction costs a page-view count, which is the whole point of the
    // endpoint, while 60 still caps a flood at 8,640 rows/day per key instead
    // of the unbounded writes this replaces.
    //
    // Fails open, like the other guest paths: a limiter outage must not silently
    // stop page views being recorded, and during a database outage the insert
    // below fails regardless.
    const rateLimit = await consumeRateLimit({
      action: "analytics_event",
      source: request,
      limit: 60,
      windowMs: 10 * 60 * 1000,
      keyParts: [parsed.success ? parsed.data.slug : "unknown"],
    });

    if (!rateLimit.ok) {
      // 429 rather than the usual `{ ok: true }`: the caller discards the
      // response either way, so this breaks no render, and it gives any future
      // client something honest to back off on.
      return NextResponse.json(
        { error: "Too many analytics events from this connection." },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfterSeconds),
          },
        },
      );
    }

    if (!parsed.success || !metadataWithinLimit(parsed.data.metadata)) {
      return NextResponse.json({ ok: true });
    }

    const site = await prisma.weddingSite.findUnique({
      where: { slug: parsed.data.slug },
      select: { id: true },
    });

    if (!site) {
      return NextResponse.json({ ok: true });
    }

    await prisma.analyticsEvent.create({
      data: {
        weddingSiteId: site.id,
        type: parsed.data.type,
        path: parsed.data.path ?? null,
        metadata: parsed.data.metadata as Prisma.InputJsonValue | undefined,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    // Analytics must never break a page render, so we still return ok — but log
    // server-side so failures are observable instead of silently swallowed.
    console.error("analytics event failed", error);
    return NextResponse.json({ ok: true });
  }
}
