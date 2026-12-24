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

const HOW = ["as it is", "as it is", "on the chip"];
for (let turn = 0; turn < 1050; turn += 1) {
  const how = HOW[turn % 3];
  test(`top ${turn}`, async ({ page }) => {
    test.setTimeout(50_000);
    const began = Date.now();
    const log: string[] = [];
    let done = false;
    const told = (end: string) => {
      if (done) return;
      done = true;
      console.log(`PROBE | ${how} | ${end} ${((Date.now() - began) / 1000).toFixed(1)}s | ${end === "whole" && turn > 9 ? "" : log.join(" ; ")}`);
    };
    page.on("crash", () => told("CRASH"));
    // Said, and then a wait on the server, so the last word before a freeze is not lost.
    page.on("console", (m) => m.text().startsWith("W ") && log.push(`${((Date.now() - began) / 1000).toFixed(1)} ${m.text().slice(2)}`));
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addInitScript((off) => {
      const count: Record<string, number> = {};
      const began = performance.now();
      const beat = setInterval(() => (performance.now() - began > 5500 ? clearInterval(beat) : console.log(`W beat ${Math.round(performance.now())}`)), 250);
      document.addEventListener("load", (e) => e.target instanceof HTMLImageElement && console.log(`W img ${e.target.currentSrc.split("%2F").pop()?.slice(0, 40)} ${e.target.naturalWidth}`), true);
      const say = (what: string, most = 3) => {
        count[what] = (count[what] ?? 0) + 1;
        if (count[what] > most) return;
        console.log(`W ${what}`);
        const ask = new XMLHttpRequest();
        ask.open("GET", `/icon.png?${count[what]}${encodeURIComponent(what)}`, false);
        try { ask.send(); } catch {}
      };
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        const which = `${kind} ${this.className} ${this.width}x${this.height}`;
        say(`ask ${which}`);
        if (off === "on the chip" && this.className === "ws-air") rest = [];
        if (off === "no chip" && kind === "webgl") return null;
        if (off === "no air" && kind === "2d" && !(rest[0] as { willReadFrequently?: boolean })?.willReadFrequently) return null;
        const got = (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
        say(`got ${which}`);
        return got;
      } as typeof real;
      const wrap = (on: object, names: string[]) => {
        for (const name of names) {
          const was = (on as Record<string, (...a: unknown[]) => unknown>)[name];
          (on as Record<string, unknown>)[name] = function (...a: unknown[]) {
            say(`> ${name}`, 2);
            const out = was.apply(this, a);
            say(`< ${name}`, 2);
            return out;
          };
        }
      };
      wrap(WebGLRenderingContext.prototype, ["linkProgram", "getProgramParameter", "texImage2D", "drawArrays"]);
      wrap(CanvasRenderingContext2D.prototype, ["getImageData", "putImageData", "drawImage", "clearRect"]);
      wrap(HTMLImageElement.prototype, ["decode"]);
    }, how);
    if (how === "no streak" || how === "no opening") await page.addInitScript((what) => document.addEventListener("DOMContentLoaded", () => {
      const css = document.createElement("style");
      css.textContent = what === "no streak" ? ".ws-streak{display:none!important}" : ".ws-opening{display:none!important}";
      document.head.append(css);
    }), how);
    if (how === "plain air") await page.addInitScript(() => {
      Object.defineProperty(CanvasRenderingContext2D.prototype, "globalCompositeOperation", { get: () => "source-over", set: () => {} });
    });
    await page.goto(`/dev/template-gallery/${how.includes("-") ? how : "cinematic-modern"}/home`, { waitUntil: "load" });
    try {
      await page.waitForTimeout(5000);
      await page.evaluate(() => document.getAnimations().length);
      told("whole");
    } catch (error) {
      told(`closed (${String(error).slice(0, 60)})`);
    }
  });
}
