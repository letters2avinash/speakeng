"use client";

import { useActionState, useState, useTransition } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { saveCourseAction, saveLessonAction, saveQuestionAction, type AdminResult } from "../actions";

const field = "mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2 text-sm";

function Status({ r }: { r: AdminResult | undefined }) {
  if (!r) return null;
  return <p role={r.ok ? "status" : "alert"} className={`text-sm ${r.ok ? "text-success-600" : "text-danger-600"}`}>{r.ok ? r.message ?? "Saved." : r.message}</p>;
}

export function CourseForm() {
  const [r, setR] = useState<AdminResult | undefined>();
  const [pending, start] = useTransition();
  return (
    <form
      className="grid gap-3 rounded-2xl border border-ink-200 p-4 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => setR(await saveCourseAction(Object.fromEntries(f.entries()))));
      }}
    >
      <h3 className="font-semibold md:col-span-2">Add or update a course</h3>
      <label className="text-sm">Slug<input name="slug" required pattern="[a-z0-9-]+" className={field} /></label>
      <label className="text-sm">Title<input name="title" required className={field} /></label>
      <label className="text-sm md:col-span-2">Description<textarea name="description" rows={2} className={field} /></label>
      <label className="text-sm">Category<select name="category" className={field}><option value="grammar">Grammar</option><option value="vocabulary">Vocabulary</option><option value="sentence_structure">Sentence structure</option></select></label>
      <label className="text-sm">Level<select name="level" className={field}><option>beginner</option><option>intermediate</option><option>advanced</option></select></label>
      <label className="text-sm">Access<select name="accessTier" className={field}><option value="free">Free</option><option value="plus">Plus</option><option value="programme">Programme</option></select></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPublished" /> Published</label>
      <div className="md:col-span-2"><button disabled={pending} className="min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white">Save course</button> <Status r={r} /></div>
    </form>
  );
}

export function LessonForm({ moduleOptions, existing }: { moduleOptions: { id: string; label: string }[]; existing: null | { id: string; module_id: string; slug: string; title: string; youtube_video_id: string | null; body_md: string; duration_seconds: number; notes_path: string | null; is_published: boolean } }) {
  const [r, setR] = useState<AdminResult | undefined>();
  const [pending, start] = useTransition();
  const [notesMsg, setNotesMsg] = useState<string | null>(null);
  const [notesPath, setNotesPath] = useState(existing?.notes_path ?? "");
  return (
    <form
      key={existing?.id ?? "new"}
      className="grid gap-3 rounded-2xl border border-ink-200 p-4 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const data = Object.fromEntries(f.entries());
        start(async () => setR(await saveLessonAction({ ...data, lessonId: existing?.id, notesPath, isPublished: f.get("isPublished") === "on" })));
      }}
    >
      <h3 className="font-semibold md:col-span-2">{existing ? `Edit lesson: ${existing.title}` : "Add a lesson"}</h3>
      <label className="text-sm md:col-span-2">Module<select name="moduleId" defaultValue={existing?.module_id ?? moduleOptions[0]?.id} className={field}>{moduleOptions.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
      <label className="text-sm">Slug<input name="slug" required defaultValue={existing?.slug ?? ""} pattern="[a-z0-9-]+" className={field} /></label>
      <label className="text-sm">Title<input name="title" required defaultValue={existing?.title ?? ""} className={field} /></label>
      <label className="text-sm">Unlisted YouTube video ID (11 characters)<input name="youtubeVideoId" defaultValue={existing?.youtube_video_id ?? ""} className={field} /></label>
      <label className="text-sm">Duration (seconds)<input name="durationSeconds" type="number" min={0} defaultValue={existing?.duration_seconds ?? 0} className={field} /></label>
      <label className="text-sm md:col-span-2">Lesson text (plain paragraphs)<textarea name="bodyMd" rows={6} defaultValue={existing?.body_md ?? ""} className={field} /></label>
      <div className="text-sm md:col-span-2">
        <span className="font-medium">Notes PDF</span>
        <input type="file" accept="application/pdf" className="mt-1 block text-sm" onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file || !existing) return setNotesMsg(existing ? null : "Save the lesson first, then upload notes.");
          const path = `${existing.id}/notes-${Date.now()}.pdf`;
          const supabase = createBrowserSupabase();
          const { error } = await supabase.storage.from("lesson-notes").upload(path, file, { contentType: "application/pdf", upsert: false });
          if (error) return setNotesMsg("Upload failed.");
          setNotesPath(path);
          setNotesMsg("Notes uploaded. Save the lesson to attach them.");
        }} />
        {notesMsg && <span className="text-xs">{notesMsg}</span>}
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPublished" defaultChecked={existing?.is_published ?? false} /> Published</label>
      <div className="md:col-span-2"><button disabled={pending} className="min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white">Save lesson</button> <Status r={r} /></div>
    </form>
  );
}

export function QuestionForm({ tasks }: { tasks: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<AdminResult | undefined, FormData>(async (_p, f) => saveQuestionAction(Object.fromEntries(f.entries())), undefined);
  return (
    <form action={action} className="grid gap-3 rounded-2xl border border-ink-200 p-4 md:grid-cols-2">
      <h3 className="font-semibold md:col-span-2">Add a speaking question</h3>
      <label className="text-sm">Task<select name="taskTypeId" className={field}>{tasks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <label className="text-sm">Keywords (comma separated)<input name="keywords" className={field} /></label>
      <label className="text-sm md:col-span-2">Prompt<textarea name="prompt" required rows={2} className={field} /></label>
      <label className="text-sm md:col-span-2">Context shown with the prompt (optional)<textarea name="context" rows={2} className={field} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked /> Active</label>
      <div className="md:col-span-2"><button disabled={pending} className="min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white">Save question</button> <Status r={state} /></div>
    </form>
  );
}
