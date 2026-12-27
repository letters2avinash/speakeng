import { requireArea } from "@/lib/admin/guard";
import { createServiceSupabase } from "@/lib/supabase/server";
import { WebinarForm, TeamForm } from "./forms";

export const metadata = { title: "Live and team" };

export default async function LiveAdmin() {
  await requireArea("live");
  const admin = createServiceSupabase();
  const [{ data: webinars }, { data: team }] = await Promise.all([
    admin.from("webinars").select("id, slug, title, communication_skill, starts_at, is_published, recording_url").order("starts_at", { ascending: false }).limit(50),
    admin.from("team_members").select("profile_id, title, skills, active, profiles(display_name, handle)").order("created_at"),
  ]);
  return (
    <section className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold">Live and team</h1>
        <p className="mt-1 text-sm text-ink-700">Each webinar has one presenter. Presenters must be in the team list first.</p>
      </div>
      <div>
        <h2 className="text-lg font-semibold">Team</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {(team ?? []).map((t) => {
            const p = t.profiles as unknown as { display_name: string; handle: string | null } | null;
            return <li key={t.profile_id} className="rounded-lg bg-ink-50 px-3 py-2">{p?.display_name} (@{p?.handle}) · {t.title} · {t.active ? "active" : "inactive"} · {(t.skills as string[]).join(", ")}</li>;
          })}
        </ul>
        <div className="mt-4"><TeamForm /></div>
      </div>
      <div>
        <h2 className="text-lg font-semibold">Webinars</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {(webinars ?? []).map((w) => <li key={w.id} className="rounded-lg bg-ink-50 px-3 py-2">{w.title} · {w.communication_skill} · {new Date(w.starts_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST · {w.is_published ? "published" : "draft"}{w.recording_url ? " · recording" : ""}</li>)}
        </ul>
        <div className="mt-4"><WebinarForm /></div>
      </div>
    </section>
  );
}
