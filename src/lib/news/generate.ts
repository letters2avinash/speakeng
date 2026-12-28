import "server-only";
import { createServiceSupabase } from "@/lib/supabase/server";
import { NATIONAL_FEEDS, INTERNATIONAL_FEEDS, EDITORIAL_TOPICS, STORIES_PER_SCOPE } from "./sources";

type Story = { title: string; summary: string; link: string; source: string };

const MODEL = process.env.GEMINI_NEWS_MODEL ?? "gemini-flash-latest";

function stripHtml(s: string): string {
  return s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
}

/** Reads the first items of an RSS feed. Returns nothing if the feed cannot be read. */
async function readFeed(url: string, source: string): Promise<Story[]> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 10);
    return items.map((m) => {
      const pick = (tag: string) => stripHtml((m[1].match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`)) ?? [])[1] ?? "");
      return { title: pick("title"), summary: pick("description"), link: pick("link"), source };
    }).filter((s) => s.title && s.link);
  } catch {
    return [];
  }
}

async function gemini(prompt: string): Promise<{ title: string; body: string } | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) return null;
  const j = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as { title?: string; body?: string };
    return parsed.title && parsed.body ? { title: parsed.title, body: parsed.body } : null;
  } catch {
    return null;
  }
}

const NEWS_RULES = `Rewrite the story in your own words, in plain English for a learner. Keep the facts, names and numbers accurate.
Do not copy any sentence from the source. Do not use quotation marks. Write 140 to 170 words in 3 or 4 short paragraphs.
Return JSON with "title" (a new headline, under 12 words) and "body" (the story, paragraphs separated by a blank line).`;

/** Creates today's stories and editorials. Safe to run again: each day's items are replaced. */
export async function generateToday(): Promise<{ national: number; international: number; editorial: number }> {
  const day = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10); // India date
  const admin = createServiceSupabase();
  const counts = { national: 0, international: 0, editorial: 0 };
  const seen = new Set<string>();

  for (const [kind, feeds] of [["national", NATIONAL_FEEDS], ["international", INTERNATIONAL_FEEDS]] as const) {
    const stories: Story[] = [];
    for (const f of feeds) stories.push(...(await readFeed(f.url, f.name)));
    let made = 0;
    for (const s of stories) {
      if (made >= STORIES_PER_SCOPE) break;
      if (seen.has(s.link)) continue;
      seen.add(s.link);
      const out = await gemini(`${NEWS_RULES}\n\nSource headline: ${s.title}\nSource summary: ${s.summary}`);
      if (!out) continue;
      const words = out.body.split(/\s+/).filter(Boolean).length;
      await admin.from("news_items").upsert(
        { day, kind, slug: `${kind}-${made + 1}`, title: out.title, body: out.body, source_name: s.source, source_url: s.link, words },
        { onConflict: "day,slug" },
      );
      made++;
      counts[kind]++;
    }
  }

  for (let i = 0; i < EDITORIAL_TOPICS.length; i++) {
    const topic = EDITORIAL_TOPICS[i];
    const out = await gemini(
      `Write an editorial for a learner of English on this topic: ${topic}. It should give a clear view with two reasons and a closing line. Write 220 to 260 words in 4 or 5 paragraphs, in plain English. Return JSON with "title" and "body" (paragraphs separated by a blank line).`,
    );
    if (!out) continue;
    const words = out.body.split(/\s+/).filter(Boolean).length;
    await admin.from("news_items").upsert(
      { day, kind: "editorial", slug: `editorial-${i + 1}`, title: out.title, body: out.body, source_name: "SpeakEng (AI-written)", source_url: null, words },
      { onConflict: "day,slug" },
    );
    counts.editorial++;
  }
  return counts;
}
