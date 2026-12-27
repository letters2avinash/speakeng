"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { ReportButton } from "@/components/report-button";

export type MessageView = { id: string; body: string; senderId: string; createdAt: string };

/** Live thread. New messages arrive through Supabase Realtime, which applies RLS to each event. */
export function Thread({ conversationId, meId, initial }: { conversationId: string; meId: string; initial: MessageView[] }) {
  const [messages, setMessages] = useState<MessageView[]>(initial);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    const channel = supabase
      .channel(`thread-${conversationId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (payload) => {
        const row = payload.new as { id: string; body: string; sender_id: string; created_at: string; hidden: boolean };
        if (row.hidden) return;
        setMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, { id: row.id, body: row.body, senderId: row.sender_id, createdAt: row.created_at }]));
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  return (
    <div className="mt-4 flex flex-1 flex-col">
      <ol className="flex-1 space-y-2 overflow-y-auto" aria-live="polite">
        {messages.map((m) => (
          <li key={m.id} className={`flex flex-col ${m.senderId === meId ? "items-end" : "items-start"}`}>
            <p className={`max-w-[80%] whitespace-pre-line rounded-2xl px-4 py-2 text-sm ${m.senderId === meId ? "bg-ink-950 text-white" : "bg-ink-100"}`}>{m.body}</p>
            {m.senderId !== meId && <ReportButton targetType="message" targetId={m.id} compact />}
          </li>
        ))}
        <div ref={endRef} />
      </ol>
      <form
        className="mt-4 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          const body = draft.trim();
          setError(null);
          start(async () => {
            const supabase = createBrowserSupabase();
            const { data, error: err } = await supabase
              .from("messages")
              .insert({ conversation_id: conversationId, sender_id: meId, body })
              .select("id, created_at")
              .single();
            if (err || !data) {
              setError(err?.message.includes("CONTENT_BLOCKED") ? "That message contains words we do not allow." : "Message not sent. Check your connection.");
              return;
            }
            setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, { id: data.id, body, senderId: meId, createdAt: data.created_at }]));
            setDraft("");
          });
        }}
      >
        <label className="sr-only" htmlFor="msg">Message</label>
        <input id="msg" value={draft} maxLength={1000} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message" className="min-h-12 flex-1 rounded-xl border border-ink-200 px-4" />
        <button disabled={pending || !draft.trim()} className="min-h-12 rounded-xl bg-ink-950 px-5 font-semibold text-white disabled:opacity-50">Send</button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-danger-600">{error}</p>}
    </div>
  );
}
