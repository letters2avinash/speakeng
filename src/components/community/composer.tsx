"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { createPostAction } from "@/app/community/actions";

const MAX_IMAGE = 3 * 1024 * 1024;
const MAX_AUDIO = 2 * 1024 * 1024;

/** Text, a photo or a short voice clip. Media is uploaded to the learner's own folder first. */
export function Composer({ userId, isMinor }: { userId: string; isMinor: boolean }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const kind: "image" | "audio" | null = file ? (file.type.startsWith("image/") ? "image" : "audio") : null;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          let mediaPath: string | undefined;
          if (file) {
            const limit = kind === "image" ? MAX_IMAGE : MAX_AUDIO;
            if (file.size > limit) return setError(kind === "image" ? "Photos must be under 3 MB." : "Voice clips must be under 2 MB.");
            const ext = file.name.split(".").pop()?.toLowerCase() || (kind === "image" ? "jpg" : "webm");
            mediaPath = `${userId}/${crypto.randomUUID()}.${ext}`;
            const supabase = createBrowserSupabase();
            const { error: upErr } = await supabase.storage.from("social-media").upload(mediaPath, file, { contentType: file.type, upsert: false });
            if (upErr) return setError("Upload failed. Check your connection and try again.");
          }
          const r = await createPostAction({ body, mediaPath, mediaKind: kind ?? undefined, visibility: isMinor ? "friends" : "public" });
          if (!r.ok) return setError(r.message);
          router.push("/community");
          router.refresh();
        });
      }}
    >
      <label className="block">
        <span className="sr-only">Your post</span>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={5} placeholder="What did you practise today?" className="block w-full rounded-xl border border-ink-200 p-3" />
        <span className="mt-1 block text-right text-xs text-ink-500">{body.length}/1000</span>
      </label>
      <label className="block text-sm">
        <span className="font-medium">Photo or voice clip (optional)</span>
        <input type="file" accept="image/jpeg,image/png,image/webp,audio/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-sm" />
      </label>
      {error && <p role="alert" className="rounded-lg bg-danger-100 p-3 text-sm text-danger-600">{error}</p>}
      <button disabled={pending || (!body.trim() && !file)} className="min-h-10 rounded-xl bg-ink-950 px-6 font-semibold text-white disabled:opacity-50">
        {pending ? "Posting…" : "Post"}
      </button>
    </form>
  );
}
