import { requireRole } from "@/lib/auth/session";
import { createServiceSupabase } from "@/lib/supabase/server";
import { CreateWebinarForm } from "./create-form";
import { ApproveButtons } from "./approve-buttons";
import { WebinarUpload } from "./upload";

export const metadata = { title: "Live sessions admin" };

const fmt = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) + " IST";

export default async function LiveAdminPage() {
  await requireRole(["admin", "team"], "/live/admin");
  const admin = createServiceSupabase();
  const { data: webinars } = await admin
    .from("webinars")
    .select("id, title, starts_at, capacity, webinar_registrations(user_id, approved, profiles(display_name)), webinar_files(id, name)")
    .order("starts_at", { ascending: false })
    .limit(30);

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold">Live sessions admin</h1>
      <p className="mt-2 text-ink-700">Create a webinar. Its Zoom meeting is made automatically. Approve learners before they can join.</p>
      <CreateWebinarForm />

      <h2 className="mt-10 text-xl font-semibold">Registrations</h2>
      {(webinars ?? []).map((w) => {
        const regs = (w.webinar_registrations as unknown as Array<{ user_id: string; approved: boolean; profiles: { display_name: string } | null }>) ?? [];
        const approved = regs.filter((r) => r.approved).length;
        return (
          <div key={w.id} className="mt-5 rounded-2xl border border-ink-200 p-5">
            <p className="font-semibold">{w.title}</p>
            <p className="text-sm text-ink-700">{fmt(w.starts_at)} · {approved} of {w.capacity} places approved</p>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink-500">Files for approved learners</p>
            <ul className="mt-1 text-sm">{((w.webinar_files as unknown as Array<{ id: string; name: string }>) ?? []).map((f) => <li key={f.id}>{f.name}</li>)}</ul>
            <WebinarUpload webinarId={w.id} />
            <ul className="mt-3 divide-y divide-ink-100">
              {regs.length === 0 && <li className="py-2 text-sm text-ink-600">No registrations yet.</li>}
              {regs.map((r) => (
                <li key={r.user_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>{r.profiles?.display_name ?? "Learner"} <span className="text-ink-500">· {r.approved ? "approved" : "waiting"}</span></span>
                  {!r.approved && <ApproveButtons webinarId={w.id} userId={r.user_id} />}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
