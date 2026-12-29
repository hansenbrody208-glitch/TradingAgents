import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, numbersWithoutStatus, SCREENS, sidewaysScroll, smallTargets, test } from "../support";

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

for (const path of SCREENS) {
  test.describe(path, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
    });

    test("shows a status for every number", async ({ page }) => {
      expect(await numbersWithoutStatus(page)).toEqual([]);
    });

    test("says it is a demo and not advice", async ({ page }) => {
      await expect(page.getByText("Demo mode: invented companies, simulated prices")).toBeInViewport();
      await expect(page.getByText("Research tool, not financial advice.")).toBeAttached();
    });

    test("passes the accessibility rules", async ({ page }) => {
      const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join("\n")}`)).toEqual(
        [],
      );
    });

    test("fits the width of the screen", async ({ page }) => {
      expect(await sidewaysScroll(page)).toBe(0);
    });

    test("has controls big enough for a finger", async ({ page, isMobile }) => {
      test.skip(!isMobile, "A mouse is more precise");
      expect(await smallTargets(page)).toEqual([]);
    });
  });
}

test("the navigation reaches every screen and marks the current one", async ({ page }) => {
  await page.goto("/");
  for (const name of ["Portfolio", "Markets", "Settings", "Home"]) {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeAttached();
    await expect(page.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    await expect(page).toHaveTitle(`${name}, Basis`);
  }
});

test("every list can be reached with a mouse, however many there are", async ({ page, isMobile }) => {
  test.skip(isMobile, "A finger scrolls the row of tabs");
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/markets");
  await expect(page.getByRole("tab").first()).toBeVisible();
  const tabs = await page.getByRole("tab").all();
  expect(tabs.length).toBeGreaterThan(5);
  for (const tab of tabs) await expect(tab).toBeInViewport({ ratio: 1 });
});

/** Opens Home on a connection that holds back Portfolio, or only what a tap on it asks for. Returns the way to let it through. */
async function openHomeWithSlowPortfolio(page: Page, hold: "everything" | "the screen itself") {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/portfolio**", async (route) => {
    // The framework asks for the loading screen of every visible link ahead of a tap.
    const isAhead = route.request().headers()["next-router-prefetch"] !== undefined;
    if (hold === "everything" || !isAhead) await released;
    await route.continue();
  });
  // Until the page has asked for that, a tap would load a whole new page instead.
  const isReady = page.waitForRequest("**/portfolio**");
  await page.goto("/");
  await isReady;
  return release;
}

test("a slow screen shows that it is loading, and no numbers", async ({ page }) => {
  const release = await openHomeWithSlowPortfolio(page, "the screen itself");
  await page.getByRole("link", { name: "Portfolio", exact: true }).click();
  await expect(page.getByRole("main").getByText("Loading")).toBeVisible();
  await expect(page.locator("main [data-figure]")).toHaveCount(0);
  release();
  await expect(page.getByRole("table", { name: "Holdings, All accounts" })).toBeVisible();
});

for (const name of ["Portfolio", "Individual brokerage"]) {
  test(`${name}: a tap is answered before the loading screen has arrived`, async ({ page }) => {
    const release = await openHomeWithSlowPortfolio(page, "everything");
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("link", { name: `${name} loading` })).toBeVisible();
    release();
    await expect(page.getByRole("table", { name: /^Holdings/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /loading/ })).toHaveCount(0);
  });
}

test("an address that does not exist gives a 404 and a way back", async ({ page, allowProblem }) => {
  allowProblem(/404/);
  const response = await page.goto("/nothing-here");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Go to Home" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeAttached();
});
