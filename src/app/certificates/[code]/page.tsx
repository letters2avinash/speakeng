import { notFound } from "next/navigation";
import { createServiceSupabase } from "@/lib/supabase/server";
import { BRAND } from "@/lib/config/site";

/** Public verification page for a certificate code. Shows only the learner's first name and course. */
export default async function CertificatePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^SE-[A-Z0-9]{10}$/.test(code)) notFound();
  // Service role: the public verify page needs the learner's display name, which anonymous RLS hides.
  const supabase = createServiceSupabase();
  const { data } = await supabase
    .from("certificates")
    .select("code, issued_at, user_id, course_id, profiles(display_name), courses(title)")
    .eq("code", code)
    .maybeSingle();
  if (!data) notFound();
  const name = (data.profiles as unknown as { display_name: string } | null)?.display_name ?? "Learner";
  const course = (data.courses as unknown as { title: string } | null)?.title ?? "Course";
  const firstName = name.split(" ")[0];
  return (
    <section className="mx-auto max-w-2xl px-4 py-16 text-center">
      <p className="text-sm uppercase tracking-widest text-brand-600">{BRAND.name} certificate of completion</p>
      <h1 className="mt-4 text-3xl font-bold">{firstName}</h1>
      <p className="mt-3 text-ink-700">has completed <strong>{course}</strong></p>
      <p className="mt-6 text-sm text-ink-500">Issued {new Date(data.issued_at).toLocaleDateString("en-IN")} · Code {data.code}</p>
      <p className="mt-2 text-xs text-ink-500">Verify this certificate at this page. {BRAND.footerLine}.</p>
    </section>
  );
}
