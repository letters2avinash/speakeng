import "server-only";

/**
 * Zoom Server-to-Server OAuth. The app uses its own account, so no learner signs in to Zoom from here.
 * Secrets come from environment variables only and are never logged or returned.
 */
type Token = { access_token: string; expires_at: number };
let cached: Token | null = null;

export function zoomConfigured(): boolean {
  return !!(process.env.ZOOM_ACCOUNT_ID && process.env.ZOOM_CLIENT_ID && process.env.ZOOM_CLIENT_SECRET);
}

async function accessToken(): Promise<string> {
  if (cached && cached.expires_at > Date.now() + 60_000) return cached.access_token;
  const id = process.env.ZOOM_CLIENT_ID ?? "";
  const secret = process.env.ZOOM_CLIENT_SECRET ?? "";
  const account = process.env.ZOOM_ACCOUNT_ID ?? "";
  if (!id || !secret || !account) throw new Error("ZOOM_NOT_CONNECTED");
  const res = await fetch(`https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(account)}`, {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64") },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`ZOOM_AUTH_${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cached = { access_token: j.access_token, expires_at: Date.now() + j.expires_in * 1000 };
  return j.access_token;
}

async function zoomFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken();
  const res = await fetch(`https://api.zoom.us/v2${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`ZOOM_API_${res.status}`);
  return (await res.json()) as T;
}

export type CreatedMeeting = { meetingId: string; joinUrl: string; startUrl: string };

/** Creates a scheduled meeting on the SpeakEng account. Learners must sign in to Zoom with a matching account. */
export async function createMeeting(input: { title: string; startsAt: Date; durationMin: number }): Promise<CreatedMeeting> {
  const body = {
    topic: input.title,
    type: 2,
    start_time: input.startsAt.toISOString(),
    duration: input.durationMin,
    timezone: "Asia/Kolkata",
    settings: {
      join_before_host: false,
      waiting_room: true,
      meeting_authentication: true,
      auto_recording: "cloud",
      host_video: true,
      participant_video: false,
    },
  };
  const j = await zoomFetch<{ id: number; join_url: string; start_url: string }>("/users/me/meetings", { method: "POST", body: JSON.stringify(body) });
  return { meetingId: String(j.id), joinUrl: j.join_url, startUrl: j.start_url };
}

export type ZoomRecordingFile = { id: string; file_type: string; play_url?: string; download_url?: string; file_size: number; recording_type: string };

/** Lists a meeting's recordings. Returns null when Zoom has none yet. */
export async function meetingRecordings(meetingId: string): Promise<{ shareUrl: string | null; files: ZoomRecordingFile[] } | null> {
  try {
    const j = await zoomFetch<{ share_url?: string; recording_files?: ZoomRecordingFile[] }>(`/meetings/${encodeURIComponent(meetingId)}/recordings`);
    return { shareUrl: j.share_url ?? null, files: j.recording_files ?? [] };
  } catch (e) {
    if (e instanceof Error && e.message === "ZOOM_API_404") return null;
    throw e;
  }
}
