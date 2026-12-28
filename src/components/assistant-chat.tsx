"use client";

import { useState, useTransition } from "react";

type Turn = { role: "user" | "assistant"; content: string };

export function AssistantChat({ initial }: { initial: Turn[] }) {
  const [turns, setTurns] = useState<Turn[]>(initial);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mt-6 flex flex-col gap-4">
      <ol className="space-y-3" aria-live="polite">
        {turns.map((t, i) => (
          <li key={i} className={t.role === "user" ? "text-right" : ""}>
            <span className={`inline-block max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2 text-left text-sm ${t.role === "user" ? "bg-ink-950 text-white" : "bg-ink-100"}`}>{t.content}</span>
          </li>
        ))}
      </ol>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const message = draft.trim();
          if (!message) return;
          setError(null);
          setTurns((prev) => [...prev, { role: "user", content: message }]);
          setDraft("");
          start(async () => {
            const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) });
            const body = (await res.json().catch(() => ({}))) as { reply?: string; message?: string };
            if (res.ok && body.reply) setTurns((prev) => [...prev, { role: "assistant", content: body.reply! }]);
            else setError(body.message ?? "The helper is not available right now.");
          });
        }}
      >
        <label className="sr-only" htmlFor="q">Your question</label>
        <input id="q" value={draft} maxLength={500} onChange={(e) => setDraft(e.target.value)} placeholder="Ask a question" className="min-h-10 flex-1 rounded-xl border border-ink-200 px-4" />
        <button disabled={pending || !draft.trim()} className="min-h-10 rounded-xl bg-ink-950 px-5 font-semibold text-white disabled:opacity-50">{pending ? "…" : "Ask"}</button>
      </form>
      {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
    </div>
  );
}
