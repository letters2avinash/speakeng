import { ImageResponse } from "next/og";
import { type NextRequest } from "next/server";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";

export const runtime = "nodejs";

/**
 * Score card image (1080 x 1080 PNG), generated on demand from the stored score. Nothing is stored as an image.
 * Access: the owner, or anyone who can see a post that carries this card (checked with RLS).
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    return await handle(req, ctx);
  } catch (e) {
    const message = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    console.error("score card failed", message);
    return new Response(`Card error: ${message.slice(0, 300)}`, { status: 500 });
  }
}

async function handle(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("not found", { status: 404 });
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const admin = createServiceSupabase();
  const { data: card } = await admin.from("score_cards").select("id, user_id, attempt_id").eq("id", id).maybeSingle();
  if (!card) return new Response("not found", { status: 404 });

  let allowed = auth.user?.id === card.user_id;
  if (!allowed) {
    const { data: visible } = await supabase.from("posts").select("id").eq("score_card_id", id).limit(1);
    allowed = (visible ?? []).length > 0;
  }
  if (!allowed) return new Response("not found", { status: 404 });

  const [{ data: score }, { data: owner }] = await Promise.all([
    admin.from("speaking_scores").select("overall, clarity, fluency, rhythm_stress, grammar, vocabulary, relevance, feedback, is_mock").eq("attempt_id", card.attempt_id).maybeSingle(),
    admin.from("profiles").select("display_name").eq("id", card.user_id).maybeSingle(),
  ]);
  if (!score || score.is_mock) return new Response("not found", { status: 404 });
  const first = (owner?.display_name ?? "Learner").split(" ")[0];
  const band = (score.feedback as { band?: string })?.band ?? "";
  const subs: Array<[string, number]> = [
    ["Clarity", score.clarity],
    ["Fluency", score.fluency],
    ["Rhythm", score.rhythm_stress],
    ["Grammar", score.grammar],
    ["Vocabulary", score.vocabulary],
    ["Relevance", score.relevance],
  ];

  try {
    return await renderCard(first, band, score);
  } catch (e) {
    console.error("score card render failed", e instanceof Error ? e.message : e);
    return new Response("We could not draw the card. Please try again.", { status: 500 });
  }
}

type ScoreRow = { overall: number; clarity: number; fluency: number; rhythm_stress: number; grammar: number; vocabulary: number; relevance: number };

async function renderCard(first: string, band: string, score: ScoreRow) {
  const subs: Array<[string, number]> = [
    ["Clarity", score.clarity],
    ["Fluency", score.fluency],
    ["Rhythm", score.rhythm_stress],
    ["Grammar", score.grammar],
    ["Vocabulary", score.vocabulary],
    ["Relevance", score.relevance],
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: 80, background: "#0B1020", color: "white", fontFamily: "sans-serif" }}>
        <div style={{ fontSize: 34, color: "#A5B4FC" }}>SpeakEng · Speaking Score</div>
        <div style={{ display: "flex", alignItems: "flex-end", marginTop: 40 }}>
          <div style={{ fontSize: 240, fontWeight: 700, lineHeight: 1 }}>{score.overall}</div>
          <div style={{ fontSize: 48, marginLeft: 24, marginBottom: 40, color: "#CBD5E1" }}>/ 100</div>
        </div>
        <div style={{ fontSize: 40, marginTop: 8, color: "#F59E0B" }}>{band}</div>
        <div style={{ display: "flex", flexWrap: "wrap", marginTop: 56 }}>
          {subs.map(([label, v]) => (
            <div key={label} style={{ display: "flex", flexDirection: "column", width: "33%", marginBottom: 28 }}>
              <div style={{ fontSize: 26, color: "#94A3B8" }}>{label}</div>
              <div style={{ fontSize: 44, fontWeight: 600 }}>{v}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: "auto", fontSize: 30, color: "#CBD5E1" }}>{`${first} · speakeng.fun`}</div>
      </div>
    ),
    { width: 1080, height: 1080, headers: { "Cache-Control": "private, max-age=3600" } },
  );
}
