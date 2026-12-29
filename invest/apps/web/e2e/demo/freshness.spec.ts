import type { Label, Reading } from "@invest/core";
import type { Locator, Page } from "@playwright/test";
import type { HoldingView, Portfolio, PortfolioView } from "../../src/lib/views";
import { expect, numbersWithoutStatus, test } from "../support";

const MINUTE = 60_000;

// Playwright cannot stand in for the server once the service worker handles the page's requests.
test.use({ serviceWorkers: "block" });

/** Lets time pass until something shows up. On a slow computer the page may not have started its timer at first. */
async function passTimeUntil(page: Page, target: Locator): Promise<void> {
  await expect(async () => {
    await page.clock.runFor(MINUTE / 2);
    await expect(target).toBeVisible({ timeout: 100 });
  }).toPass();
}

type Relabel = (label: Label, symbol: string | null) => Label;

/** The demo portfolio with other labels on its prices, to see what the screen does with a real feed. */
function relabeled(view: PortfolioView, relabel: Relabel): PortfolioView {
  const change = (reading: Reading<string>, symbol: string | null): Reading<string> => {
    if (!("label" in reading) || reading.label.status === "MANUAL") return reading;
    const inputs = reading.label.inputs?.map(({ key, label }) => ({
      key,
      label: label.status === "MANUAL" ? label : relabel(label, key),
    }));
    return { value: reading.value, label: { ...relabel(reading.label, symbol), inputs } as Label };
  };
  const pair = (value: Portfolio["gain"], symbol: string | null) => ({
    amount: change(value.amount, symbol),
    ratio: change(value.ratio, symbol),
  });
  const holding = (item: HoldingView): HoldingView => ({
    ...item,
    price: change(item.price, item.symbol),
    value: change(item.value, item.symbol),
    gain: pair(item.gain, item.symbol),
    dayChange: pair(item.dayChange, item.symbol),
    weight: change(item.weight, null),
  });
  const portfolio = (item: Portfolio): Portfolio => ({
    ...item,
    value: change(item.value, null),
    gain: pair(item.gain, null),
    dayChange: pair(item.dayChange, null),
    holdings: item.holdings.map(holding),
  });
  return { ...view, total: portfolio(view.total), accounts: view.accounts.map(portfolio) };
}

test.describe("with prices from a live feed", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
  });

  test("a price nobody refreshed turns stale by itself, and so does the total", async ({
    page,
    allowProblem,
  }) => {
    allowProblem(/ERR_FAILED/);
    await page.route("**/api/portfolio", async (route) => {
      const view: PortfolioView = await (await route.fetch()).json();
      const freshUntil = new Date(Date.now() + 10 * MINUTE).toISOString();
      const live: Relabel = ({ currency, asOf, fetchedAt }) => ({
        ...{ currency, asOf, fetchedAt, freshUntil },
        source: "finnhub",
        status: "LIVE",
      });
      await route.fulfill({ json: relabeled(view, live) });
    });
    await page.goto("/portfolio");
    await passTimeUntil(page, page.getByRole("button", { name: "Live status of HLDN" }));
    expect(await numbersWithoutStatus(page)).toEqual([]);

    // The feed goes quiet. Nothing arrives, and nothing tells the page to change.
    await page.route("**/api/portfolio", (route) => route.abort());
    await page.clock.runFor(15 * MINUTE);
    await expect(page.getByRole("button", { name: "Stale status of HLDN" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Stale status of All accounts, value" })).toBeVisible();
    // The last good number stays on screen, and nothing simulated takes its place.
    await expect(page.getByRole("button", { name: /^Simulated/ })).toHaveCount(0);
    expect(await numbersWithoutStatus(page)).toEqual([]);
  });

  test("one stale holding makes the total stale and is named", async ({ page }) => {
    await page.route("**/api/portfolio", async (route) => {
      const view: PortfolioView = await (await route.fetch()).json();
      const mixed: Relabel = ({ currency, asOf, fetchedAt }, symbol) => {
        const base = { currency, asOf, fetchedAt, freshUntil: null, source: "finnhub" } as const;
        if (symbol === "KSTL") return { ...base, status: "STALE", staleReason: "Finnhub did not answer" };
        if (symbol === null) return { ...base, status: "STALE", staleReason: "Out of date: KSTL" };
        return { ...base, status: "LIVE" };
      };
      await route.fulfill({ json: relabeled(view, mixed) });
    });
    await page.goto("/portfolio");
    const total = page.getByRole("button", { name: "Stale status of All accounts, value" });
    await passTimeUntil(page, total);
    await total.click();
    await page.clock.runFor(1000);
    await expect(page.getByRole("dialog").getByText("Out of date: KSTL")).toBeVisible();
    await expect(page.getByRole("button", { name: "Live status of HLDN" })).toBeAttached();
    expect(await numbersWithoutStatus(page)).toEqual([]);
  });
});

test.describe("when a refresh fails", () => {
  for (const [problem, answer] of [
    ["the server is down", { status: 503, body: "" }],
    ["the answer is not JSON", { status: 200, body: "<html>" }],
    ["a number has lost its label", { status: 200, json: { loadedAt: "2026-12-29T00:00:00Z", total: 1 } }],
  ] as const) {
    test(`because ${problem}, the last numbers stay and the screen says so`, async ({
      page,
      allowProblem,
    }) => {
      allowProblem(/503/);
      await page.clock.install();
      await page.goto("/portfolio");
      const total = page.getByRole("table").getByRole("row", { name: /^Total/ });
      const before = await total.innerText();
      await page.route("**/api/portfolio", (route) => route.fulfill(answer));
      await passTimeUntil(page, page.getByText(/^Could not refresh/));
      expect(await total.innerText()).toBe(before);

      await page.unroute("**/api/portfolio");
      await page.getByRole("button", { name: "Try again" }).click();
      await expect(page.getByText(/^Could not refresh/)).toBeHidden();
    });
  }
});
