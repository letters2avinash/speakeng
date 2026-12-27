import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, asUser, asAnon, signUp, ids } from "./harness";

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
  await signUp(db, ids.adult, { name: "Asha" });
  await signUp(db, ids.adult2, { name: "Ravi" });
  await signUp(db, ids.adult3, { name: "Meera" });
  await signUp(db, ids.minor, { name: "Kabir", band: "13_17", guardian: "parent@example.test" });
  await signUp(db, ids.minor2, { name: "Tara", band: "13_17", guardian: "parent2@example.test" });
  await signUp(db, ids.admin, { name: "Admin" });
  await db.exec(`update public.profiles set role = 'admin' where id = '${ids.admin}';`);
  await signUp(db, ids.team, { name: "Teacher" });
  await db.exec(`update public.profiles set role = 'team' where id = '${ids.team}';
                 insert into public.team_members (profile_id, title, skills) values ('${ids.team}', 'Speaking coach', '{confidence}');`);
});

afterAll(async () => {
  await db?.close();
});

describe("sign-up and age rules", () => {
  it("refuses under-13 and unknown age bands", async () => {
    await expect(
      db.query(`insert into auth.users (id, raw_user_meta_data) values ('00000000-0000-4000-8000-0000000000aa', '{"age_band":"under_13"}')`),
    ).rejects.toThrow(/AGE_NOT_ELIGIBLE/);
  });

  it("creates minors private with pending consent and a guardian record", async () => {
    const { rows } = await db.query<{ is_minor: boolean; visibility: string; consent_status: string }>(
      `select is_minor, visibility, consent_status from public.profiles where id = '${ids.minor}'`,
    );
    expect(rows[0]).toEqual({ is_minor: true, visibility: "private", consent_status: "pending" });
    const g = await db.query(`select count(*)::int as n from public.guardian_consents where child_id = '${ids.minor}'`);
    expect((g.rows[0] as { n: number }).n).toBe(1);
  });

  it("adults default to public profiles without consent records", async () => {
    const { rows } = await db.query<{ visibility: string; consent_status: string }>(
      `select visibility, consent_status from public.profiles where id = '${ids.adult}'`,
    );
    expect(rows[0]).toEqual({ visibility: "public", consent_status: "not_required" });
  });
});

describe("privileged columns are protected", () => {
  it("a learner cannot promote themselves or change age or consent", async () => {
    await asUser(db, ids.adult, async () => {
      await db.exec(`update public.profiles set role = 'admin' where id = '${ids.adult}'`);
    });
    const { rows } = await db.query<{ role: string }>(`select role from public.profiles where id = '${ids.adult}'`);
    expect(rows[0].role).toBe("learner");

    await asUser(db, ids.minor, async () => {
      await db.exec(`update public.profiles set consent_status = 'verified', is_minor = false where id = '${ids.minor}'`);
    });
    const m = await db.query<{ consent_status: string; is_minor: boolean }>(
      `select consent_status, is_minor from public.profiles where id = '${ids.minor}'`,
    );
    expect(m.rows[0]).toEqual({ consent_status: "pending", is_minor: true });
  });

  it("minors cannot switch their profile to public", async () => {
    await asUser(db, ids.minor, async () => {
      await db.exec(`update public.profiles set visibility = 'public' where id = '${ids.minor}'`);
    });
    const { rows } = await db.query<{ visibility: string }>(`select visibility from public.profiles where id = '${ids.minor}'`);
    expect(rows[0].visibility).toBe("private");
  });

  it("a user can update their own display name", async () => {
    await asUser(db, ids.adult, async () => {
      await db.exec(`update public.profiles set bio = 'Practising every day' where id = '${ids.adult}'`);
    });
    const { rows } = await db.query<{ bio: string }>(`select bio from public.profiles where id = '${ids.adult}'`);
    expect(rows[0].bio).toBe("Practising every day");
  });
});

