import { requireRole } from "@/lib/auth/session";
import { createServiceSupabase } from "@/lib/supabase/server";
import { ModerationRow } from "./row";

export const metadata = { title: "Moderation" };

export default async function ModerationPage() {
  await requireRole(["admin", "moderator"], "/");
  const admin = createServiceSupabase();
  const { data: reports } = await admin
    .from("reports")
    .select("id, target_type, target_id, reason, details, reporter_id, created_at")
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(100);

  const rows = [];
  for (const r of reports ?? []) {
    let preview = "";
    if (r.target_type === "post") preview = (await admin.from("posts").select("body").eq("id", r.target_id).maybeSingle()).data?.body ?? "";
    if (r.target_type === "comment") preview = (await admin.from("comments").select("body").eq("id", r.target_id).maybeSingle()).data?.body ?? "";
    if (r.target_type === "message") preview = (await admin.from("messages").select("body").eq("id", r.target_id).maybeSingle()).data?.body ?? "";
    if (r.target_type === "profile") preview = (await admin.from("profiles").select("display_name").eq("id", r.target_id).maybeSingle()).data?.display_name ?? "";
    rows.push({ ...r, preview: String(preview).slice(0, 300) });
  }

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-bold">Moderation queue</h1>
      <p className="mt-2 text-sm text-ink-700">{rows.length} open report{rows.length === 1 ? "" : "s"}. Oldest first. Automatic filter reports have no reporter.</p>
      <ul className="mt-6 space-y-4">
        {rows.map((r) => <ModerationRow key={r.id} row={r} />)}
        {rows.length === 0 && <li className="text-ink-700">Nothing to review.</li>}
      </ul>
    </section>
  );
}
