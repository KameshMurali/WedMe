import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * A locked wedding sends nothing about the couple to someone without the
 * password: not on the page, and not in what travels with it.
 *
 * site-access.spec.ts checks where a visitor lands. This checks every byte they
 * were sent, which is a different question: Next.js renders a page beside the
 * layout above it, so a redirect in the layout leaves the page's own output in
 * the response.
 *
 * Needs a production server on a throwaway Postgres filled by
 * scripts/seed-lock-test.ts. See the "Locked weddings" job in layout.yml.
 */
test.skip(!process.env.LOCKED_SITE_DB, "needs a seeded database (LOCKED_SITE_DB=1)");

const OPEN = "lock-test-open";
const LOCKED = "lock-test-locked";
const DRAFT = "lock-test-draft";
const SETTINGS = "lock-test-settings";
const PASSWORD = "open sesame";

// Every word here belongs to the made-up couple and appears nowhere else.
const PRIVATE = /anvika|dhruvan|lantern|marigold|971500009876|cousin-photo|\b2031\b/i;

const ROUTES = [
  "",
  "/story",
  "/events",
  "/schedule",
  "/rsvp",
  "/gallery",
  "/experience",
  "/registry",
  "/memories",
  "/wishes",
];

const VISITORS = {
  browser: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1",
  "link preview": "WhatsApp/2.24.1 A",
  "search engine": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
};

async function source(request: APIRequestContext, path: string, headers: Record<string, string> = {}) {
  const response = await request.get(path, { headers, maxRedirects: 0 });
  return JSON.stringify(response.headers()) + (await response.text());
}

/** What the site's own menu asks for: the page's data without its HTML. */
async function data(request: APIRequestContext, path: string) {
  const response = await request.get(path, { headers: { RSC: "1" } });
  expect(response.headers()["content-type"]).toContain("text/x-component");
  return response.text();
}

function found(text: string) {
  return text.match(new RegExp(`.{0,60}(?:${PRIVATE.source}).{0,60}`, "i"))?.[0] ?? null;
}

for (const route of ROUTES) {
  test(`${route || "/"} sends nothing before the password`, async ({ request }) => {
    // The same words must be found on an open wedding, or finding none on a
    // locked one would prove nothing.
    expect(found(await source(request, `/${OPEN}${route}`))).not.toBeNull();

    for (const [name, agent] of Object.entries(VISITORS)) {
      const html = await source(request, `/${LOCKED}${route}`, { "User-Agent": agent });
      expect(found(html), name).toBeNull();
      expect(html, name).toContain(`/unlock/${LOCKED}`);
    }
    expect(found(await data(request, `/${OPEN}${route}`))).not.toBeNull();
    expect(found(await data(request, `/${LOCKED}${route}`)), "data request").toBeNull();
    expect(found(await source(request, `/${LOCKED.toUpperCase()}${route}`)), "capitals").toBeNull();
    expect(found(await source(request, `/${DRAFT}${route}`)), "draft").toBeNull();
  });
}

test("the calendar, the unlock page and the sitemap give nothing away", async ({ request }) => {
  expect((await request.get(`/${OPEN}/calendar`)).status()).toBe(200);
  expect((await request.get(`/${LOCKED}/calendar`)).status()).toBe(404);
  expect(found(await source(request, `/unlock/${LOCKED}`))).toBeNull();
  const sitemap = await source(request, "/sitemap.xml");
  expect(sitemap).not.toContain(LOCKED);
  expect(sitemap).not.toContain(DRAFT);
});

test("a locked wedding takes no replies, wishes or photographs", async ({ request }) => {
  const guest = `Test Guest ${Date.now()}`;
  const send = async (slug: string) => {
    const replies = [
      await request.post("/api/rsvp", {
        data: {
          slug,
          guestName: guest,
          guestEmail: "guest@example.com",
          guestPhone: "0500001111",
          status: "DECLINED",
          attendeeCount: 0,
          selectedEvents: [],
        },
      }),
      await request.post("/api/messages", {
        data: { slug, authorName: guest, message: "Hello there", visibility: "PUBLIC" },
      }),
      await request.post("/api/uploads/guest", {
        multipart: { slug, submitterName: guest, caption: "Us", message: "Hello", externalUrl: "https://youtu.be/dQw4w9WgXcQ", eventId: "none" },
      }),
    ];
    return Promise.all(replies.map(async (reply) => `${reply.status()} ${Object.values(await reply.json())[0]}`));
  };
  for (const reply of await send(OPEN)) expect(reply).toMatch(/^200 /);
  for (const reply of await send(LOCKED)) expect(reply).toMatch(/^403 This wedding is private/);
});

