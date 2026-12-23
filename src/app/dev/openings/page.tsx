import type { CSSProperties } from "react";
import { notFound } from "next/navigation";

import { HeroSection } from "@/components/public/hero";
import { ShapeClip } from "@/components/public/hero-shapes";
import { devHarnessEnabled } from "@/lib/dev-harness";
import { motionFor } from "@/lib/template-motion";
import { templateRegistry } from "@/lib/template-registry";
import { siteStyle } from "@/lib/wedding-theme";
import { demoSiteSnapshot } from "@/server/services/demo-site";
import type { SiteSnapshot } from "@/types";

import { Stepper } from "./stepper";

export const dynamic = "force-dynamic";

/**
 * All sixteen openings on one screen, stopped at the same moment, with a button
 * that moves time on. An animation cannot be reviewed from a screenshot taken
 * "about halfway"; this one can be asked for 1.4 seconds and give 1.4 seconds.
 *
 *   ?at=1400                     start at that moment (6000: every cover is gone)
 *   ?only=temple-gold,atoll-white  just these, larger
 */
export default async function OpeningsPage({ searchParams }: { searchParams: Promise<{ only?: string; at?: string }> }) {
  if (!devHarnessEnabled()) notFound();
  const { only, at } = await searchParams;
  const shown = only ? templateRegistry.filter((entry) => only.split(",").includes(entry.key)) : templateRegistry;
  const columns = Math.ceil(Math.sqrt(shown.length));

  return (
    <main style={{ height: "100svh", overflow: "hidden", background: "#111" }}>
      <Stepper from={Number(at) || 0} />
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, 1fr)`, height: "100%" }}>
        {shown.map((template) => {
          const theme = { ...demoSiteSnapshot.theme, ...template.themeDefaults, templateKey: template.key };
          const snapshot = {
            ...demoSiteSnapshot,
            site: { ...demoSiteSnapshot.site, slug: `openings-${template.key}`, heroImageUrl: null, heroVideoUrl: null },
            theme,
          } as unknown as SiteSnapshot;
          return (
            <div key={template.key} style={{ position: "relative", overflow: "hidden" }}>
              <div
                className="theme-scope ws"
                data-face={template.themeDefaults.headingFontKey}
                data-button={template.themeDefaults.buttonVariant}
                data-unveil={motionFor(template.key).unveil}
                style={
                  {
                    ...siteStyle(snapshot.theme),
                    position: "absolute",
                    inset: 0,
                    width: `${columns * 100}%`,
                    minHeight: 0,
                    height: `${columns * 100}%`,
                    transform: `scale(${1 / columns})`,
                    transformOrigin: "0 0",
                  } as CSSProperties
                }
              >
                {template.hero.shape ? <ShapeClip shape={template.hero.shape} /> : null}
                <HeroSection snapshot={snapshot} cover="stage" />
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
