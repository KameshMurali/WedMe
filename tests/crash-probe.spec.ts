import { test } from "@playwright/test";

const OFF: Record<string, string> = {
  "as it is": "",
  "scene alone": "",
  "one at a time": "",
  "plain opening": "",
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
      page.on("console", (m) => m.text().startsWith("GL") && console.log(`PROBE | ${size.width} | ${what} | ${m.text()} at ${y}, ${((Date.now() - began) / 1000).toFixed(1)}s`));
      await page.addInitScript((mode) => {
        const real = HTMLCanvasElement.prototype.getContext;
        const made: WebGLRenderingContext[] = [];
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
          if (kind !== "webgl") return (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
          const scene = Boolean(this.closest(".ws-fest-scene"));
          const img = this.parentElement?.querySelector("img");
          console.log(`GL ask ${scene ? "scene" : "photo"} ${img?.naturalWidth}x${img?.naturalHeight} box ${this.clientWidth}x${this.clientHeight}`);
          if (mode === "scene alone" && !scene) return null;
          if (mode === "one at a time") made.splice(0).forEach((gl) => gl.getExtension("WEBGL_lose_context")?.loseContext());
          const gl = (real as (...a: unknown[]) => unknown).call(this, kind, ...rest) as WebGLRenderingContext;
          console.log(`GL got ${Boolean(gl)}`);
          if (gl) made.push(gl);
          return gl;
        } as typeof real;
      }, what);
      await page.goto(`/dev/template-gallery/cinematic-modern/${what === "plain opening" ? "home-plain" : "home"}`, { waitUntil: "load" });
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
