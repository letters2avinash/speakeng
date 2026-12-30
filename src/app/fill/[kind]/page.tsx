import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import { createServerSupabase } from "@/lib/supabase/server";
import { FillBoard } from "@/components/fill/fill-board";

const BTN = "flex h-11 items-center justify-center rounded-xl border-2 px-4 text-sm font-semibold";
const TITLES: Record<string, string> = { dropdown: "Reading: Fill in the Blanks", drag: "Reading & Writing: Fill in the Blanks" };

export default async function FillPage({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<{ n?: string }> }) {
  const { kind } = await params;
  const { n } = await searchParams;
  if (!TITLES[kind]) notFound();
  await requireProfile(`/fill/${kind}`);

  const supabase = await createServerSupabase();
  const base = `/fill/${kind}`;
  const { count } = await supabase.from("fill_exercises").select("id", { count: "exact", head: true }).eq("kind", kind).eq("is_active", true);
  const total = count ?? 0;
  if (total === 0) notFound();

  const requested = Number.parseInt(n ?? "", 10);
  const valid = Number.isFinite(requested) && requested >= 1 && requested <= total;
  const number = valid ? requested : Math.floor(Math.random() * total) + 1;
  const { data } = await supabase
    .from("fill_exercises")
    .select("id, passage, blank_count, options")
    .eq("kind", kind)
    .eq("is_active", true)
    .order("sort_order")
    .range(number - 1, number - 1);
  const row = data?.[0];
  if (!row) notFound();

  const prevNo = number === 1 ? total : number - 1;
  const nextNo = number === total ? 1 : number + 1;
  const randomNo = Math.floor(Math.random() * total) + 1;

  return (
    <section className="mx-auto min-w-0 max-w-3xl px-3 py-4 sm:px-4 sm:py-8">
      <header className="hidden rounded-2xl bg-ink-50 p-5 sm:block">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Reading practice</p>
        <h1 className="mt-1 text-2xl font-bold">{TITLES[kind]}</h1>
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm font-semibold tabular-nums">Passage {number} of {total}</p>
        <form action={base} method="get" className="flex items-center gap-2">
          <input type="number" name="n" min={1} max={total} placeholder="Go to #" aria-label="Go to passage number" className="h-11 w-28 rounded-xl border-2 border-ink-300 px-3 text-sm" />
          <button type="submit" className={`${BTN} border-ink-950 bg-ink-950 text-white`}>Go</button>
        </form>
        <Link href={`${base}?n=${randomNo}`} className={`${BTN} border-ink-300 bg-white text-ink-900 hover:border-ink-950`}>Random</Link>
      </div>

      <div className="mt-4">
        <FillBoard
          key={row.id}
          kind={kind as "dropdown" | "drag"}
          exerciseId={row.id}
          passage={row.passage}
          blankCount={row.blank_count}
          options={row.options}
          prevHref={`${base}?n=${prevNo}`}
          nextHref={`${base}?n=${nextNo}`}
        />
      </div>
    </section>
  );
}
