import "server-only";

export type EmailResult = { sent: true; id?: string } | { sent: false; reason: "no-provider" | "failed" };

/**
 * Transactional email. Provider is chosen by EMAIL_PROVIDER: "resend" or "none".
 * With "none" (default, and in tests) nothing is sent and the caller is told so.
 * Guardian consent links depend on this, so production must set a provider.
 */
export async function sendEmail(input: { to: string; subject: string; text: string }): Promise<EmailResult> {
  const provider = process.env.EMAIL_PROVIDER ?? "none";
  if (provider !== "resend") return { sent: false, reason: "no-provider" };
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return { sent: false, reason: "no-provider" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [input.to], subject: input.subject, text: input.text }),
    });
    if (!res.ok) return { sent: false, reason: "failed" };
    const body = (await res.json()) as { id?: string };
    return { sent: true, id: body.id };
  } catch {
    return { sent: false, reason: "failed" };
  }
}
