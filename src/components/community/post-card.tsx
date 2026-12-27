"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { addCommentAction, toggleLikeAction, blockAction } from "@/app/community/actions";
import { ReportButton } from "@/components/report-button";
import { ShareButtons } from "./share-buttons";

export type CommentView = { id: string; body: string; parentId: string | null; authorName: string; authorId: string };
export type PostView = {
  id: string;
  body: string;
  createdAt: string;
  authorName: string;
  authorHandle: string | null;
  authorId: string;
  mediaUrl: string | null;
  mediaKind: "image" | "audio" | null;
  scoreCardUrl: string | null;
  likes: number;
  likedByMe: boolean;
  comments: CommentView[];
};

export function PostCard({ post, viewerId }: { post: PostView; viewerId: string | null }) {
  const [liked, setLiked] = useState(post.likedByMe);
  const [likes, setLikes] = useState(post.likes);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [comments, setComments] = useState(post.comments);
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const topLevel = comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => comments.filter((c) => c.parentId === id);
  const postUrl = `/community#post-${post.id}`;

  return (
    <article id={`post-${post.id}`} className="rounded-2xl border border-ink-200 bg-white p-4 md:p-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          {post.authorHandle ? (
            <Link href={`/u/${post.authorHandle}`} className="font-semibold hover:underline">{post.authorName}</Link>
          ) : (
            <span className="font-semibold">{post.authorName}</span>
          )}
          <p className="text-xs text-ink-500">{new Date(post.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</p>
        </div>
        {viewerId && viewerId !== post.authorId && (
          <div className="flex gap-3 text-sm">
            <ReportButton targetType="post" targetId={post.id} />
            <button type="button" className="text-ink-500 underline" onClick={() => start(async () => setNote((await blockAction(post.authorId)).message ?? null))}>Block</button>
          </div>
        )}
      </header>

      {post.body && <p className="mt-3 whitespace-pre-line text-ink-900">{post.body}</p>}
      {post.mediaUrl && post.mediaKind === "image" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.mediaUrl} alt="Shared photo" loading="lazy" className="mt-3 max-h-96 w-full rounded-xl object-cover" />
      )}
      {post.mediaUrl && post.mediaKind === "audio" && <audio controls preload="none" src={post.mediaUrl} className="mt-3 w-full" />}
      {post.scoreCardUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.scoreCardUrl} alt="Shared Speaking Score card" loading="lazy" className="mt-3 w-full rounded-xl" />
      )}

      <footer className="mt-4 flex flex-wrap items-center gap-4 text-sm">
        <button
          type="button"
          disabled={!viewerId || pending}
          aria-pressed={liked}
          onClick={() =>
            start(async () => {
              const r = await toggleLikeAction(post.id, liked);
              if (r.ok) {
                setLiked(!liked);
                setLikes((n) => n + (liked ? -1 : 1));
              }
            })
          }
          className={`min-h-11 rounded-lg px-3 ${liked ? "font-semibold text-danger-600" : "text-ink-700"}`}
        >
          {liked ? "♥" : "♡"} {likes}
        </button>
        <span className="text-ink-500">{comments.length} comments</span>
        <ShareButtons postId={post.id} url={postUrl} text={post.body || `${post.authorName} on SpeakEng`} />
      </footer>

      <section className="mt-4 space-y-3 border-t border-ink-100 pt-4" aria-label="Comments">
        {topLevel.map((c) => (
          <div key={c.id}>
            <p className="text-sm"><span className="font-semibold">{c.authorName}</span> {c.body}</p>
            <div className="mt-1 flex gap-3 text-xs">
              {viewerId && <button type="button" className="underline" onClick={() => setReplyTo(c.id)}>Reply</button>}
              {viewerId && viewerId !== c.authorId && <ReportButton targetType="comment" targetId={c.id} compact />}
            </div>
            {repliesOf(c.id).map((r) => (
              <p key={r.id} className="ml-6 mt-2 text-sm"><span className="font-semibold">{r.authorName}</span> {r.body}</p>
            ))}
          </div>
        ))}
        {viewerId && (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              start(async () => {
                const r = await addCommentAction({ postId: post.id, body: draft, parentId: replyTo ?? undefined });
                if (r.ok) {
                  setComments((cs) => [...cs, { id: crypto.randomUUID(), body: draft, parentId: replyTo, authorName: "You", authorId: viewerId }]);
                  setDraft("");
                  setReplyTo(null);
                } else setNote(r.message);
              });
            }}
          >
            {replyTo && <p className="text-xs text-ink-500">Replying · <button type="button" className="underline" onClick={() => setReplyTo(null)}>cancel</button></p>}
            <label className="sr-only" htmlFor={`c-${post.id}`}>Write a comment</label>
            <div className="flex gap-2">
              <input id={`c-${post.id}`} value={draft} maxLength={500} onChange={(e) => setDraft(e.target.value)} placeholder="Write a comment" className="min-h-11 flex-1 rounded-lg border border-ink-200 px-3" />
              <button disabled={pending} className="min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white">Send</button>
            </div>
          </form>
        )}
      </section>
      {note && <p role="status" className="mt-3 text-xs text-ink-700">{note}</p>}
    </article>
  );
}
