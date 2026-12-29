import { expect, SCREENS, test } from "../support";

test("every screen sends the security headers and a new nonce each time", async ({ request }) => {
  const nonces = new Set<string | undefined>();
  for (const path of [...SCREENS, "/"]) {
    const headers = (await request.get(path)).headers();
    const policy = headers["content-security-policy"] ?? "";
    nonces.add(/script-src 'self' 'nonce-([^']+)' 'strict-dynamic';/.exec(policy)?.[1]);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(headers).toMatchObject({
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "same-origin",
      "x-robots-tag": "noindex, nofollow",
    });
    expect(headers["cache-control"]).toContain("no-store");
    expect(headers).not.toHaveProperty("x-powered-by");
  }
  expect(nonces.size).toBe(SCREENS.length + 1);
  expect(nonces).not.toContain(undefined);
});

test("answers with your numbers are never cached", async ({ request }) => {
  for (const path of ["/api/portfolio", "/api/watchlists"]) {
    expect((await request.get(path)).headers()["cache-control"]).toBe("private, no-store");
  }
});

test("can be installed: the manifest and every icon it names are there", async ({ page, request }) => {
  await page.goto("/");
  const link = page.locator('link[rel="manifest"]');
  const manifest = await (await request.get((await link.getAttribute("href")) ?? "")).json();
  expect(manifest).toMatchObject({ name: "Basis", start_url: "/", display: "standalone" });
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  for (const src of [apple, ...manifest.icons.map((icon: { src: string }) => icon.src)]) {
    const response = await request.get(src);
    expect(response.status(), src).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
  }
  // Browsers ask for this one on their own when a page has no icon of its own, such as a JSON answer.
  expect((await request.get("/favicon.ico")).status()).toBe(200);
});

test("asks search engines to stay away", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
});
