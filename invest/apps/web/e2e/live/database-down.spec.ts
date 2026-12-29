import { spawn } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { expect, SCREENS, sidewaysScroll, test } from "../support";
import { signIn, startFresh } from "./session";

const PORT = 3001;
const PASSWORD = "not-the-password-0123456789";

test("with the database down, every screen says so and none shows a number", async ({
  page,
  allowProblem,
}) => {
  // The answer's own code, and React saying that a page failed on the server without saying why.
  allowProblem(/status of 500|React error #441/);
  await startFresh();
  await signIn(page);

  // A second server with the same settings, except that nothing answers at its database address.
  const server = spawn("npx", ["next", "start", "-p", String(PORT)], {
    env: { ...process.env, DATABASE_URL: `postgres://app_server:${PASSWORD}@127.0.0.1:1/postgres` },
    detached: true,
  });
  let log = "";
  server.stdout.on("data", (data) => {
    log += data;
  });
  server.stderr.on("data", (data) => {
    log += data;
  });

  try {
    await expect.poll(() => log).toContain("Starting in live mode");
    for (const path of SCREENS) {
      await page.goto(`http://localhost:${PORT}${path}`);
      await expect(page.getByRole("heading", { name: "This screen could not load" })).toBeVisible();
      await expect(page.locator("[data-figure]")).toHaveCount(0);
      expect(await sidewaysScroll(page), path).toBe(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id }) => id)).toEqual([]);
    }
    const response = await page.request.get(`http://localhost:${PORT}/api/portfolio`);
    expect(response.status()).toBe(500);
    expect(await response.text()).not.toMatch(/app_server|127\.0\.0\.1/);

    // The log says what happened, and holds no password and no account.
    expect(log).toContain("DatabaseError");
    expect(log).not.toContain(PASSWORD);
    expect(log).not.toContain("owner@example.com");
  } finally {
    if (server.pid) process.kill(-server.pid);
  }
});
