import { expect, test } from "../support";

// The palette is saved in the one demo account, so the two sizes must not change it at the same time.
test.describe.configure({ mode: "serial" });

test("the colorblind palette is saved and survives a reload", async ({ page }, { project }) => {
  test.skip(project.name !== "desktop", "Saved once for every device");
  const palette = () => page.locator("html").getAttribute("data-palette");
  const gain = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--gain"));

  await page.goto("/settings");
  const standard = await gain();
  const saved = page.waitForResponse((response) => response.request().method() === "POST");
  await page.getByRole("radio", { name: /Blue and orange/ }).check();
  await saved;
  await expect.poll(palette).toBe("colorblind");
  await page.reload();
  expect(await palette()).toBe("colorblind");
  expect(await gain()).not.toBe(standard);
  await expect(page.getByRole("radio", { name: /Blue and orange/ })).toBeChecked();

  await page.getByRole("radio", { name: /Green and red/ }).check();
  await expect.poll(palette).toBe("standard");
});
