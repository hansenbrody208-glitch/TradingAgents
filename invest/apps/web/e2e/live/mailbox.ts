import { z } from "zod";

const listSchema = z.object({ messages: z.array(z.object({ ID: z.string(), Subject: z.string() })) });
const messageSchema = z.object({
  Subject: z.string(),
  HTML: z.string(),
  To: z.array(z.object({ Address: z.string() })),
});

/** The local stack's mailbox. It catches every email, so none leaves the computer. */
const at = (path: string) => `${process.env.MAILPIT_URL}/api/v1/${path}`;

export async function listEmails() {
  const response = await fetch(at("messages"));
  return listSchema.parse(await response.json()).messages;
}

export async function emptyMailbox(): Promise<void> {
  await fetch(at("messages"), { method: "DELETE" });
}

export async function openEmail(id: string) {
  const response = await fetch(at(`message/${id}`));
  const { Subject: subject, HTML: html, To: to } = messageSchema.parse(await response.json());
  return {
    subject,
    to: to.map(({ Address }) => Address),
    code: /\b\d{6}\b/.exec(html)?.[0] ?? "",
    link: /href="([^"]+)"/.exec(html)?.[1]?.replaceAll("&amp;", "&") ?? "",
  };
}
