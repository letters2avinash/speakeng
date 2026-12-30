import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatInr, seatPricePaise, type PriceRow } from "@/lib/live/rules";
import { getCurrentProfile } from "@/lib/auth/session";
import { RegisterButton } from "./register-button";
import { JoinButton } from "./join-button";
import { Materials } from "./materials";

export const metadata = { title: "Live sessions" };

const fmt = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) + " IST";

export default async function LivePage() {
  const supabase = await createServerSupabase();
  const me = await getCurrentProfile();
  const nowIso = new Date().toISOString();
  const [{ data: webinars }, { data: regs }, { data: slots }, { data: prices }] = await Promise.all([
    supabase.from("webinars").select("id, slug, title, communication_skill, starts_at, duration_minutes, recording_url, is_published, team_members(profiles(display_name))").eq("is_published", true).order("starts_at"),
    me ? supabase.from("webinar_registrations").select("webinar_id, approved").eq("user_id", me.id) : Promise.resolve({ data: [] as { webinar_id: string; approved: boolean }[] }),
    supabase.from("session_slots").select("id, kind, skill, starts_at, duration_minutes, capacity, status, team_members(profiles(display_name))").eq("status", "open").gte("starts_at", nowIso).order("starts_at").limit(60),
    supabase.from("session_prices").select("id, kind, seat_type, amount_paise, is_active").eq("is_active", true),
  ]);
  const registered = new Set((regs ?? []).map((r) => r.webinar_id));
  const { data: files } = me ? await supabase.from("webinar_files").select("id, webinar_id, name") : { data: [] as { id: string; webinar_id: string; name: string }[] };
  const filesByWebinar = new Map<string, { id: string; name: string }[]>();
  for (const f of files ?? []) filesByWebinar.set(f.webinar_id, [...(filesByWebinar.get(f.webinar_id) ?? []), { id: f.id, name: f.name }]);
  // A recording is looked up on click. Any webinar that has started may have one.
  const recordedIds = new Set<string>(((webinars ?? []).filter((w) => new Date(w.starts_at).getTime() <= Date.now()).map((w) => w.id)));
  const approved = new Set((regs ?? []).filter((r) => r.approved).map((r) => r.webinar_id));
  const priceRows = (prices ?? []) as PriceRow[];
  const upcoming = (webinars ?? []).filter((w) => new Date(w.starts_at).getTime() > Date.now());
  const past = (webinars ?? []).filter((w) => new Date(w.starts_at).getTime() <= Date.now() && w.recording_url);

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold">Live sessions</h1>
      <p className="mt-2 max-w-2xl text-ink-700">Webinars are free and in English. Each one focuses on a different communication skill and is led by a different member of our team.</p>

      <h2 className="mt-10 text-xl font-semibold">Webinars</h2>
      <ul className="mt-4 grid gap-4 md:grid-cols-2">
        {upcoming.map((w) => {
          const presenter = (w.team_members as unknown as { profiles: { display_name: string } } | null)?.profiles?.display_name ?? "SpeakEng team";
          return (
            <li key={w.id} className="rounded-2xl border border-ink-200 p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{w.communication_skill}</p>
              <h3 className="mt-1 font-semibold">{w.title}</h3>
              <p className="mt-1 text-sm text-ink-700">{fmt(w.starts_at)} · {w.duration_minutes} min · with {presenter}</p>
              <div className="mt-4">
                <RegisterButton webinarId={w.id} registered={registered.has(w.id)} signedIn={!!me} />
                {registered.has(w.id) && !approved.has(w.id) && <p className="mt-2 text-sm text-ink-700">Your place is waiting for approval.</p>}
                {approved.has(w.id) && <div className="mt-3"><JoinButton webinarId={w.id} /></div>}
                {approved.has(w.id) && <Materials webinarId={w.id} files={(filesByWebinar.get(w.id) ?? [])} hasRecording={recordedIds.has(w.id)} />}
              </div>
            </li>
          );
        })}
        {upcoming.length === 0 && <li className="text-ink-700">No webinars scheduled yet. Check back soon.</li>}
      </ul>

      {past.length > 0 && (
        <>
          <h2 className="mt-10 text-xl font-semibold">Recordings</h2>
          <ul className="mt-4 space-y-2">
            {past.map((w) => (
              <li key={w.id}><a href={w.recording_url!} className="underline" target="_blank" rel="noopener noreferrer">{w.title}</a></li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-12 text-xl font-semibold">Group and personalised sessions</h2>
      <p className="mt-2 max-w-2xl text-sm text-ink-700">Group sessions take up to 12 learners. Personalised sessions take up to 3 learners, or you can book one solo at a higher fee.</p>
      <ul className="mt-4 grid gap-4 md:grid-cols-2">
        {(slots ?? []).map((s) => {
          const seats = s.kind === "group" ? "group" : "personal_shared";
          const price = seatPricePaise(priceRows, s.kind as "group" | "personal", seats);
          const solo = s.kind === "personal" ? seatPricePaise(priceRows, "personal", "personal_solo") : null;
          const coach = (s.team_members as unknown as { profiles: { display_name: string } } | null)?.profiles?.display_name ?? "SpeakEng team";
          return (
            <li key={s.id} className="rounded-2xl border border-ink-200 p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{s.kind === "group" ? "Group" : "Personalised"} · {s.skill}</p>
              <p className="mt-1 text-sm text-ink-700">{fmt(s.starts_at)} · {s.duration_minutes} min · with {coach}</p>
              <p className="mt-2 text-sm">
                {price ? `${formatInr(price.amount_paise)} per learner` : "Price not set"}
                {solo && ` · solo ${formatInr(solo.amount_paise)}`}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                {me ? (
                  <Link href={`/checkout?slot=${s.id}&seat=${seats}`} data-web-only className="inline-flex min-h-9 items-center rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white">Book a seat</Link>
                ) : (
                  <Link href="/auth/sign-in?next=/live" className="inline-flex min-h-9 items-center rounded-lg border border-ink-950 px-4 text-sm font-semibold">Sign in to book</Link>
                )}
                {solo && me && (
                  <Link href={`/checkout?slot=${s.id}&seat=personal_solo`} data-web-only className="inline-flex min-h-9 items-center rounded-lg border border-ink-950 px-4 text-sm font-semibold">Book solo</Link>
                )}
              </div>
            </li>
          );
        })}
        {(slots ?? []).length === 0 && <li className="text-ink-700">No sessions are open right now.</li>}
      </ul>
    </section>
  );
}
