import { ComingSoonPage } from "@/components/public/coming-soon";
import { SiteShell } from "@/components/public/site-shell";
import { WeddingHome } from "@/components/public/wedding-home";
import { leaveMissingSite } from "@/server/services/site-access";
import { getPublicSiteStatus, getPublishedSiteSnapshot } from "@/server/services/site-snapshot";

export default async function WeddingHomePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const snapshot = await getPublishedSiteSnapshot(slug);

  if (!snapshot) {
    // Snapshot is null either because the slug doesn't exist OR because the
    // site exists but is still a draft (and the visitor isn't the owner).
    // Differentiate so we can show a friendly "coming soon" page instead of a
    // dead-end 404 for new accounts whose welcome email URL hasn't been
    // published yet.
    const status = await getPublicSiteStatus(slug);
    if (status.exists && !status.isPublished) {
      return (
        <ComingSoonPage
          brandName={status.brandName}
          coupleNames={status.coupleNames}
          weddingDate={status.weddingDate}
        />
      );
    }
    return leaveMissingSite(slug);
  }

  return (
    <SiteShell snapshot={snapshot} activeHref={`/${slug}`}>
      <WeddingHome snapshot={snapshot} cover="page" />
    </SiteShell>
  );
}
