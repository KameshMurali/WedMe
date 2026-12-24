import { expect, test, type Page } from "@playwright/test";

import { templateRegistry } from "../src/lib/template-registry";

/**
 * One design looked at before it is worked on: the sample wedding in every engine at the window sizes
 * guests have. A page standing still must be a finished page, in all of them, so
 * this stops as a reader does and looks at what is on the screen. It prints what
 * it measures as well (SURVEY lines), because a job log is how it gets read.
 * Nothing is ever submitted.
 */
test.skip(!process.env.PLAYWRIGHT_EXTERNAL_SERVER, "needs a production server (PLAYWRIGHT_EXTERNAL_SERVER=1)");
test.describe.configure({ timeout: 200_000 });

const DEMO = `/dev/template-gallery/${process.env.SURVEY_DESIGN ?? "floral-romantic"}`;
const HOME = `${DEMO}/home`;
const PAGES = ["/home", "/events", "/schedule", "/story", "/experience", "/gallery", "/registry", "/wishes", "/rsvp"];

const SIZES = [
  { label: "small-android", width: 360, height: 640 },
  { label: "iphone", width: 390, height: 664 },
  { label: "iphone-max", width: 430, height: 745 },
  { label: "phone-sideways", width: 844, height: 390 },
  { label: "tablet", width: 820, height: 1106 },
  { label: "windows-150", width: 1280, height: 585 },
  { label: "macbook", width: 1440, height: 800 },
  { label: "wide", width: 1920, height: 950 },
] as const;

