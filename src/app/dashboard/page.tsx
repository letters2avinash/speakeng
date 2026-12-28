import Link from "next/link";
import { requireProfile } from "@/lib/auth/session";
import { createServerSupabase } from "@/lib/supabase/server";
import { istDay, evaluateGuarantee, type ScoredPoint } from "@/lib/progress/guarantee";
import { courseProgress } from "@/lib/lms/progress";
import { Sparkline } from "@/components/dashboard/sparkline";
import { GuaranteeButton } from "./guarantee-button";
import { levelFor, xpForScores, XP_PER_LEVEL } from "@/lib/gamify/xp";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const me = await requireProfile("/dashboard");
  const supabase = await createServerSupabase();
  const since = new Date(Date.now() - 60 * 86400000).toISOString();

  const [{ data: attempts }, { data: practice }, { data: courses }, { data: lessons }, { data: progress }, { data: bookings }, { data: regs }] = await Promise.all([
    supabase.from("speaking_attempts").select("created_at, speaking_scores(overall, is_mock)").eq("user_id", me.id).eq("status", "scored").gte("created_at", since).order("created_at"),
    supabase.from("daily_practice").select("practice_date").eq("user_id", me.id).gte("practice_date", istDay(since)),
    supabase.from("courses").select("id, title, slug").eq("is_published", true).order("sort_order"),
    supabase.from("lessons").select("id, modules!inner(course_id, is_published)").eq("is_published", true),
    supabase.from("lesson_progress").select("lesson_id").eq("user_id", me.id),
    supabase.from("bookings").select("id, seat_type, session_slots(starts_at, duration_minutes, skill, meet_url, status)").eq("user_id", me.id).eq("status", "booked"),
    supabase.from("webinar_registrations").select("webinar_id, webinars(title, communication_skill, starts_at, duration_minutes, meet_url, is_published)").eq("user_id", me.id),
  ]);

  const scoredRows = (attempts ?? []).flatMap((a) => {
    // One score per answer: PostgREST returns an object, but accept a list too.
    const raw = a.speaking_scores as unknown as { overall: number; is_mock: boolean } | Array<{ overall: number; is_mock: boolean }> | null;
    const s = Array.isArray(raw) ? raw : raw ? [raw] : [];
    return s.map((x) => ({ day: istDay(a.created_at as string), overall: x.overall, mock: x.is_mock }));
  });
  const real = scoredRows.filter((r) => !r.mock);
  const bestScore = real.length ? Math.max(...real.map((r) => r.overall)) : null;
  const trend = scoredRows.map((r) => r.overall);

  const completed = new Set((progress ?? []).map((p) => String(p.lesson_id)));
  const lessonsByCourse = new Map<string, string[]>();
  for (const l of (lessons ?? []) as unknown as Array<{ id: string; modules: { course_id: string } }>) {
    const list = lessonsByCourse.get(l.modules.course_id) ?? [];
    list.push(l.id);
    lessonsByCourse.set(l.modules.course_id, list);
  }

  const now = Date.now();
  const upcomingSessions = (bookings ?? [])
    .map((b) => ({ id: b.id as string, seat: b.seat_type as string, slot: b.session_slots as unknown as { starts_at: string; duration_minutes: number; skill: string; meet_url: string | null; status: string } | null }))
    .filter((b) => b.slot && b.slot.status !== "cancelled" && new Date(b.slot.starts_at).getTime() > now)
    .sort((a, b) => new Date(a.slot!.starts_at).getTime() - new Date(b.slot!.starts_at).getTime());
  const upcomingWebinars = (regs ?? [])
    .map((r) => r.webinars as unknown as { title: string; communication_skill: string; starts_at: string; duration_minutes: number; meet_url: string | null; is_published: boolean } | null)
    .filter((w) => w && w.is_published && new Date(w.starts_at).getTime() > now);

  const check = evaluateGuarantee({
    today: istDay(new Date()),
    practiceDays: (practice ?? []).map((p) => String(p.practice_date)),
    scored: real.map((r) => ({ day: r.day, overall: r.overall }) as ScoredPoint),
  });

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold">Hi {me.display_name.split(" ")[0]}</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Day streak" value={String(me.streak_days)} />
        <Stat label="Best Speaking Score" value={bestScore === null ? "–" : String(bestScore)} />
        <Stat label="Answers scored (60 days)" value={String(real.length)} />
      </div>
      {(() => {
        const xp = xpForScores((attempts ?? []).map((a) => (a.speaking_scores as unknown as { overall: number } | null)?.overall ?? 0));
        const lv = levelFor(xp);
        return (
          <div className="mt-4 rounded-2xl bg-brand-50 p-5">
            <div className="flex items-center justify-between text-sm font-bold text-brand-700">
              <span>Level {lv.level}</span>
              <span>{lv.into} / {XP_PER_LEVEL} XP</span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuemin={0} aria-valuemax={XP_PER_LEVEL} aria-valuenow={lv.into}>
              <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${Math.round(lv.progress * 100)}%` }} />
            </div>
            <p className="mt-2 text-xs text-brand-700">You have {xp} XP in total. Each scored answer earns a tenth of its score.</p>
          </div>
        );
      })()}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-ink-200 p-5">
          <h2 className="font-semibold">Scores over time</h2>
          <div className="mt-4 text-ink-700"><Sparkline points={trend} label="Speaking Score" /></div>
          <Link href="/speak" className="mt-4 inline-block font-semibold underline">Practise speaking</Link>
        </article>

        <article className="rounded-2xl border border-ink-200 p-5">
          <h2 className="font-semibold">Course progress</h2>
          <ul className="mt-4 space-y-4">
            {(courses ?? []).map((c) => {
              const ids = lessonsByCourse.get(c.id) ?? [];
              const p = courseProgress(ids, completed);
              return (
                <li key={c.id}>
                  <Link href={`/learn/${c.slug}`} className="flex justify-between text-sm font-medium hover:underline">
                    <span>{c.title}</span><span className="tabular-nums">{p.pct}%</span>
                  </Link>
                  <div className="mt-1 h-2 rounded-full bg-ink-100"><div className="h-2 rounded-full bg-brand-600" style={{ width: `${p.pct}%` }} /></div>
                </li>
              );
            })}
          </ul>
        </article>

        <article className="rounded-2xl border border-ink-200 p-5">
          <h2 className="font-semibold">Upcoming sessions</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {upcomingSessions.map((s) => (
              <li key={s.id} className="rounded-lg bg-ink-50 p-3">
                <p className="font-medium">{s.slot!.skill} · {s.seat === "group" ? "Group" : s.seat === "personal_solo" ? "Personalised (solo)" : "Personalised"}</p>
                <p className="text-ink-700">{new Date(s.slot!.starts_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST</p>
                {s.slot!.meet_url && <a href={s.slot!.meet_url} className="text-brand-600 underline" target="_blank" rel="noopener noreferrer">Join link</a>}
              </li>
            ))}
            {upcomingWebinars.map((w, i) => (
              <li key={`w${i}`} className="rounded-lg bg-ink-50 p-3">
                <p className="font-medium">Webinar: {w!.title}</p>
                <p className="text-ink-700">{new Date(w!.starts_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST</p>
                {w!.meet_url && <a href={w!.meet_url} className="text-brand-600 underline" target="_blank" rel="noopener noreferrer">Join link</a>}
              </li>
            ))}
            {upcomingSessions.length === 0 && upcomingWebinars.length === 0 && <p className="text-ink-700">Nothing booked yet. <Link href="/live" className="underline">See live sessions</Link>.</p>}
          </ul>
        </article>

        <article className="rounded-2xl border border-ink-200 p-5">
          <h2 className="font-semibold">Progress guarantee</h2>
          <p className="mt-2 text-sm text-ink-700">Practise 5 days a week for 4 weeks. If your Speaking Score does not rise, you get a free month. Our team reviews each claim.</p>
          <ul className="mt-3 text-sm">
            {check.weeklyPracticeDays.map((n, i) => <li key={i}>Week {i + 1}: {n} of 5 days</li>)}
          </ul>
          <div className="mt-4"><GuaranteeButton eligible={check.eligible} reason={check.reasons[0] ?? null} /></div>
        </article>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-ink-50 p-5">
      <p className="text-sm text-ink-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