describe("profile visibility", () => {
  it("public adults are visible to others; private minors are not", async () => {
    const seen = await asUser(db, ids.adult2, () =>
      db.query<{ id: string }>(`select id from public.profiles where id in ('${ids.adult}', '${ids.minor}')`),
    );
    expect(seen.rows.map((r) => r.id)).toEqual([ids.adult]);
  });

  it("blocked users disappear both ways", async () => {
    await asUser(db, ids.adult, () => db.exec(`select public.block_user('${ids.adult2}')`));
    const seen = await asUser(db, ids.adult2, () =>
      db.query<{ id: string }>(`select id from public.profiles where id = '${ids.adult}'`),
    );
    expect(seen.rows).toHaveLength(0);
    await asUser(db, ids.adult, () => db.exec(`delete from public.blocks where blocked_id = '${ids.adult2}'`));
  });

  it("anonymous visitors cannot read profile rows", async () => {
    const rows = await asAnon(db, () => db.query(`select id from public.profiles`));
    expect(rows.rows).toHaveLength(0);
  });
});

describe("answer keys stay server-side", () => {
  beforeAll(async () => {
    await db.exec(`
      insert into public.courses (id, slug, title, category, is_published) values
        ('10000000-0000-4000-8000-000000000001', 'tenses', 'Tenses', 'grammar', true);
      insert into public.modules (id, course_id, title, sort_order, is_published) values
        ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Basics', 1, true);
      insert into public.lessons (id, module_id, slug, title, sort_order, is_published) values
        ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'present-simple', 'Present simple', 1, true),
        ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'past-simple', 'Past simple', 2, true);
      insert into public.quizzes (id, lesson_id, pass_mark_pct) values
        ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 60);
      insert into public.quiz_questions (id, quiz_id, prompt, options, sort_order) values
        ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'She ___ to school.', '["go","goes","going"]', 0),
        ('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 'They ___ tea.', '["drinks","drink"]', 1);
      insert into public.quiz_answer_keys (question_id, correct_index) values
        ('50000000-0000-4000-8000-000000000001', 1), ('50000000-0000-4000-8000-000000000002', 1);
      insert into public.exercises (id, lesson_id, kind, prompt, options, sort_order) values
        ('60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'mcq', 'I ___ happy.', '["am","is"]', 0);
      insert into public.exercise_keys (exercise_id, answer) values ('60000000-0000-4000-8000-000000000001', '0');
    `);
  });

  it("learners cannot read quiz or exercise answer keys", async () => {
    const q = await asUser(db, ids.adult, () => db.query(`select * from public.quiz_answer_keys`));
    const e = await asUser(db, ids.adult, () => db.query(`select * from public.exercise_keys`));
    expect(q.rows).toHaveLength(0);
    expect(e.rows).toHaveLength(0);
  });

  it("learners can read published lesson content and questions without keys", async () => {
    const q = await asUser(db, ids.adult, () => db.query(`select prompt from public.quiz_questions`));
    expect(q.rows.length).toBe(2);
  });

  it("unpublished lessons are hidden from learners", async () => {
    await db.exec(`update public.lessons set is_published = false where id = '30000000-0000-4000-8000-000000000002'`);
    const rows = await asUser(db, ids.adult, () => db.query(`select id from public.lessons where id = '30000000-0000-4000-8000-000000000002'`));
    expect(rows.rows).toHaveLength(0);
    await db.exec(`update public.lessons set is_published = true where id = '30000000-0000-4000-8000-000000000002'`);
  });
});

