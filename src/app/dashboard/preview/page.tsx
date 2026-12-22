import type { Route } from "next";
import Link from "next/link";
import { LayoutTemplate, PenSquare, Rocket, Settings2 } from "lucide-react";

import { DashboardUnavailableState } from "@/components/admin/dashboard-unavailable-state";
import { DraftFrame } from "@/components/admin/draft-frame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/server/auth/session";
import { getDraftSiteSnapshotForUser } from "@/server/services/site-snapshot";

export default async function DashboardPreviewPage() {
  const user = await requireUser();
  const snapshot = await getDraftSiteSnapshotForUser(user.id);
  if (!snapshot) {
    return (
      <DashboardUnavailableState
        section="Preview"
        title="We couldn't build the draft preview yet."
        description="The live preview is waiting on the latest workspace snapshot. Your session is still valid, so try again after opening another section or refreshing this page."
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="max-w-3xl">
          <Badge>Preview</Badge>
          <h1 className="mt-5 font-display text-5xl leading-tight text-[color:var(--text)]">
            See your draft as a guest will.
          </h1>
          <p className="mt-4 text-base leading-8 text-[color:var(--muted)]">
            This is your latest saved draft, in {snapshot.theme.templateName}. Guests keep seeing the published
            version until you publish again from Settings.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link href="/dashboard/templates">
              <LayoutTemplate className="h-4 w-4" />
              Edit theme
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/content">
              <PenSquare className="h-4 w-4" />
              Edit content
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/settings">
              <Settings2 className="h-4 w-4" />
              Publish settings
            </Link>
          </Button>
          <Button asChild>
            <Link href={`/${snapshot.site.slug}` as Route} target="_blank">
              <Rocket className="h-4 w-4" />
              Open public URL
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <DraftFrame src="/admin/draft" />
      </Card>
    </div>
  );
}
