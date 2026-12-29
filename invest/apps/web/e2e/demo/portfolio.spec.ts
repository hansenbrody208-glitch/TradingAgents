import { expect, numbersWithoutStatus, test } from "../support";

test.beforeEach(async ({ page }) => {
  await page.goto("/portfolio");
});

test("sorts by any column, and keeps missing numbers last both ways", async ({ page }) => {
  const table = page.getByRole("table", { name: "Holdings, All accounts" });
  const order = async () => {
    const chips = await table.locator("tbody").getByRole("button").allTextContents();
    return chips.map((text) => text.split("status of ")[1]);
  };
  const heading = table.getByRole("columnheader", { name: "Day %" });

  await expect(table.getByRole("columnheader", { name: "Value" })).toHaveAttribute("aria-sort", "descending");
  await heading.getByRole("button").click();
  const first = await order();
  await heading.getByRole("button").click();
  await expect(heading).toHaveAttribute("aria-sort", /ascending|descending/);
  const second = await order();

  // TNRWQ has a typed-in price and no previous close, so it has no day change.
  expect(first.at(-1)).toBe("TNRWQ");
  expect(second.at(-1)).toBe("TNRWQ");
  expect(second.slice(0, -1)).toEqual(first.slice(0, -1).reverse());
});

test("keeps the chosen account in the address", async ({ page }) => {
  await page.getByRole("tab", { name: "Roth IRA" }).click();
  await expect(page.getByRole("table", { name: "Holdings, Roth IRA" })).toBeVisible();
  expect(await numbersWithoutStatus(page)).toEqual([]);
  await page.reload();
  await expect(page.getByRole("tab", { name: "Roth IRA" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("table", { name: "Holdings, Roth IRA" })).toBeVisible();
});

test("shows an account with nothing in it", async ({ page }) => {
  await page.getByRole("tab", { name: "Joint brokerage" }).click();
  await expect(page.getByText("No positions in this account.")).toBeVisible();
});

test("opens an account from Home", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Individual brokerage" }).click();
  await expect(page.getByRole("tab", { name: "Individual brokerage" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("marks the typed-in price as manual, and the total as simulated", async ({ page }) => {
  const row = page.getByRole("row", { name: /^TNRWQ/ });
  await expect(row.getByRole("button", { name: "Manual status of TNRWQ" })).toBeVisible();
  await expect(row.getByText("<0.1%")).toBeAttached();
  await page.getByRole("button", { name: "Simulated status of All accounts, value" }).click();
  const details = page.getByRole("dialog");
  await expect(details.getByText("Manual: TNRWQ")).toBeVisible();
  await expect(details.getByText(/^Simulated: /)).toBeVisible();
});

test("shows where a number came from, and gives the focus back", async ({ page }) => {
  const chip = page.getByRole("button", { name: "Simulated status of HLDN" });
  await chip.click();
  const details = page.getByRole("dialog", { name: "HLDN, Halden Semiconductor" });
  await expect(details.getByText("Simulated market")).toBeVisible();
  await expect(details.getByText("As of")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
  await expect(chip).toBeFocused();
});

test("keeps the ticker in view while the table scrolls sideways", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The whole table fits on a desktop screen");
  const scroller = page.getByRole("region", { name: "Holdings, All accounts" });
  const ticker = scroller.getByRole("rowheader").first();
  const before = await ticker.boundingBox();
  await scroller.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(scroller.getByRole("columnheader", { name: "Cost", exact: true })).toBeInViewport();
  await expect(ticker).toBeInViewport();
  expect((await ticker.boundingBox())?.x).toBe(before?.x);
});
