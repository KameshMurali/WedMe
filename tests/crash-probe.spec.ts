import { test } from "@playwright/test";

const OFF: Record<string, string> = {
  "as it is": "",
  "no mask on the scene": ".ws-fest-scene{mask-image:none!important;-webkit-mask-image:none!important}",
  "no scene": ".ws-fest-scene{display:none!important}",
  "no flames on the scene": ".ws-fest-scene .ws-living{display:none!important}",
  "no streaks": ".ws-crest::before,.ws-crest::after{display:none!important}",
  "no grid": ".ws[data-suite] .ws-fest-events article[data-image][data-image][data-image],.ws[data-suite] article[data-image] .ws-event-text[class],.ws[data-suite] article[data-image] .ws-event-text[class] > div{display:block!important}",
  "no graphics chip": "",
  "no scene shade": ".ws-fest-scene::after{display:none!important}",
  "no poster shade": ".ws-event-image::after{display:none!important}",
  "no heading streak": ".ws h2::after,.ws h1::after{display:none!important}",
  "no names writing": ".ws h4,.ws h3{animation:none!important;mask-image:none!important;-webkit-mask-image:none!important;opacity:1!important}",
};

test.beforeEach(async ({ page }) => {
  await page.route(
    (url) => url.pathname.startsWith("/dev/template-gallery/"),
    async (route) => {
      if (route.request().resourceType() !== "document") return route.continue();
      const response = await route.fetch();
      const headers = response.headers();
      const csp = headers["content-security-policy"];
      if (csp) headers["content-security-policy"] = csp.replace(/;?\s*upgrade-insecure-requests/, "");
      await route.fulfill({ response, headers });
    },
  );
});

for (const size of [{ width: 390, height: 664 }, { width: 1280, height: 800 }]) {
  for (const [what, css] of Object.entries(OFF)) {
    test(`${what} ${size.width}`, async ({ page }) => {
      const began = Date.now();
      let y = 0;
      let done = false;
      const told = (how: string) => {
        if (!done) console.log(`PROBE | ${size.width} | ${what} | ${how} at ${y}, ${((Date.now() - began) / 1000).toFixed(1)}s`);
        done = true;
      };
      page.on("crash", () => told("CRASH"));
      await page.setViewportSize(size);
      if (what === "no graphics chip") {
        await page.addInitScript(() => {
          const real = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
            return kind === "webgl" ? null : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
          } as typeof real;
        });
      }
      await page.goto("/dev/template-gallery/cinematic-modern/home", { waitUntil: "load" });
      if (css) await page.addStyleTag({ content: css });
      await page.waitForTimeout(6000);
      try {
        const marks = await page.evaluate(() => [...document.querySelectorAll(".ws h2, .ws h3, .ws h4, .ws-invite")].map((el) => `${(el.textContent ?? "").trim().slice(0, 12)}:${Math.round(el.getBoundingClientRect().top + scrollY)}`));
        const seen = await page.evaluate(() => document.documentElement.scrollHeight);
        if (what === "as it is") console.log(`PROBE | ${size.width} | marks | ${seen} | ${marks.join(" ")}`);
        for (y = 0; y < seen - size.height; y += Math.round(size.height * 0.8)) {
          await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
          await page.waitForTimeout(2400);
          await page.evaluate(() => document.getAnimations().length);
        }
        told("whole");
      } catch (error) {
        told(`closed (${String(error).slice(0, 60)})`);
      }
    });
  }
}
