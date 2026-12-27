import { requireRole } from "@/lib/auth/session";
import { createServerSupabase } from "@/lib/supabase/server";
import { SlotForm } from "./slot-form";
import { CancelSlot } from "./cancel-slot";

export const metadata = { title: "Team calendar" };

export default async function TeamCalendarPage() {
  const me = await requireRole(["team", "admin"], "/");
  const supabase = await createServerSupabase();
  const { data: slots } = await supabase
    .from("session_slots")
    .select("id, kind, skill, starts_at, duration_minutes, capacity, status, bookings(id, status)")
    .eq("team_member_id", me.id)
    .gte("starts_at", new Date(Date.now() - 86400000).toISOString())
    .order("starts_at")
    .limit(100);

  return (
    <section className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-bold">Your calendar</h1>
      <p className="mt-2 text-ink-700">Publish group (up to 12 learners) or personalised (up to 3) slots. Times are India Standard Time.</p>
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <SlotForm />
        <div>
          <h2 className="font-semibold">Upcoming and recent</h2>
          <ul className="mt-3 space-y-2">
            {(slots ?? []).map((s) => {
              const booked = ((s.bookings as unknown as Array<{ status: string }>) ?? []).filter((b) => b.status === "booked").length;
              return (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-200 p-3 text-sm">
                  <span>
                    <span className="font-medium">{s.skill}</span> · {s.kind} · {new Date(s.starts_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}
                    <span className="block text-ink-500">{booked} of {s.capacity} booked · {s.status}</span>
                  </span>
                  {s.status === "open" && <CancelSlot slotId={s.id} />}
                </li>
              );
            })}
            {(slots ?? []).length === 0 && <li className="text-ink-700">No slots yet.</li>}
          </ul>
        </div>
      </div>
    </section>
  );
}
