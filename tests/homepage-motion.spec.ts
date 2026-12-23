import { expect, test, type Page } from "@playwright/test";

/**
 * The homepage has to move the same way for everyone who has not asked it not
 * to. It once did not: the ceremony carousel asked for a 620px tall window,
 * which every MacBook has and a Windows laptop at 150% scaling does not; the
 * guest cards only piled up from 1024px; and a browser without scroll timelines
 * got a still page. Nothing failed, because each of those was a designed
 * fallback. So this measures the thing itself, at the window sizes people have.
 *
 * Production build only: the card stack and the older-browser path need React,
 * which `next dev` does not start under the test CSP.
 */
test.skip(!process.env.PLAYWRIGHT_EXTERNAL_SERVER, "needs a production server (PLAYWRIGHT_EXTERNAL_SERVER=1)");

// The site tells browsers to upgrade every request to HTTPS. Chromium and
// Firefox make an exception for 127.0.0.1 and WebKit does not, so against this
// plain-HTTP test server Safari's engine would load no styles and no scripts.
// Only that one directive is dropped, only here, only for WebKit.
test.beforeEach(async ({ page, browserName }) => {
  if (browserName !== "webkit") return;
  await page.route(
    (url) => url.pathname === "/",
    async (route) => {
      const response = await route.fetch();
      const headers = response.headers();
      headers["content-security-policy"] = headers["content-security-policy"].replace(/;?\s*upgrade-insecure-requests/, "");
      await route.fulfill({ response, headers });
    },
  );
});

const WINDOWS = [
  { label: "MacBook", width: 1440, height: 800 },
  { label: "Windows laptop at 150% scaling", width: 1280, height: 585 },
  { label: "small Windows laptop", width: 1093, height: 500 },
  { label: "wide monitor", width: 1920, height: 950 },
  { label: "tablet", width: 820, height: 1106 },
  { label: "iPhone", width: 390, height: 664 },
  { label: "small Android phone", width: 360, height: 560 },
] as const;

/** Two frames, so a scroll timeline or the scroll listener has caught up. */
async function scrollTo(page: Page, y: number) {
  await page.evaluate(async (top) => {
    window.scrollTo({ top, behavior: "instant" });
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))));
  }, y);
}

async function open(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize({ width: size.width, height: size.height });
  await page.goto("/");
  // Generous, because the first page WebKit opens in a run starts cold.
  await expect(page.locator(".guest-deck")).toHaveAttribute("data-deck", "measured", { timeout: 20_000 });
  await page.evaluate(() => document.fonts.ready);
}