async function unlock(page: Page, slug: string, password: string) {
  await page.goto(`/${slug}/rsvp`);
  await expect(page).toHaveURL(new RegExp(`/unlock/${slug}$`));
  await page.locator('input[name="secret"]').fill(password);
  await page.getByRole("button", { name: /view the wedding/i }).click();
}

test("the password opens the wedding, and losing the unlock closes it again", async ({ page, context, request }) => {
  await unlock(page, LOCKED, "a wrong guess");
  await expect(page.getByRole("alert").filter({ hasText: /didn't work/ })).toBeVisible();
  await page.locator('input[name="secret"]').fill(PASSWORD);
  await page.getByRole("button", { name: /view the wedding/i }).click();
  await page.waitForURL((url) => url.pathname === `/${LOCKED}`);
  await page.goto(`/${LOCKED}/rsvp`);
  await expect(page).toHaveTitle(/Anvika/);

  // Unlocked: the menu brings the celebrations, address and all.
  const asked = page.waitForRequest(
    (sent) =>
      new URL(sent.url()).pathname === `/${LOCKED}/events` &&
      sent.headers().rsc === "1" &&
      !sent.headers()["next-router-prefetch"],
  );
  await page.locator(`header a[href="/${LOCKED}/events"]:visible`).first().click();
  const menu = await asked;
  await expect(page.getByText("Marigold Courtyard").first()).toBeVisible();

  // The very same request, with the unlock and then without it. It asks for the
  // page alone and skips the layout, so nothing but the data check can stop it.
  const headers = Object.fromEntries(
    Object.entries(menu.headers()).filter(([name]) => /^(rsc|next-)/.test(name)),
  );
  expect(headers["next-router-state-tree"]).toBeTruthy();
  const cookie = (await context.cookies()).map(({ name, value }) => `${name}=${value}`).join("; ");
  const unlocked = await (await request.get(menu.url(), { headers: { ...headers, cookie } })).text();
  expect(found(unlocked)).not.toBeNull();
  const answer = await (await request.get(menu.url(), { headers })).text();
  expect(answer).toContain(`/unlock/${LOCKED}`);
  expect(found(answer)).toBeNull();

  // And the unlock running out while the page is still open.
  await context.clearCookies();
  await page.locator(`header a[href="/${LOCKED}/schedule"]:visible`).first().click();
  await expect(page).toHaveURL(new RegExp(`/unlock/${LOCKED}$`));
});

test("a couple cannot lock their wedding without a password", async ({ page, request }) => {
  await page.goto("/login");
  await page.locator("#login-email").fill(`${SETTINGS}@example.com`);
  await page.locator("#login-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/dashboard/);
  await page.goto("/dashboard/settings");

  const save = page.getByRole("button", { name: "Save publish settings" });
  await page.locator('select[name="visibility"]').selectOption("PASSWORD_PROTECTED");
  await save.click();
  await expect(page.getByText("Choose a site password first")).toBeVisible();
  expect(found(await source(request, `/${SETTINGS}/events`))).not.toBeNull();

  await page.locator('select[name="visibility"]').selectOption("PASSWORD_PROTECTED");
  await page.locator('input[name="sitePassword"]').fill("lamps and songs");
  await save.click();
  await expect(page.getByText("Publish settings saved.")).toBeVisible();
  expect(found(await source(request, `/${SETTINGS}/events`))).toBeNull();

  // Changing something else later does not ask for the password again. The
  // couple still see their own page.
  await page.reload();
  await page.locator('input[name="noIndex"]').check();
  await save.click();
  await expect(page.getByText("Publish settings saved.")).toBeVisible();
  await page.goto(`/${SETTINGS}/events`);
  await expect(page.getByText("Marigold Courtyard").first()).toBeVisible();
});
