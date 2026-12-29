import { defineConfig, devices } from "@playwright/test";

const isCi = Boolean(process.env.CI);

/**
 * Two runs. The usual one covers every screen in Demo mode and needs nothing else. `npm run e2e:live` sets E2E_LIVE
 * and covers sign-in against a real Supabase on this computer.
 */
const isLive = Boolean(process.env.E2E_LIVE);
const port = isLive ? 3000 : 3100;

// WebKit is the engine inside Safari. Playwright's Docker image has it, and CI runs the phone tests there.
const phoneBrowser = process.env.E2E_WEBKIT ? "webkit" : "chromium";
const chromiumPath = process.env.CHROMIUM_PATH;
const chromium = chromiumPath ? { launchOptions: { executablePath: chromiumPath } } : {};

const phone = {
  ...devices["iPhone 15"],
  viewport: { width: 390, height: 844 },
  browserName: phoneBrowser,
  ...(phoneBrowser === "chromium" ? chromium : {}),
} as const;
const desktop = { browserName: "chromium", viewport: { width: 1440, height: 900 }, ...chromium } as const;

export default defineConfig({
  testDir: isLive ? "e2e/live" : "e2e/demo",
  // The live tests share one account, one mailbox and one set of rate limits.
  fullyParallel: !isLive,
  ...(isLive ? { workers: 1 } : {}),
  forbidOnly: isCi,
  retries: 0,
  reporter: isCi ? [["list"], ["html", { open: "never" }]] : "list",
  timeout: 20_000,
  expect: { timeout: 5_000 },
  use: { baseURL: `http://localhost:${port}`, trace: isCi ? "retain-on-failure" : "off" },
  projects: isLive
    ? [{ name: "live", use: phone }]
    : [
        { name: "iphone", use: phone },
        { name: "desktop", use: desktop },
      ],
  webServer: {
    command: `npm run start -- -p ${port}`,
    url: `http://localhost:${port}/login`,
    env: { NEXT_TELEMETRY_DISABLED: "1", ...(isLive ? {} : { APP_MODE: "demo" }) },
    // A server that is already running on the live port has someone else's settings.
    reuseExistingServer: !isCi && !isLive,
  },
});