for (const size of WINDOWS) {
  test(`the ceremony carousel shows all eight, one at a time @ ${size.label}`, async ({ page }) => {
    await open(page, size);

    const track = await page.locator(".ceremony-track").evaluate((el) => {
      const box = el.getBoundingClientRect();
      return { top: box.top + window.scrollY, room: box.height - window.innerHeight };
    });
    expect(track.room, "the stage must be pinned, not a list").toBeGreaterThan(1000);

    for (let slide = 0; slide < 8; slide++) {
      // 3.5% into each 12.5% beat: the middle of the hold.
      await scrollTo(page, track.top + track.room * (slide * 0.125 + 0.035));
      const seen = await page.evaluate((index) => {
        const stage = document.querySelector(".ceremony-viewport")!.getBoundingClientRect();
        const step = document.querySelectorAll(".ceremony-step")[index];
        const boxes = [...step.children].map((el) => el.getBoundingClientRect());
        return {
          stage: { top: stage.top, bottom: stage.bottom, height: stage.height },
          top: Math.min(...boxes.map((b) => b.top)),
          bottom: Math.max(...[...step.querySelectorAll("p, dd, img")].map((el) => el.getBoundingClientRect().bottom)),
          opacity: getComputedStyle(step).opacity,
          photo: step.querySelector("img")!.getBoundingClientRect().height,
        };
      }, slide);

      expect(seen.opacity).toBe("1");
      if (size.height >= 560) expect(seen.photo, "the photograph belongs on every screen with room").toBeGreaterThan(75);
      expect(seen.stage.top, "the stage is on screen").toBeGreaterThanOrEqual(-1);
      expect(seen.stage.bottom).toBeLessThanOrEqual(size.height + 1);
      expect(seen.top, `slide ${slide + 1} is cut off at the top`).toBeGreaterThanOrEqual(seen.stage.top);
      expect(seen.bottom, `slide ${slide + 1} is cut off at the bottom`).toBeLessThanOrEqual(seen.stage.bottom);
    }
  });

  test(`the guest cards pile up, and each can be read first @ ${size.label}`, async ({ page }) => {
    await open(page, size);

    // Where the last card has just come to rest, with the runway still below it.
    const rest = await page.locator(".guest-deck").evaluate((el) => {
      const runway = el.querySelector(".guest-deck-runway")!.getBoundingClientRect().height;
      const last = [...el.querySelectorAll<HTMLElement>(".guest-deck-card")].at(-1)!;
      const naturalTop = el.getBoundingClientRect().bottom + window.scrollY - runway - last.offsetHeight;
      return naturalTop - parseFloat(getComputedStyle(last).top);
    });
    await scrollTo(page, rest + 20);

    const cards = await page
      .locator(".guest-deck-card")
      .evaluateAll((els) => els.map((el) => ({ top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom })));
    expect(cards).toHaveLength(3);
    for (const [i, card] of cards.entries()) {
      // Pinned by its bottom edge at worst, so its last line was on screen.
      expect(card.bottom, `card ${i + 1} pinned with its end out of reach`).toBeLessThanOrEqual(size.height + 1);
      if (i > 0) expect(card.top - cards[i - 1].top, `card ${i + 1} did not land on the pile`).toBeLessThan(size.height * 0.35);
    }
  });
}

test("all eight ceremony photographs are ready before their slides arrive", async ({ page }) => {
  await open(page, WINDOWS[5]);
  const top = await page.locator(".ceremony-track").evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  await scrollTo(page, top);
  await expect
    .poll(() =>
      page
        .locator(".ceremony-field img")
        .evaluateAll((els) => (els as HTMLImageElement[]).filter((img) => img.complete && img.naturalWidth > 0).length),
    )
    .toBe(8);
});

test("the progress line follows the scroll", async ({ page }) => {
  await open(page, WINDOWS[1]);
  const line = page.locator(".scroll-progress-hairline");
  // Not toBeVisible: at the top of the page it is rightly zero wide.
  await expect(line).toHaveCSS("display", "block");
  const half = await page.evaluate(() => (document.documentElement.scrollHeight - window.innerHeight) / 2);
  await scrollTo(page, half);
  const share = await line.evaluate((el) => el.getBoundingClientRect().width / document.documentElement.clientWidth);
  expect(share).toBeGreaterThan(0.45);
  expect(share).toBeLessThan(0.55);
});

test("nothing is left faded once it is on screen", async ({ page }) => {
  await open(page, WINDOWS[5]);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 400) await scrollTo(page, y);
  await page.waitForTimeout(1200);
  const stuck = await page
    .locator(".scroll-reveal, .intro-proof")
    .evaluateAll((els) => els.filter((el) => getComputedStyle(el).opacity !== "1").length);
  expect(stuck).toBe(0);
});

test("reduced motion gets all eight ceremonies as a list", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, WINDOWS[1]);
  const tops = await page.locator(".ceremony-step").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeGreaterThan(tops[i - 1] + 150);
  await expect(page.locator(".ceremony-viewport")).toHaveCSS("overflow", "visible");
});

test("the hero film plays when Chrome starts out calling the line 3g", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "navigator.connection is Chromium's");
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: Object.assign(new EventTarget(), { effectiveType: "3g", rtt: 700, downlink: 0.7, saveData: false }),
    });
  });
  await page.goto("/");
  await expect
    .poll(() => page.locator("video").first().evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15_000 })
    .toBeGreaterThan(0.1);
});
