"use client";

import { useState, useTransition } from "react";
import { saveTeamMemberAction, saveWebinarAction, type AdminResult } from "../actions";

const field = "mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2 text-sm";

export function TeamForm() {
  const [r, setR] = useState<AdminResult | undefined>();
  const [pending, start] = useTransition();
  return (
    <form className="grid gap-3 rounded-2xl border border-ink-200 p-4 md:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      start(async () => setR(await saveTeamMemberAction(String(f.get("handle")), String(f.get("title")), String(f.get("skills")), f.get("active") === "on")));
    }}>
      <h3 className="font-semibold md:col-span-2">Add or update a team member</h3>
      <label className="text-sm">Handle (their SpeakEng handle)<input name="handle" required className={field} /></label>
      <label className="text-sm">Title<input name="title" defaultValue="Speaking coach" className={field} /></label>
      <label className="text-sm md:col-span-2">Skills (comma separated)<input name="skills" placeholder="Confidence, Interviews" className={field} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked /> Active</label>
      <div className="md:col-span-2"><button disabled={pending} className="min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white">Save</button> {r && <span role="status" className="text-sm">{r.ok ? "Saved." : r.message}</span>}</div>
    </form>
  );
}

export function WebinarForm() {
  const [r, setR] = useState<AdminResult | undefined>();
  const [pending, start] = useTransition();
  return (
    <form className="grid gap-3 rounded-2xl border border-ink-200 p-4 md:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      start(async () => setR(await saveWebinarAction({ ...Object.fromEntries(f.entries()), isPublished: f.get("isPublished") === "on" })));
    }}>
      <h3 className="font-semibold md:col-span-2">Schedule a webinar (English)</h3>
      <label className="text-sm">Slug<input name="slug" required pattern="[a-z0-9-]+" className={field} /></label>
      <label className="text-sm">Title<input name="title" required className={field} /></label>
      <label className="text-sm">Communication skill<input name="skill" required className={field} /></label>
      <label className="text-sm">Presenter handle<input name="presenterHandle" required className={field} /></label>
      <label className="text-sm">Start (IST)<input name="startsAt" type="datetime-local" required className={field} /></label>
      <label className="text-sm">Duration (minutes)<input name="durationMinutes" type="number" min={15} max={240} defaultValue={60} className={field} /></label>
      <label className="text-sm md:col-span-2">Google Meet link<input name="meetUrl" type="url" className={field} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPublished" /> Published</label>
      <div className="md:col-span-2"><button disabled={pending} className="min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white">Save webinar</button> {r && <span role="status" className="text-sm">{r.ok ? "Saved." : r.message}</span>}</div>
    </form>
  );
}
