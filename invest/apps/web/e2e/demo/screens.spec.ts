import AxeBuilder from "@axe-core/playwright";
import type { Page, Request } from "@playwright/test";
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

test("starts up without replacing what the server sent, so a scroll or the focus survives", async ({
  page,
}) => {
  await page.addInitScript(() => {
    // The server's content appears in the next frame. On a slow device that comes after the scripts have started.
    window.requestAnimationFrame = (draw) => window.setTimeout(() => draw(performance.now()), 1000);
    new MutationObserver((_, observer) => {
      const table = document.querySelector("table");
      if (!table) return;
      table.dataset.sentByServer = "";
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/portfolio");
  const heading = page.getByRole("columnheader", { name: "Day %" });
  await heading.getByRole("button").click();
  await expect(heading).toHaveAttribute("aria-sort", /ascending|descending/);
  await expect(page.locator("main table")).toHaveAttribute("data-sent-by-server");
});

/** Holds back some of the requests for Portfolio, until the returned function lets them through. */
async function holdPortfolio(page: Page, isHeld: (request: Request) => boolean): Promise<() => void> {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/portfolio**", async (route) => {
    if (isHeld(route.request())) await released;
    await route.continue();
  });
  return release;
}

// Ahead of a tap, the framework asks what a screen is made of, and then for its loading screen.
const isAhead = (request: Request) => "next-router-prefetch" in request.headers();
const isLoadingScreen = (request: Request) =>
  isAhead(request) &&
  !("next-router-segment-prefetch" in request.headers()) &&
  /\/portfolio\?_rsc=/.test(request.url());

test.describe("on a slow connection", () => {
  // Playwright cannot hold back what the service worker asks for.
  test.use({ serviceWorkers: "block" });

  test("a slow screen shows that it is loading, and no numbers", async ({ page }) => {
    const release = await holdPortfolio(page, (request) => !isAhead(request));
    const loadingScreen = page.waitForEvent("requestfinished", isLoadingScreen);
    await page.goto("/");
    await loadingScreen;
    // Counted by the page itself, which has read the answer by then.
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 200)));
    await page.getByRole("link", { name: "Portfolio", exact: true }).click();
    await expect(page.getByRole("main").getByText("Loading")).toBeVisible();
    await expect(page.locator("main [data-figure]")).toHaveCount(0);
    release();
    await expect(page.getByRole("table", { name: "Holdings, All accounts" })).toBeVisible();
  });

  for (const name of ["Portfolio", "Individual brokerage"]) {
    test(`${name}: a tap is answered before the loading screen has arrived`, async ({ page }) => {
      const release = await holdPortfolio(page, () => true);
      // Before the page asks for anything, a tap would load a whole new page instead.
      const isReady = page.waitForRequest("**/portfolio**");
      await page.goto("/");
      await isReady;
      await page.getByRole("link", { name, exact: true }).click();
      await expect(page.getByRole("link", { name: `${name} loading` })).toBeVisible();
      release();
      await expect(page.getByRole("table", { name: /^Holdings/ })).toBeVisible();
      await expect(page.getByRole("link", { name: /loading/ })).toHaveCount(0);
    });
  }
});

test("an address that does not exist gives a 404 and a way back", async ({ page, allowProblem }) => {
  allowProblem(/404/);
  const response = await page.goto("/nothing-here");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Go to Home" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeAttached();
});
