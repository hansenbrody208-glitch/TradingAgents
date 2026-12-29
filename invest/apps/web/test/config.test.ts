import { describe, expect, it } from "vitest";
import { parseConfig } from "@/server/config";

const complete = {
  SUPABASE_URL: "https://abcdefgh.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example",
  DATABASE_URL: "postgresql://app_server.abcdefgh:example-password@pooler.example.com:6543/postgres",
  OWNER_EMAIL: "Owner@Example.com",
  SITE_URL: "https://invest.example.com/",
  APP_SECRET: "0123456789abcdef0123456789abcdef",
};

describe("which mode the app starts in", () => {
  it("is demo when nothing is set up", () => {
    expect(parseConfig({})).toEqual({ mode: "demo" });
    expect(parseConfig({ PATH: "/usr/bin", NODE_ENV: "production" })).toEqual({ mode: "demo" });
  });

  it("is demo when every line of the example file is still blank", () => {
    const blank = Object.fromEntries(Object.keys(complete).map((name) => [name, ""]));
    expect(parseConfig({ ...blank, APP_MODE: "" })).toEqual({ mode: "demo" });
  });

  it("is demo when asked for, whatever else is set", () => {
    expect(parseConfig({ ...complete, APP_MODE: "demo" })).toEqual({ mode: "demo" });
  });

  it("is live when everything is there", () => {
    expect(parseConfig(complete)).toMatchObject({
      mode: "live",
      settings: { OWNER_EMAIL: "owner@example.com", SITE_URL: "https://invest.example.com" },
    });
  });
});

describe("a setup that is not finished", () => {
  it.each(Object.keys(complete))("refuses to start without %s, and never falls back to demo", (name) => {
    expect(() => parseConfig({ ...complete, [name]: "" })).toThrow(`Missing: ${name}.`);
  });

  it("names what is wrong without repeating any value", () => {
    const start = () => parseConfig({ ...complete, DATABASE_URL: "my-password", APP_SECRET: "too short" });
    expect(start).toThrow("Not valid: DATABASE_URL, APP_SECRET.");
    expect(start).not.toThrow(/my-password|too short/);
  });
});
