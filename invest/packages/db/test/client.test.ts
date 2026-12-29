import { once } from "node:events";
import { type AddressInfo, createConnection, createServer, type Socket } from "node:net";
import { sql } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { connect } from "../src/index";
import { REAL_POSTGRES_URL } from "./harness";

describe.runIf(REAL_POSTGRES_URL)("connecting to Postgres", () => {
  const sockets: Socket[] = [];
  // Like a busy pooler: the first connection reaches the database, and the others are left waiting.
  const pooler = createServer((client) => {
    sockets.push(client);
    if (sockets.length > 1) return;
    const { hostname, port } = new URL(REAL_POSTGRES_URL ?? "");
    const database = createConnection({ host: hostname, port: Number(port || 5432) });
    client.pipe(database).pipe(client);
  });

  afterEach(() => {
    for (const socket of sockets) socket.destroy();
    pooler.close();
  });

  it("finishes a transaction that reads an enum, even when no other connection is free", async () => {
    await once(pooler.listen(0, "127.0.0.1"), "listening");
    const url = new URL(REAL_POSTGRES_URL ?? "");
    url.hostname = "127.0.0.1";
    url.port = String((pooler.address() as AddressInfo).port);

    const { db, close } = connect(url.href);
    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`create type pg_temp.mood as enum ('calm')`);
      return tx.execute(sql`select 'calm'::pg_temp.mood as mood`);
    });
    await close();
    expect(rows).toEqual([{ mood: "calm" }]);
    expect(sockets).toHaveLength(1);
  });
});
