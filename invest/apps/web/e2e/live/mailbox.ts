import { expect } from "@playwright/test";
import { z } from "zod";

const { MAILPIT_URL = "" } = process.env;

const listSchema = z.object({ messages: z.array(z.object({ ID: z.string() })) });
const messageSchema = z.object({
  Subject: z.string(),
  HTML: z.string(),
  To: z.array(z.object({ Address: z.string() })),
});

async function messages() {
  const response = await fetch(`${MAILPIT_URL}/api/v1/messages`);
  return listSchema.parse(await response.json()).messages;
}

export async function emptyMailbox(): Promise<void> {
  await fetch(`${MAILPIT_URL}/api/v1/messages`, { method: "DELETE" });
}

export const countEmails = async (): Promise<number> => (await messages()).length;

/** Waits for the one email that was just asked for. */
export async function readEmail() {
  await expect.poll(countEmails).toBe(1);
  const [first] = await messages();
  const response = await fetch(`${MAILPIT_URL}/api/v1/message/${first?.ID}`);
  const { Subject: subject, HTML: html, To: to } = messageSchema.parse(await response.json());
  return {
    subject,
    to: to.map(({ Address }) => Address),
    code: /\b\d{6}\b/.exec(html)?.[0] ?? "",
    link: /href="([^"]+)"/.exec(html)?.[1]?.replaceAll("&amp;", "&") ?? "",
  };
}
