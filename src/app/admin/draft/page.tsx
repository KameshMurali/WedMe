import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SiteShell } from "@/components/public/site-shell";
import { WeddingHome } from "@/components/public/wedding-home";
import { requireUser } from "@/server/auth/session";
import { getDraftSiteSnapshotForUser } from "@/server/services/site-snapshot";

export const metadata: Metadata = { title: "Draft preview", robots: { index: false, follow: false } };

// The signed-in couple's own draft, as a whole page of its own.
//
// It is shown inside a frame on /dashboard/preview. A frame has a real width, so
// the phone view there is what a phone shows; rendering the site straight into
// the dashboard could only ever show the laptop layout squeezed. It sits under
// /admin because that word is already reserved, so it can never take the address
// of somebody's wedding, and outside /dashboard so the dashboard's own layout
// does not wrap it.
export default async function DraftPage() {
  const user = await requireUser();
  const snapshot = await getDraftSiteSnapshotForUser(user.id);
  if (!snapshot) notFound();
  return (
    <SiteShell snapshot={{ ...snapshot, ownerPreview: true }} embedded>
      <WeddingHome snapshot={{ ...snapshot, ownerPreview: true }} />
    </SiteShell>
  );
}
