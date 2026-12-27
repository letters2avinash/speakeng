import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, asUser, signUp, ids } from "./harness";

let db: PGlite;
const TASK = "70000000-0000-4000-8000-000000000001";
const Q1 = "71000000-0000-4000-8000-000000000001";
const Q2 = "71000000-0000-4000-8000-000000000002";
const Q3 = "71000000-0000-4000-8000-000000000003";
const ATT = (n: number) => `72000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const SLOT_G = "80000000-0000-4000-8000-000000000001";
const SLOT_P = "80000000-0000-4000-8000-000000000002";
const SLOT_P2 = "80000000-0000-4000-8000-000000000003";

async function attempt(uid: string, n: number, question = Q1, duration = 20000) {
  await asUser(db, uid, () =>
    db.query(
      `insert into public.speaking_attempts (id, user_id, question_id, task_type_id, audio_path, mime_type, duration_ms, bytes)
       values ('${ATT(n)}', '${uid}', '${question}', '${TASK}', '${uid}/a${n}.webm', 'audio/webm', ${duration}, 90000)`,
    ),
  );
}
async function score(n: number, overall: number, mock = false) {
  await db.exec(`insert into public.speaking_scores (attempt_id, overall, clarity, fluency, rhythm_stress, grammar, vocabulary, relevance, confidence,
      pronunciation_engine, judge_engine, is_mock)
    values ('${ATT(n)}', ${overall}, ${overall}, ${overall}, ${overall}, ${overall}, ${overall}, ${overall}, ${overall}, 'mock', 'mock', ${mock});
    update public.speaking_attempts set status = 'scored' where id = '${ATT(n)}';`);
}

beforeAll(async () => {
  db = await freshDb();
  await signUp(db, ids.adult, { name: "Asha" });
  await signUp(db, ids.adult2, { name: "Ravi" });
  await signUp(db, ids.adult3, { name: "Meera" });
  await signUp(db, ids.minor, { name: "Kabir", band: "13_17", guardian: "p@example.test" });
  await signUp(db, ids.minor2, { name: "Tara", band: "13_17", guardian: "q@example.test" });
  await signUp(db, ids.admin, { name: "Admin" });
  await signUp(db, ids.team, { name: "Teacher" });
  await db.exec(`
    update public.profiles set role = 'admin' where id = '${ids.admin}';
    update public.profiles set role = 'team' where id = '${ids.team}';
    insert into public.team_members (profile_id, title, skills) values ('${ids.team}', 'Speaking coach', '{confidence}');
    insert into public.speaking_task_types (id, slug, name, description, instructions, prep_seconds, max_seconds) values
      ('${TASK}', 'echo-chamber', 'Echo Chamber', 'Repeat sentences', 'Listen and repeat', 0, 20);
    insert into public.speaking_questions (id, task_type_id, prompt_text, sort_order) values
      ('${Q1}', '${TASK}', 'Repeat: I am going to the bank.', 0),
      ('${Q2}', '${TASK}', 'Repeat: Please send the form today.', 1),
      ('${Q3}', '${TASK}', 'Repeat: We will meet at the station.', 2);
    insert into public.speaking_attempts (id, user_id, question_id, task_type_id, audio_path, mime_type, duration_ms, bytes, status) values
      ('${ATT(900)}', '${ids.adult2}', '${Q1}', '${TASK}', 'x/y.webm', 'audio/webm', 1000, 10, 'queued');
  `);
});

afterAll(async () => {
  await db?.close();
});

describe("speaking attempts", () => {
  it("learners submit only for themselves", async () => {
    await expect(
      asUser(db, ids.adult, () =>
        db.query(
          `insert into public.speaking_attempts (user_id, question_id, task_type_id, audio_path, mime_type, duration_ms, bytes)
           values ('${ids.adult2}', '${Q1}', '${TASK}', 'p/x.webm', 'audio/webm', 1000, 10)`,
        ),
      ),
    ).rejects.toThrow();
  });

  it("rejects recordings longer than the task allows", async () => {
    await expect(attempt(ids.adult, 1, Q1, 60000)).rejects.toThrow(/TOO_LONG/);
  });

  it("rejects a question that does not belong to the task", async () => {
    await db.exec(`insert into public.speaking_task_types (id, slug, name, description, instructions, max_seconds)
      values ('70000000-0000-4000-8000-000000000009', 'other', 'Other', 'd', 'i', 30)`);
    await expect(
      asUser(db, ids.adult, () =>
        db.query(
          `insert into public.speaking_attempts (user_id, question_id, task_type_id, audio_path, mime_type, duration_ms, bytes)
           values ('${ids.adult}', '${Q1}', '70000000-0000-4000-8000-000000000009', 'a/b.webm', 'audio/webm', 1000, 10)`,
        ),
      ),
    ).rejects.toThrow(/QUESTION_MISMATCH/);
  });

  it("learners cannot read another learner's attempts or scores", async () => {
    await attempt(ids.adult, 1);
    const rows = await asUser(db, ids.adult2, () => db.query(`select id from public.speaking_attempts where id = '${ATT(1)}'`));
    expect(rows.rows).toHaveLength(0);
  });

  it("counts daily practice and updates the streak in India time", async () => {
    const p = await db.query<{ attempts: number }>(`select attempts from public.daily_practice where user_id = '${ids.adult}'`);
    expect(p.rows[0].attempts).toBeGreaterThanOrEqual(1);
    const s = await db.query<{ streak_days: number }>(`select streak_days from public.profiles where id = '${ids.adult}'`);
    expect(s.rows[0].streak_days).toBeGreaterThanOrEqual(1);
  });
});

describe("leaderboards", () => {
  beforeAll(async () => {
    // Adult 1 and Adult 2 score on Q1. Minor scores too. Mock scores must not rank.
    await attempt(ids.adult, 2, Q2);
    await attempt(ids.adult, 3, Q3);
    await attempt(ids.adult2, 4, Q1);
    await attempt(ids.minor, 5, Q1);
    await attempt(ids.adult3, 6, Q1);
    await score(1, 72);
    await score(2, 80);
    await score(3, 90);
    await score(4, 66);
    await score(5, 95);
    await score(6, 99, true); // mock: excluded
    await db.exec(`update public.speaking_attempts set status = 'scored' where id = '${ATT(6)}'`);
  });

  it("per-question board ranks best scores and hides mock scores", async () => {
    const r = await db.query<{ rank: number; display_name: string; best_score: number }>(
      `select rank, display_name, best_score from public.question_leaderboard('${Q1}', 'all', 50)`,
    );
    expect(r.rows[0]).toMatchObject({ rank: 1, display_name: "Young learner", best_score: 95 });
    expect(r.rows.find((x) => x.best_score === 99)).toBeUndefined();
    expect(r.rows.find((x) => x.display_name === "Kabir")).toBeUndefined();
  });

  it("overall board needs three questions and averages best scores", async () => {
    // Adult 1 answered Q1 (72) Q2 (80) Q3 (90) so average = 80.7 with three questions.
    const r = await db.query<{ display_name: string; avg_best: string; questions: number }>(
      `select display_name, avg_best, questions from public.overall_leaderboard('all', 50)`,
    );
    const asha = r.rows.find((x) => x.display_name === "Asha");
    expect(asha).toBeDefined();
    expect(Number(asha!.avg_best)).toBeCloseTo(80.7, 1);
    expect(asha!.questions).toBe(3);
    expect(r.rows.find((x) => x.display_name === "Ravi")).toBeUndefined();
  });

  it("weekly window excludes older attempts", async () => {
    await db.exec(`update public.speaking_attempts set created_at = now() - interval '20 days' where id = '${ATT(2)}'`);
    const r = await db.query(`select 1 from public.question_leaderboard('${Q2}', '7d', 50)`);
    expect(r.rows).toHaveLength(0);
    await db.exec(`update public.speaking_attempts set created_at = now() where id = '${ATT(2)}'`);
  });
});

describe("live bookings", () => {
  beforeAll(async () => {
    await db.exec(`
      insert into public.session_slots (id, team_member_id, kind, skill, starts_at, duration_minutes, capacity) values
        ('${SLOT_G}', '${ids.team}', 'group', 'Confidence', now() + interval '3 days', 60, 12),
        ('${SLOT_P}', '${ids.team}', 'personal', 'Interviews', now() + interval '4 days', 45, 3),
        ('${SLOT_P2}', '${ids.team}', 'personal', 'Interviews', now() + interval '5 days', 45, 3);
    `);
  });

  it("a group session takes up to 12 learners and then reports full", async () => {
    for (let i = 0; i < 12; i++) {
      const uid = `10000000-0000-4000-9000-${String(i).padStart(12, "0")}`;
      await signUp(db, uid, { name: `L${i}` });
      await db.exec(`insert into public.bookings (slot_id, user_id, seat_type) values ('${SLOT_G}', '${uid}', 'group')`);
    }
    const extra = "10000000-0000-4000-9000-999999999999";
    await signUp(db, extra, { name: "Late" });
    await expect(db.exec(`insert into public.bookings (slot_id, user_id, seat_type) values ('${SLOT_G}', '${extra}', 'group')`)).rejects.toThrow(/SLOT_FULL/);
  });

  it("a solo personal booking must be the only booking on the slot", async () => {
    await db.exec(`insert into public.bookings (slot_id, user_id, seat_type) values ('${SLOT_P}', '${ids.adult}', 'personal_shared')`);
    await expect(
      db.exec(`insert into public.bookings (slot_id, user_id, seat_type) values ('${SLOT_P}', '${ids.adult2}', 'personal_solo')`),
    ).rejects.toThrow(/SLOT_NOT_EMPTY/);
    await db.exec(`insert into public.bookings (slot_id, user_id, seat_type) values ('${SLOT_P2}', '${ids.adult2}', 'personal_solo')`);
    await expect(
      db.exec(`insert into public.bookings (slot_id, user_id, seat_type) values ('${SLOT_P2}', '${ids.adult3}', 'personal_shared')`),
    ).rejects.toThrow(/SLOT_TAKEN_SOLO/);
  });

  it("seat type must match the slot kind", async () => {
    await expect(
      db.exec(`insert into public.bookings (slot_id, user_id, seat_type) values ('${SLOT_G}', '${ids.adult3}', 'personal_shared')`),
    ).rejects.toThrow(/SEAT_TYPE_MISMATCH/);
  });

  it("a learner sees only their own bookings", async () => {
    const rows = await asUser(db, ids.adult3, () => db.query(`select id from public.bookings`));
    expect(rows.rows).toHaveLength(0);
  });
});

describe("messaging rules", () => {
  beforeAll(async () => {
    // Guardian consent is confirmed server-side (service role). Simulate that here.
    await db.exec(`update public.profiles set consent_status = 'verified' where id in ('${ids.minor}', '${ids.minor2}')`);
  });

  it("a minor with pending consent cannot message at all", async () => {
    await db.exec(`update public.profiles set consent_status = 'pending' where id = '${ids.minor2}'`);
    await asUser(db, ids.minor2, async () => {
      await expect(db.query(`select public.open_dm('${ids.minor}')`)).rejects.toThrow(/MESSAGING_NOT_ALLOWED/);
    });
    await db.exec(`update public.profiles set consent_status = 'verified' where id = '${ids.minor2}'`);
  });

  it("adults can open a DM and exchange messages", async () => {
    const conv = await asUser(db, ids.adult, () => db.query<{ id: string }>(`select public.open_dm('${ids.adult3}') as id`));
    const convId = conv.rows[0].id;
    await asUser(db, ids.adult, () =>
      db.exec(`insert into public.messages (conversation_id, sender_id, body) values ('${convId}', '${ids.adult}', 'Hi Meera')`),
    );
    const seen = await asUser(db, ids.adult3, () => db.query(`select body from public.messages where conversation_id = '${convId}'`));
    expect(seen.rows).toHaveLength(1);
  });

  it("a minor cannot open a DM with a non-friend", async () => {
    await asUser(db, ids.minor, async () => {
      await expect(db.query(`select public.open_dm('${ids.adult}')`)).rejects.toThrow(/MESSAGING_NOT_ALLOWED/);
    });
  });

  it("blocks stop DMs in both directions", async () => {
    await asUser(db, ids.adult, () => db.exec(`select public.block_user('${ids.adult2}')`));
    await asUser(db, ids.adult2, async () => {
      await expect(db.query(`select public.open_dm('${ids.adult}')`)).rejects.toThrow(/MESSAGING_NOT_ALLOWED/);
    });
    await asUser(db, ids.adult, () => db.exec(`delete from public.blocks where blocked_id = '${ids.adult2}'`));
  });

  it("minors message friends only, after a friend request is accepted", async () => {
    await asUser(db, ids.minor, () => db.exec(`select public.send_friend_request('${ids.minor2}')`));
    const req = await db.query<{ id: string }>(`select id from public.friend_requests where requester_id = '${ids.minor}'`);
    await asUser(db, ids.minor2, () => db.exec(`select public.accept_friend_request('${req.rows[0].id}')`));
    const conv = await asUser(db, ids.minor, () => db.query<{ id: string }>(`select public.open_dm('${ids.minor2}') as id`));
    await asUser(db, ids.minor, () =>
      db.exec(`insert into public.messages (conversation_id, sender_id, body) values ('${conv.rows[0].id}', '${ids.minor}', 'Hello friend')`),
    );
  });

  it("a non-member cannot post into a conversation", async () => {
    const conv = await db.query<{ id: string }>(`select id from public.conversations limit 1`);
    await asUser(db, ids.adult2, async () => {
      await expect(
        db.exec(`insert into public.messages (conversation_id, sender_id, body) values ('${conv.rows[0].id}', '${ids.adult2}', 'hey')`),
      ).rejects.toThrow();
    });
  });

  it("messages containing blocked abuse terms are rejected", async () => {
    await db.exec(`insert into public.blocked_terms (term, category, action) values ('slurword', 'abuse', 'reject')`);
    const conv = await asUser(db, ids.adult, () => db.query<{ id: string }>(`select public.open_dm('${ids.adult3}') as id`));
    await asUser(db, ids.adult, async () => {
      await expect(
        db.exec(`insert into public.messages (conversation_id, sender_id, body) values ('${conv.rows[0].id}', '${ids.adult}', 'you slurword')`),
      ).rejects.toThrow(/CONTENT_BLOCKED/);
    });
  });
});

describe("posts, comments and moderation", () => {
  it("a minor's post is forced to friends-only visibility", async () => {
    await asUser(db, ids.minor, () =>
      db.exec(`insert into public.posts (id, author_id, body, visibility) values ('90000000-0000-4000-8000-000000000001', '${ids.minor}', 'My first week', 'public')`),
    );
    const v = await db.query<{ visibility: string }>(`select visibility from public.posts where id = '90000000-0000-4000-8000-000000000001'`);
    expect(v.rows[0].visibility).toBe("friends");
  });

  it("a non-friend cannot see a friends-only post", async () => {
    const rows = await asUser(db, ids.adult3, () => db.query(`select id from public.posts where id = '90000000-0000-4000-8000-000000000001'`));
    expect(rows.rows).toHaveLength(0);
  });

  it("auto-filtered abuse terms hide the post and file an automatic report", async () => {
    await db.exec(`insert into public.blocked_terms (term, category, action) values ('spamlink', 'scam', 'hide')`);
    await asUser(db, ids.adult, () =>
      db.exec(`insert into public.posts (id, author_id, body) values ('90000000-0000-4000-8000-000000000002', '${ids.adult}', 'Visit spamlink now')`),
    );
    const own = await asUser(db, ids.adult, () => db.query<{ hidden: boolean }>(`select hidden from public.posts where id = '90000000-0000-4000-8000-000000000002'`));
    expect(own.rows[0].hidden).toBe(true);
    const others = await asUser(db, ids.adult2, () => db.query(`select id from public.posts where id = '90000000-0000-4000-8000-000000000002'`));
    expect(others.rows).toHaveLength(0);
    const rep = await db.query(`select id from public.reports where target_id = '90000000-0000-4000-8000-000000000002' and reporter_id is null`);
    expect(rep.rows).toHaveLength(1);
  });

  it("users cannot unhide their own content", async () => {
    await asUser(db, ids.adult, () => db.exec(`update public.posts set hidden = false where id = '90000000-0000-4000-8000-000000000002'`));
    const r = await db.query<{ hidden: boolean }>(`select hidden from public.posts where id = '90000000-0000-4000-8000-000000000002'`);
    expect(r.rows[0].hidden).toBe(true);
  });

  it("report_content records a report for staff review", async () => {
    await asUser(db, ids.adult2, () =>
      db.query(`select public.report_content('post', '90000000-0000-4000-8000-000000000001', 'harassment', 'rude')`),
    );
    const staff = await asUser(db, ids.admin, () => db.query(`select id from public.reports where reporter_id = '${ids.adult2}'`));
    expect(staff.rows.length).toBeGreaterThan(0);
  });

  it("users are rate limited on posts", async () => {
    let hit = false;
    for (let i = 0; i < 12; i++) {
      try {
        await asUser(db, ids.adult3, () =>
          db.exec(`insert into public.posts (author_id, body) values ('${ids.adult3}', 'post ${i}')`),
        );
      } catch (e) {
        if (String(e).includes("RATE_LIMITED")) hit = true;
      }
    }
    expect(hit).toBe(true);
  });
});
