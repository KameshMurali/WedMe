import { test } from "@playwright/test";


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

for (let turn = 0; turn < 24; turn += 1) {
  test(`watch ${turn}`, async ({ page }) => {
    const size = turn % 3 === 0 ? { width: 1440, height: 800 } : { width: 1280, height: 800 };
    const design = turn % 4 === 3 ? "minimal-luxury" : "cinematic-modern";
    const began = Date.now();
    const log: string[] = [];
    let y = 0;
    let done = false;
    const told = (how: string) => {
      if (done) return;
      done = true;
      console.log(`PROBE | ${turn} ${design} ${size.width} | ${how} at ${y}, ${((Date.now() - began) / 1000).toFixed(1)}s | ${how === "whole" ? "" : log.slice(-14).join(" ; ")}`);
    };
    page.on("crash", () => told("CRASH"));
    page.on("console", (m) => m.text().startsWith("W ") && log.push(`${((Date.now() - began) / 1000).toFixed(1)} ${m.text().slice(2)}`));
    await page.setViewportSize(size);
    await page.addInitScript(() => {
      const say = (what: string) => console.log(`W ${what}`);
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        say(`canvas ${kind} ${this.className}`);
        return (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
      } as typeof real;
      document.addEventListener("load", (e) => e.target instanceof HTMLImageElement && say(`img ${decodeURIComponent(e.target.currentSrc).split("/").pop()?.slice(0, 40)}`), true);
      for (const kind of ["animationstart", "animationend"]) document.addEventListener(kind, (e) => say(`${kind.slice(9)} ${(e as AnimationEvent).animationName} ${(e.target as HTMLElement).className}`.slice(0, 60)), true);
      let last = performance.now();
      setInterval(() => {
        const now = performance.now();
        if (now - last > 900) say(`gap ${Math.round(now - last)}`);
        last = now;
      }, 200);
    });
    await page.goto(`/dev/template-gallery/${design}/home`, { waitUntil: "load" });
    try {
      await page.waitForTimeout(6000);
      const seen = await page.evaluate(() => document.documentElement.scrollHeight);
      for (y = 0; y < Math.min(seen - size.height, 6400); y += 640) {
        await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
        await page.waitForTimeout(1600);
        await page.evaluate(() => document.getAnimations().length);
      }
      told("whole");
    } catch (error) {
      told(`closed (${String(error).slice(0, 60)})`);
    }
  });
}
