/** Shown on every policy page until counsel approves the text. */
export function DraftBanner() {
  return (
    <p role="note" className="mb-6 rounded-lg bg-accent-100 p-3 text-sm text-ink-900">
      <strong>Draft for legal review.</strong> This text is a working draft and is not yet approved by counsel. Bracketed items need confirmation before launch.
    </p>
  );
}
