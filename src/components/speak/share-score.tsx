"use client";

import { useState, useTransition } from "react";
import { createScoreCardAction } from "@/app/community/score-card-action";
import { createPostAction } from "@/app/community/actions";

/** Shares a scored, real attempt: makes the card, then posts it to the community feed. */
export function ShareScore({ attemptId, overall }: { attemptId: string; overall: number }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [cardUrl, setCardUrl] = useState<string | null>(null);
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
        className="min-h-11 rounded-lg bg-brand-600 px-4 font-semibold text-white disabled:opacity-60"
      >
        Share to community
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const card = await createScoreCardAction(attemptId);
            if (card.ok) setCardUrl(`/api/score-card/${card.cardId}`);
            else setMsg(card.message);
          })
        }
        className="min-h-11 rounded-lg border border-ink-950 px-4 font-semibold"
      >
        Get score card image
      </button>
      {cardUrl && <a href={cardUrl} download="speakeng-score-card.png" className="underline">Download card (PNG)</a>}
      {msg && <span role="status" className="text-ink-700">{msg}</span>}
    </div>
  );
}