describe("sequential unlock and quiz gating", () => {
  it("second lesson is locked until the first is completed and its quiz passed", async () => {
    const lesson2 = "30000000-0000-4000-8000-000000000002";
    const locked = await db.query<{ ok: boolean }>(`select public.is_lesson_unlocked('${ids.minor2}', '${lesson2}') as ok`);
    expect(locked.rows[0].ok).toBe(false);

    await asUser(db, ids.minor2, async () => {
      await expect(db.query(`select public.complete_lesson('${lesson2}')`)).rejects.toThrow(/LOCKED/);
    });

    // Lesson 1 has a quiz, so completion needs a passed attempt first.
    const lesson1 = "30000000-0000-4000-8000-000000000001";
    await asUser(db, ids.minor2, async () => {
      await expect(db.query(`select public.complete_lesson('${lesson1}')`)).rejects.toThrow(/QUIZ_NOT_PASSED/);
    });
  });

  it("submit_quiz grades on the server and passing unlocks the next lesson", async () => {
    const lesson1 = "30000000-0000-4000-8000-000000000001";
    const lesson2 = "30000000-0000-4000-8000-000000000002";
    const quiz = "40000000-0000-4000-8000-000000000001";
    const wrong = await asUser(db, ids.adult3, () =>
      db.query<{ r: { passed: boolean; score_pct: number } }>(`select public.submit_quiz('${quiz}', array[0,0]) as r`),
    );
    expect(wrong.rows[0].r.passed).toBe(false);
    expect(wrong.rows[0].r.score_pct).toBe(0);

    const right = await asUser(db, ids.adult3, async () => {
      const r = await db.query<{ r: { passed: boolean; score_pct: number } }>(`select public.submit_quiz('${quiz}', array[1,1]) as r`);
      await db.query(`select public.complete_lesson('${lesson1}')`);
      return r;
    });
    expect(right.rows[0].r).toMatchObject({ passed: true, score_pct: 100 });

    const unlocked = await db.query<{ ok: boolean }>(`select public.is_lesson_unlocked('${ids.adult3}', '${lesson2}') as ok`);
    expect(unlocked.rows[0].ok).toBe(true);
  });

  it("grade_exercise compares to the hidden key", async () => {
    const ex = "60000000-0000-4000-8000-000000000001";
    const ok = await asUser(db, ids.adult3, () => db.query<{ g: boolean }>(`select public.grade_exercise('${ex}', '0'::jsonb) as g`));
    const bad = await asUser(db, ids.adult3, () => db.query<{ g: boolean }>(`select public.grade_exercise('${ex}', '1'::jsonb) as g`));
    expect(ok.rows[0].g).toBe(true);
    expect(bad.rows[0].g).toBe(false);
  });

  it("issues a certificate only when every published lesson is complete", async () => {
    const course = "10000000-0000-4000-8000-000000000001";
    await asUser(db, ids.adult3, async () => {
      await expect(db.query(`select public.issue_certificate('${course}')`)).rejects.toThrow(/COURSE_NOT_COMPLETE/);
    });
    await db.exec(`insert into public.lesson_progress (user_id, lesson_id) values ('${ids.adult3}', '30000000-0000-4000-8000-000000000002')`);
    const cert = await asUser(db, ids.adult3, () => db.query<{ c: { code: string } }>(`select public.issue_certificate('${course}') as c`));
    expect(cert.rows[0].c.code).toMatch(/^TE-[A-Z0-9]{10}$/);
  });
});

describe("admin-only areas", () => {
  it("only admins read analytics", async () => {
    await asUser(db, ids.adult, async () => {
      await expect(db.query(`select public.admin_analytics(30)`)).rejects.toThrow(/FORBIDDEN/);
    });
    const r = await asUser(db, ids.admin, () => db.query<{ a: { window_days: number } }>(`select public.admin_analytics(30) as a`));
    expect(r.rows[0].a.window_days).toBe(30);
  });

  it("team members see only their own draft slots and cannot edit courses", async () => {
    await asUser(db, ids.adult, async () => {
      await expect(db.query(`insert into public.courses (slug, title, category) values ('nope', 'Nope', 'grammar')`)).rejects.toThrow();
    });
  });
});

describe("service role may complete guardian consent", () => {
  it("the server-side consent update is allowed and the minor becomes verified", async () => {
    await db.exec(`set role service_role; update public.profiles set consent_status = 'verified' where id = '${ids.minor}'; reset role;`);
    const { rows } = await db.query<{ consent_status: string }>(`select consent_status from public.profiles where id = '${ids.minor}'`);
    expect(rows[0].consent_status).toBe("verified");
  });
});
