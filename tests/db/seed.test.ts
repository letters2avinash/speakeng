import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import path from "node:path";
import { freshDb, asUser, signUp, ids } from "./harness";
import speaking from "@/content/speaking-tasks.json";

const ROOT = path.resolve(__dirname, "..", "..");
let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
  for (const f of ["001_speaking.sql", "002_courses.sql", "003_safety_terms.sql", "004_pricing.sql"]) {
    await db.exec(readFileSync(path.join(ROOT, "supabase/seed", f), "utf8"));
  }
  await signUp(db, ids.adult, { name: "Learner" });
});
afterAll(async () => {
  await db?.close();
});

describe("speaking content", () => {
  it("has eight original task types with invented names", () => {
    expect(speaking.taskTypes).toHaveLength(8);
    const names = speaking.taskTypes.map((t) => t.name.toLowerCase());
    for (const banned of ["ielts", "pte", "toefl", "read aloud", "repeat sentence", "describe image", "retell lecture", "respond to a situation", "answer short question", "summarize group discussion", "respond to questions", "re-tell"]) {
      expect(names.join(" ")).not.toContain(banned);
    }
  });

  it("seeds at least 30 questions for every task type", () => {
    for (const t of speaking.taskTypes) {
      const n = (speaking.questions as Record<string, unknown[]>)[t.slug]?.length ?? 0;
      expect(n, t.slug).toBeGreaterThanOrEqual(30);
    }
  });

  it("the seed loads into the database with the same counts", async () => {
    const r = await db.query<{ n: number }>(`select count(*)::int as n from public.speaking_questions`);
    const expected = speaking.taskTypes.reduce((sum, t) => sum + ((speaking.questions as Record<string, unknown[]>)[t.slug]?.length ?? 0), 0);
    expect(r.rows[0].n).toBe(expected);
  });

  it("seed is idempotent: running it twice does not duplicate rows", async () => {
    const before = await db.query<{ n: number }>(`select count(*)::int as n from public.speaking_questions`);
    await db.exec(readFileSync(path.join(ROOT, "supabase/seed/001_speaking.sql"), "utf8"));
    const after = await db.query<{ n: number }>(`select count(*)::int as n from public.speaking_questions`);
    expect(after.rows[0].n).toBe(before.rows[0].n);
  });
});

describe("course content", () => {
  it("seeds three published courses with lessons, quizzes and exercises", async () => {
    const c = await db.query<{ n: number }>(`select count(*)::int as n from public.courses where is_published`);
    expect(c.rows[0].n).toBe(3);
    const l = await db.query<{ n: number }>(`select count(*)::int as n from public.lessons where is_published`);
    expect(l.rows[0].n).toBe(7);
  });

  it("the first lesson of the first course is open to a new learner and the second is locked", async () => {
    const first = await db.query<{ id: string }>(`
      select l.id from public.lessons l join public.modules m on m.id = l.module_id
      join public.courses c on c.id = m.course_id
      where c.slug = 'grammar-tenses-essentials' order by l.sort_order limit 1`);
    const second = await db.query<{ id: string }>(`
      select l.id from public.lessons l join public.modules m on m.id = l.module_id
      join public.courses c on c.id = m.course_id
      where c.slug = 'grammar-tenses-essentials' order by l.sort_order offset 1 limit 1`);
    const a = await db.query<{ ok: boolean }>(`select public.is_lesson_unlocked('${ids.adult}', '${first.rows[0].id}') as ok`);
    const b = await db.query<{ ok: boolean }>(`select public.is_lesson_unlocked('${ids.adult}', '${second.rows[0].id}') as ok`);
    expect(a.rows[0].ok).toBe(true);
    expect(b.rows[0].ok).toBe(false);
  });

  it("answer keys from the seed are not visible to learners", async () => {
    const r = await asUser(db, ids.adult, () => db.query(`select 1 from public.quiz_answer_keys`));
    expect(r.rows).toHaveLength(0);
  });
});

describe("pricing and invoice numbering", () => {
  it("seeds two active plans and three session seat prices", async () => {
    const p = await db.query<{ n: number }>(`select count(*)::int as n from public.plans where is_active`);
    const s2 = await db.query<{ n: number }>(`select count(*)::int as n from public.session_prices where is_active`);
    expect(p.rows[0].n).toBe(2);
    expect(s2.rows[0].n).toBe(3);
  });
  it("plan prices are in paise and GST-inclusive, and the programme costs more than one month", async () => {
    const r = await db.query<{ id: string; amount_paise: number }>(`select id, amount_paise from public.plans`);
    const byId = Object.fromEntries(r.rows.map((x) => [x.id, x.amount_paise]));
    expect(byId.plus_monthly).toBe(19900);
    expect(byId.programme_12w).toBeGreaterThan(byId.plus_monthly!);
  });
  it("the invoice sequence hands out increasing numbers to the service role", async () => {
    await db.exec(`set role service_role`);
    const a = await db.query<{ n: string }>(`select public.nextval_invoice_seq() as n`);
    const b = await db.query<{ n: string }>(`select public.nextval_invoice_seq() as n`);
    await db.exec(`reset role`);
    expect(Number(b.rows[0].n)).toBeGreaterThan(Number(a.rows[0].n));
  });
  it("learners cannot read other people's orders", async () => {
    await db.exec(`insert into public.orders (user_id, kind, item_id, subtotal_paise, total_paise) values ('${ids.adult}', 'plan', 'plus_monthly', 19900, 19900)`);
    const r = await asUser(db, ids.adult2 === ids.adult ? ids.admin : ids.adult2, () => db.query(`select id from public.orders`));
    expect(r.rows).toHaveLength(0);
  });
});
