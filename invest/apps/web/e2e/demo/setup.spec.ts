import { spawnSync } from "node:child_process";
import { expect, test } from "@playwright/test";

test("a setup that is half finished stops the server, and names what is missing", ({ browserName }, {
  project,
}) => {
  test.skip(project.name !== "desktop", `The same in ${browserName}`);
  const { PATH = "" } = process.env;
  const { status, stderr } = spawnSync("npx", ["next", "start", "-p", "3101"], {
    env: {
      PATH,
      NODE_ENV: "production",
      OWNER_EMAIL: "owner@example.com",
      SITE_URL: "http://localhost:3101",
    },
    encoding: "utf8",
    timeout: 15_000,
  });
  expect(status).toBe(1);
  expect(stderr).toContain(
    "The setup is not finished. Missing: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, DATABASE_URL, APP_SECRET.",
  );
  expect(stderr).not.toContain("owner@example.com");
});
