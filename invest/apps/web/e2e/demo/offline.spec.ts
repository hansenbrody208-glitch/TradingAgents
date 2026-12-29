import { expect, test } from "../support";

test("says when the connection is gone, and keeps the numbers", async ({ page, context, allowProblem }) => {
  // What Chromium and WebKit say about requests that were under way.
  allowProblem(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebKit encountered an internal error/);
  await page.goto("/");
  await expect(page.getByText(/You are offline/)).toBeHidden();
  await context.setOffline(true);
  await expect(page.getByText("You are offline. Numbers will not update until you reconnect.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Top movers" })).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText(/You are offline/)).toBeHidden();
});

test("opening a screen offline explains itself, and nothing private is stored", async ({
  page,
  context,
  browserName,
  allowProblem,
}) => {
  test.skip(browserName !== "chromium", "Playwright can only take a service worker offline in Chromium");
  allowProblem(/ERR_INTERNET_DISCONNECTED/);
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.goto("/portfolio");
  await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();

  const stored = await page.evaluate(async () => {
    const names = await caches.keys();
    const requests = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return requests.flat().map(({ url }) => new URL(url).pathname);
  });
  expect(stored).toEqual(["/offline.html"]);

  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Portfolio" })).toBeAttached();
});