// WebKit upgrades this plain-HTTP test server to HTTPS and then finds nothing
// there, so that one directive is dropped for it (see homepage-motion.spec.ts).
test.beforeEach(async ({ page, browserName }) => {
  if (browserName !== "webkit") return;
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

const say = (...parts: unknown[]) => console.log(["SURVEY", ...parts].join(" | "));

async function settle(page: Page, y: number) {
  await page.evaluate(async (top) => {
    window.scrollTo({ top, behavior: "instant" });
    await new Promise((done) => setTimeout(done, 160));
  }, y);
}

for (const size of SIZES) {
  test(`home @ ${size.label}`, async ({ page, browserName }) => {
    const where = `${browserName} ${size.label}`;
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message.slice(0, 120)));
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(HOME, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(6000);

    const first = await page.evaluate(() => {
      const bottom = (s: string) => Math.round(document.querySelector(s)?.getBoundingClientRect().bottom ?? -1);
      const bar = [...document.querySelectorAll<HTMLElement>("body *")].find((el) => getComputedStyle(el).position === "fixed" && el.innerText?.includes("RSVP"));
      const hero = document.querySelector<HTMLElement>(".ws-hero")!;
      return {
        timelines: CSS.supports("animation-timeline: view()"),
        pageHeight: document.documentElement.scrollHeight,
        screens: +(document.documentElement.scrollHeight / innerHeight).toFixed(1),
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        root: getComputedStyle(document.documentElement).backgroundColor,
        body: getComputedStyle(document.body).backgroundColor,
        design: getComputedStyle(document.querySelector(".ws")!).backgroundColor,
        photoBottom: bottom(".ws-hero-photo"),
        namesBottom: bottom(".ws-hero h1"),
        replyBottom: Math.round([...hero.querySelectorAll("a")].find((a) => a.textContent?.trim() === "RSVP")?.getBoundingClientRect().bottom ?? -1),
        window: innerHeight,
        opacity: getComputedStyle(hero.querySelector("h1")!).opacity,
        bar: bar ? Math.round(bar.getBoundingClientRect().height) : 0,
      };
    });
    say(where, "first", JSON.stringify(first));

    expect.soft(first.wide, "the page must not scroll sideways").toBe(0);
    expect.soft(first.body, "past its edges the page is the design's own paper").toBe(first.design);
    expect.soft(first.namesBottom, "both names are on the first screen").toBeLessThanOrEqual(first.window);

    // Walk down, stopping each time as a reader does.
    const seen = await page.evaluate(() => document.documentElement.scrollHeight);
    const unfinished = new Set<string>();
    for (let y = 0; y < seen - size.height; y += Math.round(size.height * 0.8)) {
      await settle(page, y);
      await page.waitForTimeout(2300);
      const rest = await page.evaluate(() => {
        const names = /^ws-(write|unveil|ink|stretch|land)$/;
        const inView = (el: Element) => {
          const r = el.getBoundingClientRect();
          return r.height > 0 && r.top < innerHeight * 0.88 && r.bottom > 0 && r.left < innerWidth - 24 && r.right > 0;
        };
        const waiting = [...document.querySelectorAll<HTMLElement>('[data-arrive="wait"]')].filter(inView);
        const moving = document
          .getAnimations()
          .filter((a) => names.test((a as CSSAnimation).animationName ?? "") && a.playState !== "finished")
          .map((a) => (a.effect as KeyframeEffect).target)
          .filter((el): el is HTMLElement => Boolean(el) && inView(el!));
        return [...waiting, ...moving].map((el) => `${el.tagName}.${el.className} ${el.innerText?.slice(0, 20) ?? ""}`.trim());
      });
      rest.forEach((what) => unfinished.add(what));
    }
    say(where, "unfinished at rest", JSON.stringify([...unfinished]));
    expect.soft([...unfinished], "a page standing still is finished").toEqual([]);

    const end = await page.evaluate(() => {
      // A mask or a clip stops at the box, so the box has to hold the tails.
      const ctx = document.createElement("canvas").getContext("2d")!;
      const clipped = [...document.querySelectorAll<HTMLElement>(".ws h1, .ws h2, .ws h4")].flatMap((el) => {
        const s = getComputedStyle(el);
        const text = el.innerText.split("\n")[0];
        if (!el.closest(".ws-section, .ws-reply, .ws-hero") || !/[gjpqy]/.test(text) || el.closest(".ws-times")) return [];
        ctx.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        const m = ctx.measureText(text);
        const line = parseFloat(s.lineHeight);
        const room = m.fontBoundingBoxDescent - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent - line) / 2;
        const over = m.actualBoundingBoxDescent - room - parseFloat(s.paddingBottom);
        return over > 0.5 ? [`${text.slice(0, 20)} -${over.toFixed(1)}px`] : [];
      });
      const pics = [...document.querySelectorAll<HTMLImageElement>(".ws img")];
      const names = pics.map((i) => decodeURIComponent(i.currentSrc || i.src).replace(/.*url=/, "").replace(/&.*/, "").split("/").pop() ?? "");
      const count: Record<string, number> = {};
      names.forEach((n) => (count[n] = (count[n] ?? 0) + 1));
      const small = [...document.querySelectorAll<HTMLElement>(".ws a, .ws button, .ws summary")].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.height < 40 && !el.closest("p");
      }).map((el) => `${(el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 18)}:${Math.round(el.getBoundingClientRect().height)}`);
      const tiny = [...new Set([...document.querySelectorAll<HTMLElement>(".ws *")].filter((el) => el.children.length === 0 && el.innerText?.trim() && parseFloat(getComputedStyle(el).fontSize) < 13).map((el) => el.innerText.trim().slice(0, 18)))];
      const sections = [...document.querySelectorAll<HTMLElement>(".ws main > *")].map((el) => {
        const h = el.querySelector("h2, h1")?.textContent?.slice(0, 16) ?? el.className.slice(0, 16);
        return `${h}:${(el.getBoundingClientRect().height / innerHeight).toFixed(1)}`;
      });
      const grounds = [...new Set([...document.querySelectorAll<HTMLElement>(".ws main > *")].map((el) => getComputedStyle(el).backgroundColor + (getComputedStyle(el).backgroundImage !== "none" ? "+img" : "")))];
      return {
        clipped,
        broken: pics.filter((i) => i.complete && i.naturalWidth === 0).length,
        unloaded: pics.filter((i) => !i.complete).length,
        soft: pics.filter((i) => i.naturalWidth > 0 && i.clientWidth > i.naturalWidth * 1.15).map((i) => `${i.clientWidth}>${i.naturalWidth}`),
        repeated: Object.entries(count).filter(([, n]) => n > 1),
        small: [...new Set(small)].slice(0, 14),
        tiny: tiny.slice(0, 8),
        sections,
        grounds,
      };
    });
    for (const [key, value] of Object.entries(end)) say(where, key, JSON.stringify(value));
    say(where, "script errors", JSON.stringify([...new Set(faults)]));
    expect.soft(end.clipped, "no heading loses the tails of its letters").toEqual([]);
    expect.soft(end.broken).toBe(0);
    expect.soft(end.repeated.filter(([, times]) => times > 2), "no photograph three times on one page").toEqual([]);
    if (browserName !== "webkit") expect.soft(faults).toEqual([]);
  });
}

