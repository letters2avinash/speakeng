import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { LOCALES } from "@/lib/i18n/locales";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Finish your account" };

export default async function OnboardingPage() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/auth/sign-in?next=/onboarding");
  if (await getCurrentProfile()) redirect("/dashboard");
  return (
    <section className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-semibold">Finish your account</h1>
      <p className="mt-2 text-sm text-ink-700">We ask your age to set the right privacy protections. Learners under 18 need a parent or guardian to confirm consent.</p>
      <div className="mt-6">
        <OnboardingForm defaultName={(auth.user.user_metadata?.full_name as string) ?? ""} languages={LOCALES.filter((l) => l.code !== "en").map((l) => ({ code: l.code, label: `${l.label} (${l.native})` }))} />
      </div>
    </section>
  );
}
