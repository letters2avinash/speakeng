import Link from "next/link";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { PostCard, type PostView } from "@/components/community/post-card";

export const metadata = { title: "Community" };

export default async function CommunityPage() {
  const me = await getCurrentProfile();
  const supabase = await createServerSupabase();
  const { data: posts, error: postsError } = await supabase
    .from("posts")
    .select("id, body, media_path, media_kind, created_at, author_id, visibility, profiles!posts_author_id_fkey(display_name, handle, is_minor), post_likes(count), comments(id, body, parent_id, created_at, author_id, hidden, profiles!comments_author_id_fkey(display_name)), score_card_id")
    .eq("hidden", false)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(20);

  const ids = (posts ?? []).map((p) => p.id);
  const { data: mine } = me && ids.length
    ? await supabase.from("post_likes").select("post_id").eq("user_id", me.id).in("post_id", ids)
    : { data: [] as { post_id: string }[] };
  const liked = new Set((mine ?? []).map((m) => m.post_id));

  const admin = createServiceSupabase();
  const views: PostView[] = [];
  for (const p of posts ?? []) {
    let mediaUrl: string | null = null;
    if (p.media_path) {
      const { data } = await admin.storage.from("social-media").createSignedUrl(p.media_path, 600);
      mediaUrl = data?.signedUrl ?? null;
    }
    const prof = p.profiles as unknown as { display_name: string; handle: string | null } | null;
    views.push({
      id: p.id,
      body: p.body,
      createdAt: p.created_at,
      authorName: prof?.display_name ?? "Learner",
      authorHandle: prof?.handle ?? null,
      authorId: p.author_id,
      mediaUrl,
      mediaKind: p.media_kind as "image" | "audio" | null,
      scoreCardUrl: p.score_card_id ? `/api/score-card/${p.score_card_id}` : null,
      likes: Number(((p.post_likes as unknown as Array<{ count: number }>)?.[0]?.count) ?? 0),
      likedByMe: liked.has(p.id),
      comments: ((p.comments as unknown as Array<{ id: string; body: string; parent_id: string | null; created_at: string; author_id: string; hidden: boolean; profiles: { display_name: string } | null }>) ?? [])
        .filter((c) => !c.hidden)
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((c) => ({ id: c.id, body: c.body, parentId: c.parent_id, authorName: c.profiles?.display_name ?? "Learner", authorId: c.author_id })),
    });
  }

  if (postsError) console.error("community posts query failed", postsError.message);
  return (
    <section className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Community</h1>
        {me ? (
          <Link href="/community/new" className="min-h-9 rounded-lg bg-ink-950 px-4 py-2.5 text-sm font-semibold text-white">Share something</Link>
        ) : (
          <Link href="/auth/sign-in?next=/community" className="min-h-9 rounded-lg border border-ink-950 px-4 py-2.5 text-sm font-semibold">Sign in to join</Link>
        )}
      </div>
      <p className="mt-2 text-ink-700">Share wins, ask for feedback and cheer each other on. Be kind. Posts with abuse are hidden.</p>
      <div className="mt-8 space-y-4">
        {views.map((p) => (
          <PostCard key={p.id} post={p} viewerId={me?.id ?? null} />
        ))}
        {views.length === 0 && <p className="text-ink-700">No posts yet. Be the first to share.</p>}
      </div>
    </section>
  );
}
