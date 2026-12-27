import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, asUser, signUp, ids } from "./harness";

let db: PGlite;
const G = {
  a: "00000000-0000-4000-8000-0000000000b1",
  b: "00000000-0000-4000-8000-0000000000b2",
  c: "00000000-0000-4000-8000-0000000000b3",
};

beforeAll(async () => {
  db = await freshDb();
  await signUp(db, G.a, { name: "Adult A" });
  await signUp(db, G.b, { name: "Adult B" });
  await signUp(db, G.c, { name: "Adult C" });
  await signUp(db, ids.minor, { name: "Minor", band: "13_17", guardian: "g@example.test" });
  await db.exec(`update public.profiles set consent_status = 'verified' where id = '${ids.minor}'`);
});
afterAll(async () => {
  await db?.close();
});

describe("group chats", () => {
  it("adults can open a group with several members", async () => {
    const r = await asUser(db, G.a, () =>
      db.query<{ id: string }>(`select public.create_group('Study circle', array['${G.b}'::uuid, '${G.c}'::uuid]) as id`),
    );
    expect(r.rows[0].id).toMatch(/^[0-9a-f-]{36}$/);
    const members = await db.query(`select count(*)::int as n from public.conversation_members where conversation_id = '${r.rows[0].id}'`);
    expect((members.rows[0] as { n: number }).n).toBe(3);
  });

  it("refuses a group when any pair is blocked", async () => {
    await asUser(db, G.b, () => db.exec(`select public.block_user('${G.c}')`));
    await asUser(db, G.a, async () => {
      await expect(db.query(`select public.create_group('Blocked pair', array['${G.b}'::uuid, '${G.c}'::uuid])`)).rejects.toThrow(/MESSAGING_NOT_ALLOWED/);
    });
    await asUser(db, G.b, () => db.exec(`delete from public.blocks where blocker_id = '${G.b}'`));
  });

  it("a minor cannot be added to a group with a non-friend", async () => {
    await asUser(db, G.a, async () => {
      await expect(db.query(`select public.create_group('With minor', array['${ids.minor}'::uuid])`)).rejects.toThrow(/MESSAGING_NOT_ALLOWED/);
    });
  });

  it("rejects empty titles and oversized groups", async () => {
    await asUser(db, G.a, async () => {
      await expect(db.query(`select public.create_group('   ', array['${G.b}'::uuid])`)).rejects.toThrow(/BAD_TITLE/);
      const many = Array.from({ length: 12 }, (_, i) => `00000000-0000-4000-9000-${String(i).padStart(12, "0")}`);
      await expect(db.query(`select public.create_group('Big', array['${many.join("','")}']::uuid[])`)).rejects.toThrow(/GROUP_SIZE|MESSAGING|NOT_AUTH|violates/);
    });
  });
});

describe("notifications and push subscriptions are private", () => {
  it("a learner reads only their own notifications", async () => {
    await db.exec(`insert into public.notifications (user_id, kind) values ('${G.a}', 'post_like'), ('${G.b}', 'post_like')`);
    const rows = await asUser(db, G.a, () => db.query(`select user_id from public.notifications`));
    expect(rows.rows.every((r) => (r as { user_id: string }).user_id === G.a)).toBe(true);
    expect(rows.rows.length).toBeGreaterThan(0);
  });

  it("push subscriptions are visible only to their owner", async () => {
    await db.exec(`insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_key) values ('${G.a}', 'https://push.example/a', 'p', 'a')`);
    const other = await asUser(db, G.b, () => db.query(`select id from public.push_subscriptions`));
    expect(other.rows).toHaveLength(0);
  });
});
