"use client";

import { useState, useTransition } from "react";
import { createScoreCardAction } from "@/app/community/score-card-action";
import { createPostAction } from "@/app/community/actions";

/** Shares a scored, real attempt: makes the card, then posts it to the community feed. */
export function ShareScore({ attemptId, overall }: { attemptId: string; overall: number }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const card = await createScoreCardAction(attemptId);
            if (!card.ok) return setMsg(card.message);
            const post = await createPostAction({ body: `I scored ${overall} on my Speaking Score today.`, scoreCardId: card.cardId, visibility: "public" });
            setMsg(post.ok ? "Shared to the community." : post.message);
          })
        }
        className="min-h-9 rounded-lg bg-brand-600 px-4 font-semibold text-white disabled:opacity-60"
      >
        Share to community
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setMsg(null);
            const card = await createScoreCardAction(attemptId);
            if (!card.ok) return setMsg(card.message);
            // Fetch the picture here and save it, so the download works on phones too.
            const res = await fetch(`/api/score-card/${card.cardId}`);
            if (!res.ok) {
              const detail = (await res.text()).slice(0, 300);
              return setMsg(`We could not make the card (error ${res.status}): ${detail}`);
            }
            const url = URL.createObjectURL(await res.blob());
            const a = document.createElement("a");
            a.href = url;
            a.download = `speakeng-score-${overall}.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10_000);
            setMsg("Score card saved.");
          })
        }
        className="min-h-9 rounded-lg border border-ink-950 px-4 font-semibold"
      >
        Download score card
      </button>
      {msg && <span role="status" className="text-ink-700">{msg}</span>}
    </div>
  );
}
