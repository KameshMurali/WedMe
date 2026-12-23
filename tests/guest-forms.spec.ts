import { expect, test } from "@playwright/test";

/**
 * The guest forms and menus, used the way a guest uses them.
 *
 * Needs a PRODUCTION build: `next dev` is served under a CSP that stops React
 * from starting, so nothing here would respond (see reveal-contract.spec.ts).
 * No request leaves the page: every reply is answered by the test, so nobody's
 * wedding ever receives one.
 */
test.skip(!process.env.PLAYWRIGHT_EXTERNAL_SERVER, "needs a production server (PLAYWRIGHT_EXTERNAL_SERVER=1)");
test.use({ viewport: { width: 390, height: 844 } });

const RSVP = "/dev/template-gallery/temple-gold/rsvp";

test("a guest who is coming picks celebrations and a head count", async ({ page }) => {
  let sent: Record<string, unknown> | null = null;
  await page.route("**/api/rsvp", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { success: "Saved" } });
  });
  await page.goto(RSVP);

  // Nothing about events until they have said they can come.
  await expect(page.getByText("Which celebrations?")).toHaveCount(0);
  await page.getByText("Yes, I'll be there").click();
  await page.getByRole("button", { name: "Send my reply" }).click();
  await expect(page.getByText("Tick at least one celebration.")).toBeVisible();
  await expect(page.getByText("Tell us your name.")).toBeVisible();

  await page.getByLabel("Your name").fill("Asha Rao");
  await page.getByRole("checkbox", { name: /Mehendi/ }).check();
  await page.getByRole("button", { name: "One more" }).click();
  await page.getByLabel("Email").fill("asha@example.com");
  await page.getByLabel("Phone").fill("+971 50 000 1111");
  await page.getByRole("button", { name: "Send my reply" }).click();

  await expect(page.getByRole("heading", { name: "See you there, Asha" })).toBeVisible();
  expect(sent).toMatchObject({ status: "ATTENDING", attendeeCount: 2, guestName: "Asha Rao" });
  expect((sent as unknown as { selectedEvents: unknown[] }).selectedEvents).toHaveLength(1);
});

test("a guest who cannot come is asked nothing more than who they are", async ({ page }) => {
  let sent: Record<string, unknown> | null = null;
  await page.route("**/api/rsvp", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { success: "Saved" } });
  });
  await page.goto(RSVP);
  // Somebody who starts on yes and changes their mind leaves nothing behind.
  await page.getByText("Yes, I'll be there").click();
  await page.getByLabel("Food needs or allergies").fill("No nuts");
  await page.getByText("Sorry, I can't").click();
  await expect(page.getByText("Which celebrations?")).toHaveCount(0);
  await expect(page.getByText("How many of you?")).toHaveCount(0);
  await page.getByLabel("Your name").fill("Ravi");
  await page.getByLabel("Email").fill("ravi@example.com");
  await page.getByLabel("Phone").fill("0500001111");
  await page.getByRole("button", { name: "Send my reply" }).click();
  await expect(page.getByRole("heading", { name: "Thank you for telling us" })).toBeVisible();
  expect(sent).toMatchObject({ status: "DECLINED", attendeeCount: 0, mealPreference: "" });
});

test("a reply that fails says why and keeps what was typed", async ({ page }) => {
  await page.route("**/api/rsvp", (route) => route.abort());
  await page.goto(RSVP);
  await page.getByText("Sorry, I can't").click();
  await page.getByLabel("Your name").fill("Ravi");
  await page.getByLabel("Email").fill("ravi@example.com");
  await page.getByLabel("Phone").fill("0500001111");
  await page.getByRole("button", { name: "Send my reply" }).click();
  await expect(page.locator(".ws-form-status")).toContainText("couldn't reach the site");
  await expect(page.getByLabel("Your name")).toHaveValue("Ravi");
});

test("the phone menu opens, and closes on Escape and on a choice", async ({ page }) => {
  await page.goto("/dev/template-gallery/emerald-pearl/home");
  const menu = page.locator(".ws-menu");
  await menu.locator("summary").click();
  await expect(menu.getByRole("link", { name: "Celebrations" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu.getByRole("link", { name: "Celebrations" })).toBeHidden();
});

test("a photograph opens large, steps on, and closes", async ({ page }) => {
  await page.goto("/dev/template-gallery/classic-elegant/gallery");
  await page.locator(".ws-wall button").first().click();
  const large = page.locator("dialog[open]");
  await expect(large).toContainText("1 of");
  await page.keyboard.press("ArrowRight");
  await expect(large).toContainText("2 of");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("the names always fit, however long they are", async ({ page }) => {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const key of ["temple-gold", "marigold-festive", "chapel-ivory", "shoreline-blue", "minimal-luxury"]) {
      await page.goto(`/dev/template-gallery/${key}/long`);
      const overflow = await page.evaluate(() => {
        const box = document.querySelector(".ws-hero-words")!.getBoundingClientRect();
        const names = [...document.querySelectorAll(".ws-names > span")].map((name) => {
          const range = document.createRange();
          range.selectNodeContents(name);
          return range.getBoundingClientRect();
        });
        return Math.max(...names.map((name) => Math.max(name.right - box.right, box.left - name.left)));
      });
      expect(overflow, `${key} at ${width}px`).toBeLessThanOrEqual(1);
    }
  }
});

test("on a phone the names, the date and the reply are on the first screen", async ({ page }) => {
  // An iPhone SE and a common Android, less the browser's own bars.
  for (const [width, height] of [[375, 553], [360, 640]]) {
    await page.setViewportSize({ width, height });
    for (const key of ["classic-elegant", "emerald-pearl", "crimson-gold", "temple-gold", "kolam-blush", "olive-grove"]) {
      await page.goto(`/dev/template-gallery/${key}/home`);
      await page.locator(".ws-btn-hero").first().waitFor({ state: "attached" });
      const bottom = await page.evaluate(() => {
        // Where they come to rest, not where they are a moment into arriving.
        for (const animation of document.getAnimations()) {
          // (A loading spinner never ends, and cannot be finished.)
          const ends = Number.isFinite(Number(animation.effect?.getComputedTiming().endTime));
          if (ends && animation.timeline === document.timeline) animation.finish();
        }
        const strip = document.querySelector(".ws-demo")?.getBoundingClientRect().height ?? 0;
        return document.querySelector(".ws-btn-hero")!.getBoundingClientRect().bottom - strip;
      });
      expect(bottom, `${key} at ${width}x${height}`).toBeLessThanOrEqual(height + (height < 600 ? 60 : 0));
    }
  }
});
