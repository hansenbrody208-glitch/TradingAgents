import AxeBuilder from "@axe-core/playwright";
import { connect } from "@invest/db";
import type { Page } from "@playwright/test";
import { sql } from "drizzle-orm";
import { expect, numbersWithoutStatus, SCREENS, smallTargets, test } from "../support";
import { countEmails, emptyMailbox, readEmail } from "./mailbox";

const OWNER = "owner@example.com";
const STRANGER = "stranger@example.com";

const {
  MIGRATION_DATABASE_URL = "",
  SITE_URL = "",
  SUPABASE_URL = "",
  SUPABASE_PUBLISHABLE_KEY = "",
  SUPABASE_SECRET_KEY = "",
  DATABASE_URL = "",
  APP_SECRET = "",
} = process.env;
const admin = connect(MIGRATION_DATABASE_URL, { maxConnections: 1 });

/** No earlier attempts, no email sent a moment ago, nothing in the mailbox. */
async function startFresh() {
  await admin.db.execute(sql`delete from ops.rate_limits`);
  await admin.db.execute(sql`update auth.users set recovery_sent_at = null, confirmation_sent_at = null`);
  await emptyMailbox();
}

test.beforeEach(startFresh);
test.afterAll(() => admin.close());

async function askForCode(page: Page, email: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in code" }).click();
}