for (const size of [SIZES[1], SIZES[5]]) {
  test(`every page @ ${size.label}`, async ({ page, browserName }) => {
    const where = `${browserName} ${size.label}`;
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message.slice(0, 120)));
    await page.setViewportSize({ width: size.width, height: size.height });
    for (const path of PAGES) {
      const reply = await page.goto(DEMO + path, { waitUntil: "load" });
      await page.locator(".ws h1").first().waitFor({ timeout: 20_000 });
      await page.waitForTimeout(700);
      const at = await page.evaluate(() => ({
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ground: getComputedStyle(document.body).backgroundColor === getComputedStyle(document.querySelector(".ws")!).backgroundColor,
        // A page's height is a whole number and its layout is not: one pixel is rounding.
        gapUnderFooter: Math.max(0, Math.round(document.documentElement.scrollHeight - (document.querySelector(".ws-footer")!.getBoundingClientRect().bottom + scrollY)) - 1),
      }));
      say(where, path || "/", reply?.status(), JSON.stringify(at));
      expect.soft(at, path).toEqual({ wide: 0, ground: true, gapUnderFooter: 0 });
    }
    say(where, "script errors", JSON.stringify([...new Set(faults)]));
  });

  test(`what guests press @ ${size.label}`, async ({ page, browserName }) => {
    const where = `${browserName} ${size.label}`;
    await page.setViewportSize({ width: size.width, height: size.height });
    const attempt = async (name: string, step: () => Promise<unknown>) => {
      try {
        say(where, "press", name, JSON.stringify(await step()));
      } catch (error) {
        say(where, "press", name, "FAILED", String(error).split("\n")[0].slice(0, 160));
        expect.soft(null, `${name}: ${String(error)}`).toBe("working");
      }
    };
    page.setDefaultTimeout(9000);

    await page.goto(HOME, { waitUntil: "load" });
    await attempt("menu", async () => {
      const name = size.width < 1000 ? "Menu" : "More";
      await page.locator("header summary, .ws-header summary").filter({ hasText: name }).first().click();
      const shown = page.locator(".ws details[open] a").first();
      await shown.waitFor();
      return page.locator(".ws details[open] a").allInnerTexts();
    });
    await page.keyboard.press("Escape");
    await attempt("calendar", async () => {
      await page.goto(DEMO + "/events");
      await page.locator("summary", { hasText: "Add to calendar" }).first().click();
      return page.locator(".ws-event-actions details[open] a").allInnerTexts();
    });
    await attempt("question", async () => {
      await page.goto(HOME);
      await page.waitForTimeout(5000);
      const q = page.locator("summary", { hasText: "Can I attend only" });
      await q.click();
      return q.locator("xpath=..").evaluate((el) => (el as HTMLDetailsElement).open);
    });
    await attempt("photo", async () => {
      await page.goto(DEMO + "/gallery");
      await page.locator(".ws-wall button").first().click();
      const box = page.locator("dialog[open], [role=dialog]").first();
      await box.waitFor();
      const r = await box.boundingBox();
      await page.keyboard.press("Escape");
      await box.waitFor({ state: "hidden" });
      return r && { width: Math.round(r.width), height: Math.round(r.height), closes: true };
    });
    await attempt("reply form", async () => {
      await page.goto(DEMO + "/rsvp");
      await page.getByText("Yes, I'll be there").click();
      await page.waitForTimeout(600);
      const labels = await page.locator("main label, main legend").allInnerTexts();
      return { labels: labels.map((l) => l.replace(/\s+/g, " ").slice(0, 34)), font: await page.locator("main input[type=text], main input:not([type])").first().evaluate((el) => getComputedStyle(el).fontSize) };
    });
  });
}

// A photograph on the screen is a whole photograph, in every design: Chrome used
// to leave them at the small shape they open from until a guest scrolled further.
for (const design of templateRegistry.map((entry) => entry.key)) {
  test(`photographs open @ ${design}`, async ({ page, browserName }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    await page.goto(`/dev/template-gallery/${design}/home`, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    // Without its scripts a page has nothing waiting, and this would pass on nothing.
    expect(await page.locator('[data-arrive="wait"]').count(), "the page is running").toBeGreaterThan(0);
    const seen = await page.evaluate(() => document.documentElement.scrollHeight);
    const late = new Set<string>();
    for (let y = 0; y < seen - 800; y += 560) {
      await settle(page, y);
      await page.waitForTimeout(300);
      const stuck = () =>
        page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('[data-arrive="wait"]')]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.height > 0 && r.top < innerHeight * 0.95 && r.bottom > 0;
            })
            .map((el) => `${el.tagName}.${el.className}`),
        );
      let waiting = await stuck();
      if (waiting.length) {
        // A busy test machine is slow; a photograph left shut stays shut.
        await page.waitForTimeout(1200);
        waiting = await stuck();
      }
      waiting.forEach((what) => late.add(what));
    }
    say(browserName, design, "photographs late", JSON.stringify([...late]));
    expect.soft([...late]).toEqual([]);
  });
}
