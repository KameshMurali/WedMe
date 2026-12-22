import { notFound } from "next/navigation";

import { SiteShell } from "@/components/public/site-shell";
import { WeddingHome } from "@/components/public/wedding-home";
import { demoSiteSnapshot } from "@/server/services/demo-site";
import { devHarnessEnabled } from "@/lib/dev-harness";
import { findTemplateByKey, templateRegistry } from "@/lib/template-registry";
import type { SiteSnapshot } from "@/types";

// Renders the demo snapshot under any template, so every design can be looked
// at side by side without a database and without clicking through the
// customizer sixteen times.
//
// Opt-in only, via TEMPLATE_GALLERY=1. The gallery is a verification and
// screenshot harness — it is what the CI thumbnail job will drive — and it has
// no business answering on the live site, so it 404s there (see lib/dev-harness).
//
// Gated on an explicit flag rather than NODE_ENV because the thumbnails have to
// be captured from a PRODUCTION build: React's development build needs eval(),
// which a hardened CSP blocks, and the resulting hydration failure freezes every
// scroll-triggered animation on the page mid-entrance.
export const dynamic = "force-static";

export function generateStaticParams() {
  return templateRegistry.map((template) => ({ templateKey: template.key }));
}

export default async function TemplateGalleryPage({
  params,
}: {
  params: Promise<{ templateKey: string }>;
}) {
  if (!devHarnessEnabled()) notFound();

  const { templateKey } = await params;
  const template = templateRegistry.find((entry) => entry.key === templateKey);
  if (!template) notFound();

  // findTemplateByKey falls back to classic-elegant on an unknown key, which
  // would quietly render the wrong design; the lookup above has already ruled
  // that out, so this only resolves the defaults.
  const defaults = findTemplateByKey(template.key).themeDefaults;

  const snapshot = {
    ...demoSiteSnapshot,
    // The hero photo belongs to the couple, not to the template. Stripping it
    // here shows the design's own photograph, which is what a couple sees the
    // moment they apply it.
    site: { ...demoSiteSnapshot.site, heroImageUrl: null, heroVideoUrl: null },
    theme: { ...demoSiteSnapshot.theme, ...defaults, templateKey: template.key },
  } as unknown as SiteSnapshot;

  return (
    <SiteShell snapshot={snapshot} activeHref={`/dev/template-gallery/${template.key}`}>
      <WeddingHome snapshot={snapshot} />
    </SiteShell>
  );
}
