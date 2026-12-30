import Link from "next/link";
import { requireProfile } from "@/lib/auth/session";
import { createServerSupabase } from "@/lib/supabase/server";

export const metadata = { title: "Reading practice" };

export default async function FillHubPage() {
  await requireProfile("/fill");
  const supabase = await createServerSupabase();
  const counts = await Promise.all(
    ["dropdown", "drag"].map((kind) =>
      supabase.from("fill_exercises").select("id", { count: "exact", head: true }).eq("kind", kind).eq("is_active", true).then((r) => r.count ?? 0),
    ),
  );
  const cards = [
    { href: "/fill/dropdown", title: "Reading: Fill in the Blanks", body: "Read the passage and choose the right word for each gap from a dropdown.", count: counts[0] },
    { href: "/fill/drag", title: "Reading & Writing: Fill in the Blanks", body: "Drag the right word from the word bank into each gap. Tap a word and then a gap if you are on a phone.", count: counts[1] },
  ];
  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold">Reading practice</h1>
      <p className="mt-2 text-ink-700">Fill in the blanks in short passages. You get your score straight away, with the correct words.</p>
      <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {cards.map((c) => (
          <li key={c.href}>
            <Link href={c.href} className="flex h-full flex-col rounded-2xl border border-ink-200 p-5 hover:border-brand-500">
              <h2 className="font-semibold">{c.title}</h2>
              <p className="mt-2 flex-1 text-sm text-ink-700">{c.body}</p>
              <p className="mt-4 text-xs text-ink-500">{c.count} passages</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
