"use client";

import { useState } from "react";
import { startWebinarUploadAction, finishWebinarUploadAction } from "../files-actions";

export function WebinarUpload({ webinarId }: { webinarId: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function onPick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMsg("Uploading...");
    const start = await startWebinarUploadAction(webinarId, file.name, file.size);
    if (!start.ok || !start.url || !start.path) {
      setBusy(false);
      return setMsg(start.ok ? "Could not start the upload." : start.message);
    }
    const put = await fetch(start.url, { method: "PUT", headers: { "content-type": start.message ?? "application/octet-stream" }, body: file });
    if (!put.ok) {
      setBusy(false);
      return setMsg("The upload did not finish. Try again.");
    }
    const done = await finishWebinarUploadAction(webinarId, start.path, file.name, file.size);
    setBusy(false);
    setMsg(done.ok ? "File added." : done.message);
  }
  return (
    <div className="mt-3">
      <label className="inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-ink-950 px-4 text-sm font-semibold">
        {busy ? "Uploading..." : "Add a file (PDF, Word, PowerPoint, HTML)"}
        <input type="file" accept=".pdf,.docx,.doc,.pptx,.ppt,.html,.htm" className="sr-only" disabled={busy} onChange={(e) => onPick(e.target.files?.[0])} />
      </label>
      {msg && <p role="status" className="mt-2 text-sm text-ink-700">{msg}</p>}
    </div>
  );
}
