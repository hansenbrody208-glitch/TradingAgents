import { connect } from "@invest/db";
import { expect, type Page } from "@playwright/test";
import { sql } from "drizzle-orm";
import { emptyMailbox, listEmails, openEmail } from "./mailbox";

export const OWNER = "owner@example.com";
export const STRANGER = "stranger@example.com";

export const admin = connect(process.env.MIGRATION_DATABASE_URL ?? "", { maxConnections: 1 });

/** No earlier attempts, no email sent a moment ago, nothing in the mailbox. */
export async function startFresh() {
  await admin.db.execute(sql`delete from ops.rate_limits`);
  await admin.db.execute(sql`update auth.users set recovery_sent_at = null, confirmation_sent_at = null`);
  await emptyMailbox();
}

/** Waits for the one email that was just asked for. */
export async function readEmail() {
  await expect.poll(async () => (await listEmails()).length).toBe(1);
  const [email] = await listEmails();
  return openEmail(email?.ID ?? "");
}

export async function askForCode(page: Page, email: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in code" }).click();
}

export async function typeCode(page: Page, code: string) {
  await page.getByLabel("Code from the email").fill(code);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function signIn(page: Page, path = "/") {
  await page.goto(path);
  await askForCode(page, OWNER);
  await expect(page.getByLabel("Code from the email")).toBeVisible();
  await typeCode(page, (await readEmail()).code);
  await page.waitForURL(path);
}
