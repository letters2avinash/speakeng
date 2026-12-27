"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { CAPACITY, validateSlot } from "@/lib/live/rules";

const schema = z.object({
  kind: z.enum(["group", "personal"]),
  skill: z.string().trim().max(80),
  startsAt: z.string().min(1),
  durationMinutes: z.coerce.number().int(),
  meetUrl: z.string().trim().url().max(300).optional().or(z.literal("")),
});

export type SlotResult = { ok: true; message: string } | { ok: false; message: string };

/** Team members publish their own slots. RLS limits inserts to their own rows. */
export async function createSlotAction(_prev: SlotResult | undefined, formData: FormData): Promise<SlotResult> {
  const me = await getCurrentProfile();
  if (!me || !["team", "admin"].includes(me.role)) return { ok: false, message: "Only team members can publish slots." };
  const parsed = schema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the details." };
  // datetime-local comes as Asia/Kolkata wall time with no offset. Convert it to an instant.
  const startsAt = new Date(`${parsed.data.startsAt}:00+05:30`);
  const errors = validateSlot({ kind: parsed.data.kind, startsAt, durationMinutes: parsed.data.durationMinutes, skill: parsed.data.skill });
  if (errors.length) return { ok: false, message: errors[0]! };
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("session_slots").insert({
    team_member_id: me.id,
    kind: parsed.data.kind,
    skill: parsed.data.skill,
    starts_at: startsAt.toISOString(),
    duration_minutes: parsed.data.durationMinutes,
    capacity: CAPACITY[parsed.data.kind],
    meet_url: parsed.data.meetUrl || null,
  });
  if (error) return { ok: false, message: "We could not publish the slot. Check the details." };
  revalidatePath("/team/calendar");
  revalidatePath("/live");
  return { ok: true, message: "Slot published." };
}

export async function cancelSlotAction(slotId: string): Promise<SlotResult> {
  const me = await getCurrentProfile();
  if (!me) return { ok: false, message: "Sign in first." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("session_slots").update({ status: "cancelled" }).eq("id", slotId);
  if (error) return { ok: false, message: "Only the presenter can cancel this slot." };
  revalidatePath("/team/calendar");
  revalidatePath("/live");
  return { ok: true, message: "Slot cancelled. Booked learners will be contacted by the team." };
}
