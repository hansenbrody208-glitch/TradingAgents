import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, safePath } from "@/server/security";
import { isOwner } from "@/server/viewer";

describe("where sign-in may send you", () => {
  it.each([
    ["/portfolio", "/portfolio"],
    ["/portfolio?account=abc", "/portfolio?account=abc"],
    ["/markets#part", "/markets"],
  ])("allows %s", (path, expected) => {
    expect(safePath(path)).toBe(expected);
  });

  it.each([
    undefined,
    null,
    "",
    "portfolio",
    "https://evil.example",
    "//evil.example",
    "///evil.example",
    "/\\evil.example",
    "/\\/evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "javascript:alert(1)",
    "\\\\evil.example",
    " /portfolio",
  ])("turns %j into the home page", (path) => {
    expect(safePath(path)).toBe("/");
  });
});

describe("the content security policy", () => {
  const policy = (options = {}) =>
    Object.fromEntries(
      contentSecurityPolicy({ nonce: "abc", isSecure: true, isDevelopment: false, ...options })
        .split("; ")
        .map((directive) => {
          const [name = "", ...values] = directive.split(" ");
          return [name, values];
        }),
    );

  it("runs only scripts that carry this request's nonce", () => {
    expect(policy()["script-src"]).toEqual(["'self'", "'nonce-abc'", "'strict-dynamic'"]);
  });

  it("keeps the page from talking to anyone else, being framed, or posting elsewhere", () => {
    const { "connect-src": connect, "frame-ancestors": frames, "form-action": forms } = policy();
    expect([connect, frames, forms]).toEqual([["'self'"], ["'none'"], ["'self'"]]);
  });

  it("does not force https on a plain local server, which would break Safari there", () => {
    expect(policy({ isSecure: false })).not.toHaveProperty("upgrade-insecure-requests");
    expect(policy()).toHaveProperty("upgrade-insecure-requests");
  });

  it("allows eval only in development, where the framework needs it", () => {
    expect(policy()["script-src"]).not.toContain("'unsafe-eval'");
    expect(policy({ isDevelopment: true })["script-src"]).toContain("'unsafe-eval'");
  });
});

describe("the owner", () => {
  it("is the one address, in any capitals, and nobody else", () => {
    expect(isOwner({ email: "Owner@Example.com" }, "owner@example.com")).toBe(true);
    expect(isOwner({ email: "other@example.com" }, "owner@example.com")).toBe(false);
    expect(isOwner({}, "owner@example.com")).toBe(false);
    expect(isOwner(undefined, "owner@example.com")).toBe(false);
  });
});
