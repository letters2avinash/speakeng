"use server";

import { revalidatePath } from "next/cache";
import { requireProfile, requireRole } from "@/lib/auth/session";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BYTES = 50 * 1024 * 1024;
const ALLOWED: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  html: "text/html",
  htm: "text/html",
};
export type FileResult = { ok: true; message?: string; url?: string; path?: string; token?: string } | { ok: false; message: string };

function safeName(name: string) {
  return name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 120) || "file";
}

/** Staff step 1: check the file and get a one-time upload address. The file goes straight to storage. */
export async function startWebinarUploadAction(webinarId: string, name: string, bytes: number): Promise<FileResult> {
  await requireRole(["admin", "team"], "/live/admin");
  if (!UUID.test(webinarId)) return { ok: false, message: "Bad request." };
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const mime = ALLOWED[ext];
  if (!mime) return { ok: false, message: "Allowed types: PDF, Word, PowerPoint, HTML." };
  if (!(bytes > 0 && bytes <= MAX_BYTES)) return { ok: false, message: "Files must be 50 MB or smaller." };
  const path = `${webinarId}/${crypto.randomUUID()}-${safeName(name)}`;
  const admin = createServiceSupabase();
  const { data, error } = await admin.storage.from("webinar-files").createSignedUploadUrl(path);
  if (error || !data) return { ok: false, message: "Could not prepare the upload." };
  return { ok: true, path, token: data.token, url: data.signedUrl, message: mime };
}

/** Staff step 2: after the upload, save the file's record so learners can see it. */
export async function finishWebinarUploadAction(webinarId: string, path: string, name: string, bytes: number): Promise<FileResult> {
  await requireRole(["admin", "team"], "/live/admin");
  if (!UUID.test(webinarId) || !path.startsWith(`${webinarId}/`)) return { ok: false, message: "Bad request." };
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const admin = createServiceSupabase();
  const { error } = await admin.from("webinar_files").insert({ webinar_id: webinarId, path, name, mime_type: ALLOWED[ext] ?? "application/octet-stream", bytes });
  if (error) return { ok: false, message: "Saved the file, but could not record it. Try again." };
  revalidatePath("/live");
  revalidatePath("/live/admin");
  return { ok: true, message: "File added." };
}

export async function deleteWebinarFileAction(fileId: string): Promise<FileResult> {
  await requireRole(["admin", "team"], "/live/admin");
  if (!UUID.test(fileId)) return { ok: false, message: "Bad request." };
  const admin = createServiceSupabase();
  const { data: f } = await admin.from("webinar_files").select("path").eq("id", fileId).maybeSingle();
  if (f) await admin.storage.from("webinar-files").remove([f.path]);
  await admin.from("webinar_files").delete().eq("id", fileId);
  revalidatePath("/live");
  revalidatePath("/live/admin");
  return { ok: true };
}

/** A learner opens a file. The file row is read through RLS, so only approved learners get a link. */
export async function webinarFileLinkAction(fileId: string): Promise<FileResult> {
  await requireProfile("/live");
  if (!UUID.test(fileId)) return { ok: false, message: "Not found." };
  const supabase = await createServerSupabase();
  const { data: f } = await supabase.from("webinar_files").select("path").eq("id", fileId).maybeSingle();
  if (!f) return { ok: false, message: "You need an approved place to open this file." };
  const admin = createServiceSupabase();
  const { data, error } = await admin.storage.from("webinar-files").createSignedUrl(f.path, 600);
  if (error || !data) return { ok: false, message: "Could not open the file." };
  return { ok: true, url: data.signedUrl };
}

/** Approved learners get the play links for a webinar's recordings. */
export async function webinarRecordingsAction(webinarId: string): Promise<{ ok: true; items: { name: string; url: string }[] } | { ok: false; message: string }> {
  await requireProfile("/live");
  if (!UUID.test(webinarId)) return { ok: false, message: "Not found." };
  const supabase = await createServerSupabase();
  const { data: reg } = await supabase.from("webinar_registrations").select("approved").eq("webinar_id", webinarId).maybeSingle();
  if (!reg?.approved) return { ok: false, message: "Recordings are for approved learners." };
  const admin = createServiceSupabase();
  const { data: z } = await admin.from("webinar_zoom").select("recordings").eq("webinar_id", webinarId).maybeSingle();
  const items = ((z?.recordings as Array<{ file_type?: string; play_url?: string; recording_type?: string }>) ?? [])
    .filter((r) => r.play_url && r.file_type !== "TIMELINE" && r.file_type !== "CHAT")
    .map((r) => ({ name: (r.recording_type ?? "Recording").replace(/_/g, " ").toLowerCase(), url: r.play_url as string }));
  return { ok: true, items };
}
