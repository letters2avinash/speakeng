# TalkEng: decision log

Each entry: what was decided, why, and what would change the decision. Newest phases at the bottom.

## Phase 0: foundation

### D-001 Stack
- **Decision:** Next.js 15 (App Router, TypeScript), Tailwind CSS v4, Supabase (Postgres, Auth, Storage, Realtime, RLS), Vercel for hosting, GitHub for code. Vitest for tests.
- **Why:** The brief fixes this stack. Next 15 is the stable line that works well with the Supabase SSR helpers. Tailwind v4 keeps the CSS small and the design tokens in one `@theme` block.
- **Revisit if:** Next 16 becomes the stable default and the Supabase helpers support it.

### D-002 Brand and contact in one file
- **Decision:** Brand, contact and social links live in `src/lib/config/site.ts`. The domain comes from `NEXT_PUBLIC_SITE_URL`, falling back to `VERCEL_URL`, then localhost.
- **Why:** The domain (speakeng.pro) is connected later. One env value changes every absolute URL. Social links are placeholders until the real pages exist.

### D-003 Logo placeholder
- **Decision:** `public/brand/logo.svg` is a placeholder mark. PWA PNG icons are rendered from it by `scripts/render-icons.cjs`.
- **Why:** The Preptician logo file was not supplied. Swapping the file and re-running the script updates the icons.

### D-004 i18n: dictionaries, not a routing library
- **Decision:** UI strings live in `messages/<locale>.json`. The active locale is stored in a cookie (`talkeng_locale`). Lookup is requested locale, then English, then the key.
- **Why:** Vernacular content is one extra language on top of English, not a full site per language. A cookie avoids locale-prefixed URLs, which are awkward for a PWA. Missing keys never show blank labels.
- **Status:** English is complete. Hindi is partial. The other 10 vernacular languages fall back to English until reviewed by native speakers. They are flagged `translated: false` and marked with `*` in the switcher.

### D-005 PWA
- **Decision:** Web App Manifest from `src/app/manifest.ts`. Service worker `public/sw.js`: network-first for pages, cache-first for hashed static assets, and it never caches API responses or audio. Install prompt is shown only when the browser offers it and the user has not dismissed it. Web Push is the notification channel.
- **Why:** Installable and push-capable on Android Chrome. iOS needs the web app to be installed to Home Screen before push works. The structure (standalone manifest, Capacitor-friendly web build, no browser-only assumptions in core flows) allows wrapping later as Android/iOS apps.

### D-006 Security headers
- **Decision:** Strict-Transport-Security, nosniff, Referrer-Policy, frame and permissions headers set in `next.config.mjs`. Microphone is allowed for the same origin only (speaking lab).
