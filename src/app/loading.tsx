"use client";

import { usePathname } from "next/navigation";

import { SiteLoading } from "@/components/public/site-loading";
import { Spinner } from "@/components/ui/spinner";

// The product's own addresses. Anything else at the top level is a couple's.
const OURS = new Set([
  "",
  "about",
  "admin",
  "dashboard",
  "dev",
  "forgot-password",
  "login",
  "pricing",
  "privacy",
  "register",
  "reset-password",
  "templates",
  "terms",
  "unlock",
  "verify-email",
]);

// The fallback for every top-level route. A wedding's own layout looks its
// couple up before anything under it can render, so a guest opening an
// invitation sees this one first, and it must not be in our colours.
export default function RootLoading() {
  const first = usePathname()?.split("/")[1] ?? "";
  if (!OURS.has(first)) return <SiteLoading />;
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <Spinner className="h-8 w-8" />
        <p role="status" className="text-sm uppercase tracking-[0.22em] text-[color:var(--muted)]">
          Loading
        </p>
      </div>
    </div>
  );
}
