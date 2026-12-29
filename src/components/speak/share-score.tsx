"use client";

import { useState, useTransition } from "react";
import { createScoreCardAction } from "@/app/community/score-card-action";
import { createPostAction } from "@/app/community/actions";
import { drawScoreCard, type CardData } from "@/lib/speech/card-canvas";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/** Shares a scored, real attempt: makes the card, then posts it to the community feed. */
export function ShareScore({ attemptId, overall, card }: { attemptId: string; overall: number; card: CardData }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [cardImg, setCardImg] = useState<string | null>(null);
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
        onClick={() => {
          setMsg(null);
          void (async () => {
            try {
              // The learner's photo and first name, from their own sign-in (read in the browser).
              const { data } = await createBrowserSupabase().auth.getSession();
              const meta = (data.session?.user.user_metadata ?? {}) as { full_name?: string; name?: string; avatar_url?: string; picture?: string };
              const profile = data.session?.user
                ? { name: meta.full_name ?? meta.name ?? "Learner", avatarUrl: meta.avatar_url ?? meta.picture ?? null }
                : undefined;
              setCardImg(await drawScoreCard(card, profile));
              setMsg("Press and hold the card to save it to your phone.");
            } catch {
              setMsg("We could not draw the card on this device.");
            }
          })();
        }}
        className="min-h-9 rounded-lg border border-ink-950 px-4 font-semibold"
      >
        Get score card
      </button>
      {msg && <span role="status" className="w-full text-ink-700">{msg}</span>}
      {cardImg && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cardImg} alt="Your Speaking Score card" className="w-full max-w-sm rounded-2xl border border-ink-200" />
      )}
    </div>
  );
}