async function typeCode(page: Page, code: string) {
  await page.getByLabel("Code from the email").fill(code);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

async function signIn(page: Page, path = "/") {
  await page.goto(path);
  await askForCode(page, OWNER);
  await expect(page.getByLabel("Code from the email")).toBeVisible();
  await typeCode(page, (await readEmail()).code);
  await page.waitForURL(path);
}

test("nothing is open without signing in", async ({ page, request }) => {
  for (const path of SCREENS) {
    await page.goto(path);
    const next = path === "/" ? "" : `?next=${encodeURIComponent(path)}`;
    await expect(page).toHaveURL(`/login${next}`);
  }
  for (const path of ["/api/portfolio", "/api/watchlists", "/api/nothing"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(401);
    expect(await response.json()).toEqual({ error: "signed_out" });
  }
});

test("a code from the email signs in and goes back to where you were", async ({ page, context }) => {
  await page.goto("/portfolio");
  await askForCode(page, " Owner@Example.com ");
  await expect(page.getByLabel("Code from the email")).toBeVisible();
  const { subject, to, code } = await readEmail();
  expect(to).toEqual([OWNER]);
  expect(subject).toBe("Your sign-in code");
  expect(subject).not.toContain(code);

  // Phones paste codes with a space in the middle.
  await typeCode(page, `${code.slice(0, 3)} ${code.slice(3)}`);
  await page.waitForURL("/portfolio");
  await expect(page.getByRole("heading", { level: 1, name: "Portfolio" })).toBeAttached();

  const cookies = await context.cookies();
  expect(cookies.length).toBeGreaterThan(0);
  expect(cookies.filter(({ httpOnly, sameSite }) => !httpOnly || sameSite !== "Lax")).toEqual([]);
  expect(await page.evaluate(() => document.cookie)).toBe("");
});

test("with no price provider, prices are missing and nothing is simulated", async ({ page }) => {
  await signIn(page, "/portfolio");
  await expect(page.getByText(/^No price, so left out of the value and the gain: /)).toBeVisible();
  await expect(page.getByRole("button", { name: "No data status of HLDN" })).toBeVisible();
  // The typed-in price still counts, and is marked as typed in.
  await expect(page.getByRole("button", { name: "Manual status of TNRWQ" })).toBeVisible();
  for (const path of SCREENS) {
    await page.goto(path);
    expect(await numbersWithoutStatus(page), path).toEqual([]);
    await expect(page.getByText("Demo mode", { exact: false })).toHaveCount(0);
    if (path !== "/settings") await expect(page.getByText("Simulated", { exact: true })).toHaveCount(0);
  }
});

test("the link in the email needs a press, and works once", async ({ page, browser }) => {
  await page.goto("/login");
  await askForCode(page, OWNER);
  await expect(page.getByLabel("Code from the email")).toBeVisible();
  const { link } = await readEmail();

  // Opening it is not enough, so a mail scanner cannot use it up. It also works on another device.
  const phone = await browser.newContext();
  const other = await phone.newPage();
  await other.goto(link);
  await other.goto(link);
  await other.getByRole("button", { name: "Sign in on this device" }).click();
  await expect(other.getByRole("heading", { level: 1, name: "Home" })).toBeAttached();
  await phone.close();

  await page.goto(link);
  await page.getByRole("button", { name: "Sign in on this device" }).click();
  await expect(page.getByText(/That link did not work/)).toBeVisible();
});

test("the link in Supabase's own email works in the browser that asked for it, and in no other", async ({
  page,
  browser,
}) => {
  // What an unedited template sends, which is all a free project has until it gets its own mail server.
  const askForStandardLink = async () => {
    await page.goto("/login");
    await askForCode(page, OWNER);
    await expect(page.getByLabel("Code from the email")).toBeVisible();
    const { link } = await readEmail();
    const url = new URL("/auth/v1/verify", SUPABASE_URL);
    url.searchParams.set("token", new URL(link).searchParams.get("token_hash") ?? "");
    url.searchParams.set("type", "magiclink");
    url.searchParams.set("redirect_to", `${SITE_URL}/auth/callback`);
    return url.href;
  };

  const stranger = await browser.newContext();
  const other = await stranger.newPage();
  await other.goto(await askForStandardLink());
  await expect(other).toHaveURL("/login?problem=link");
  await stranger.close();

  await startFresh();
  await page.goto(await askForStandardLink());
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeAttached();
});

test("another address gets the same answer, and no email", async ({ page }) => {
  await page.goto("/login");
  await askForCode(page, STRANGER);
  await expect(page.getByText(`If ${STRANGER} can sign in here`, { exact: false })).toBeVisible();
  await typeCode(page, "123456");
  await expect(page.getByText("That code is wrong or has expired.")).toBeVisible();
  expect(await countEmails()).toBe(0);
});

test("a wrong code is refused", async ({ page }) => {
  await page.goto("/login");
  await askForCode(page, OWNER);
  await expect(page.getByLabel("Code from the email")).toBeVisible();
  const { code } = await readEmail();
  await typeCode(page, code === "000000" ? "111111" : "000000");
  await expect(page.getByText("That code is wrong or has expired.")).toBeVisible();
  expect((await page.request.get("/api/portfolio")).status()).toBe(401);
});

test("asking twice in a row sends one email, and its code still works", async ({ page }) => {
  await page.goto("/login");
  await askForCode(page, OWNER);
  await page.getByRole("button", { name: /send a new code/ }).click();
  await askForCode(page, OWNER);
  await expect(page.getByText(/^You asked for one less than a minute ago/)).toBeVisible();
  await typeCode(page, (await readEmail()).code);
  await page.waitForURL("/");
});

test("nobody can create an account, even by asking Supabase directly", async ({ request }) => {
  const headers = { apikey: SUPABASE_PUBLISHABLE_KEY };
  const password = "correct horse battery staple";
  for (const [path, data] of [
    ["signup", { email: STRANGER, password }],
    ["signup", {}],
    ["otp", { email: STRANGER, create_user: true }],
  ] as const) {
    const response = await request.post(`${SUPABASE_URL}/auth/v1/${path}`, { headers, data });
    expect(response.ok(), `${path} answered ${response.status()}`).toBe(false);
  }
  expect(await countEmails()).toBe(0);
  const users = await admin.db.execute<{ email: string }>(sql`select email from auth.users`);
  expect(users.map(({ email }) => email)).toEqual([OWNER]);
});

test("guessing is cut off", async ({ page }) => {
  await page.goto("/login");
  await askForCode(page, STRANGER);
  for (let attempt = 0; attempt < 10; attempt++) {
    await typeCode(page, "123456");
    await expect(page.getByText("That code is wrong or has expired.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  }
  await typeCode(page, "123456");
  await expect(page.getByText("Too many attempts. Try again in an hour.")).toBeVisible();
});

test("a setting made on one device is there on the other", async ({ page, browser }) => {
  await signIn(page, "/settings");
  await page.getByRole("radio", { name: /Blue and orange/ }).check();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "colorblind");

  await startFresh();
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, isMobile: false });
  const other = await desktop.newPage();
  await signIn(other, "/settings");
  await expect(other.locator("html")).toHaveAttribute("data-palette", "colorblind");
  await other.getByRole("radio", { name: /Green and red/ }).check();
  await expect(other.locator("html")).toHaveAttribute("data-palette", "standard");
  await desktop.close();
});

test("no key and no server address reaches the browser", async ({ page }) => {
  const bodies: Promise<string>[] = [];
  page.on("response", (response) => bodies.push(response.text().catch(() => "")));
  await signIn(page);
  for (const path of SCREENS) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  const everything = (await Promise.all(bodies)).join("\n");
  // Proof that this looked at pages and scripts, not at nothing.
  expect(everything).toContain("TNRWQ");
  expect(everything).toContain("Could not refresh");

  const secrets = {
    SUPABASE_URL: new URL(SUPABASE_URL).host,
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY,
    DATABASE_URL: new URL(DATABASE_URL).password,
    APP_SECRET,
  };
  for (const [name, value] of Object.entries(secrets)) {
    expect(value, name).not.toBe("");
    expect(everything.includes(value), `${name} was sent to the browser`).toBe(false);
  }
});

test("signing out closes everything on this device", async ({ page }) => {
  await signIn(page, "/settings");
  await expect(page.getByText(`Signed in as ${OWNER}`)).toBeVisible();
  expect((await page.request.get("/api/portfolio")).status()).toBe(200);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("/login");
  expect((await page.request.get("/api/portfolio")).status()).toBe(401);
  await page.goto("/portfolio");
  await expect(page).toHaveURL("/login?next=%2Fportfolio");
});

test("the sign-in screens are accessible and fit a phone", async ({ page }) => {
  const check = async (name: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map(({ id }) => id),
      name,
    ).toEqual([]);
    expect(await smallTargets(page), name).toEqual([]);
  };
  await page.goto("/login?problem=link");
  await check("email");
  await askForCode(page, STRANGER);
  await expect(page.getByLabel("Code from the email")).toBeVisible();
  await check("code");
  await page.goto("/auth/confirm?token_hash=example");
  await check("confirm");
});
