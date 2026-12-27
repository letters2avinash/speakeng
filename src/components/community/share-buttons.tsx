"use client";

import { recordShareAction } from "@/app/community/actions";

/** Share to the big platforms through their own share links, and to the device share sheet where available. */
export function ShareButtons({ postId, url, text }: { postId: string; url: string; text: string }) {
  const absolute = typeof window !== "undefined" ? new URL(url, window.location.origin).toString() : url;
  const encodedText = encodeURIComponent(`${text.slice(0, 200)} ${absolute}`);
  const encodedUrl = encodeURIComponent(absolute);
  const channels = [
    { key: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${encodedText}` },
    { key: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { key: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
    { key: "x", label: "X", href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text.slice(0, 200))}&url=${encodedUrl}` },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs" aria-label="Share">
      <button
        type="button"
        className="min-h-11 rounded-lg border border-ink-200 px-3"
        onClick={async () => {
          if (navigator.share) {
            try {
              await navigator.share({ title: "SpeakEng", text, url: absolute });
              void recordShareAction(postId, "native");
            } catch {
              /* cancelled */
            }
          } else {
            await navigator.clipboard?.writeText(absolute);
            void recordShareAction(postId, "link");
          }
        }}
      >
        Share
      </button>
      {channels.map((c) => (
        <a
          key={c.key}
          href={c.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void recordShareAction(postId, c.key)}
          className="inline-flex min-h-11 items-center rounded-lg border border-ink-200 px-3"
        >
          {c.label}
        </a>
      ))}
      <span className="text-ink-500">Instagram: download the card and post it in the app.</span>
    </div>
  );
}
