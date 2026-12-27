/** Turns stored chat turns into Gemini's format ("model" replaces "assistant"). Pure and tested. */
export function toGeminiContents(turns: Array<{ role: "user" | "assistant"; content: string }>) {
  return turns.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.content }] }));
}
