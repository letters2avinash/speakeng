import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..", "..");

/** Builds a fresh in-memory database with the shim and every migration applied in order. */
export async function freshDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync(path.join(ROOT, "tests/db/shim.sql"), "utf8"));
  const dir = path.join(ROOT, "supabase/migrations");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(path.join(dir, f), "utf8"));
  }
  // Table privileges as Supabase grants them. RLS is what restricts rows.
  await db.exec(`
    grant select, insert, update, delete on all tables in schema public to anon, authenticated;
    grant usage, select on all sequences in schema public to anon, authenticated;
    grant select, insert, update, delete on all tables in schema public to service_role;
    grant usage, select on all sequences in schema public to service_role;
  `);
  return db;
}

/** Runs a statement as a role with a JWT subject, then returns to the superuser. */
export async function asUser<T>(db: PGlite, uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}

export async function asAnon<T>(db: PGlite, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role anon; select set_config('request.jwt.claim.sub', '', false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role;`);
  }
}

/** Creates an auth user; the on_auth_user_created trigger builds the profile. */
export async function signUp(
  db: PGlite,
  id: string,
  opts: { name: string; band?: string; guardian?: string; vern?: string },
) {
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`,
    [
      id,
      `${id.slice(0, 8)}@example.test`,
      JSON.stringify({
        full_name: opts.name,
        age_band: opts.band ?? "18_plus",
        guardian_email: opts.guardian,
        preferred_vernacular: opts.vern,
      }),
    ],
  );
}

export const ids = {
  adult: "00000000-0000-4000-8000-000000000001",
  adult2: "00000000-0000-4000-8000-000000000002",
  adult3: "00000000-0000-4000-8000-000000000003",
  minor: "00000000-0000-4000-8000-000000000004",
  minor2: "00000000-0000-4000-8000-000000000005",
  admin: "00000000-0000-4000-8000-000000000006",
  team: "00000000-0000-4000-8000-000000000007",
};
