import { requireArea } from "@/lib/admin/guard";
import { createServiceSupabase } from "@/lib/supabase/server";
import { ClaimRow } from "./claim-row";

export const metadata = { title: "Progress guarantee" };

export default async function GuaranteePage() {
  await requireArea("guarantee");
  const admin = createServiceSupabase();
  const { data } = await admin
    .from("progress_guarantee_claims")
    .select("id, status, evidence, created_at, profiles(display_name, handle)")
    .order("created_at", { ascending: false })
    .limit(100);
  return (
    <section>
      <h1 className="text-2xl font-bold">Progress guarantee claims</h1>
      <p className="mt-1 text-sm text-ink-700">Approve only after checking the evidence. Approval grants 30 days of Plus with no payment.</p>
      <ul className="mt-6 space-y-3">
        {(data ?? []).map((c) => {
          const p = c.profiles as unknown as { display_name: string; handle: string | null } | null;
          return <ClaimRow key={c.id} id={c.id} status={c.status as string} name={p?.display_name ?? "Learner"} handle={p?.handle ?? null} evidence={c.evidence as Record<string, unknown>} at={c.created_at as string} />;
        })}
        {(data ?? []).length === 0 && <li className="text-ink-700">No claims yet.</li>}
      </ul>
    </section>
  );
}
