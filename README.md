# TalkEng

Spoken English for Indian learners: grammar, vocabulary and sentence-structure courses, a speaking lab with AI feedback, live sessions, and a community.
**TalkEng is a product of Preptician Edutech LLP.**

- Contact: +91 75959 77955 (phone and WhatsApp Business) · avinash@preptician.pro
- Domain: speakeng.pro (connected at deployment, see below)
- Decision log: [`DECISIONS.md`](./DECISIONS.md)

## Stack

| Part | Choice |
|---|---|
| App | Next.js 15 (App Router), TypeScript, Tailwind CSS v4 |
| Data, auth, storage, realtime | Supabase (Postgres, RLS, Auth, Storage, Realtime) |
| Hosting | Vercel |
| Speech | Azure AI Speech (pronunciation), Gemini (audio judge). Mock fallback when keys are missing |
| AI helper | Anthropic Messages API (default `claude-haiku-5-5`) |
| Payments | Cashfree Payments, **sandbox only** until live keys are approved |
| Push | Web Push (VAPID) |
| Errors | Sentry (off without a DSN) |
| Tests | Vitest; database tests with PGlite (Postgres 17 in Node) |

## Local setup

```bash
npm install
cp .env.example .env.local      # fill in values; blank keys fall back to mock scoring
npm run dev                     # http://localhost:3000
```

Without Supabase variables the public pages render, and sign-in, the dashboard and other data pages show a setup message.

### Database

Migrations are in `supabase/migrations/`, applied in order (`0001` to `0005`). Seeds are generated from `src/content/` and then applied:

```bash
node scripts/gen-seed.mjs                 # writes supabase/seed/*.sql from src/content/*.json
# apply in order with the Supabase CLI:
supabase db push                          # migrations
psql "$DATABASE_URL" -f supabase/seed/001_speaking.sql
psql "$DATABASE_URL" -f supabase/seed/002_courses.sql
psql "$DATABASE_URL" -f supabase/seed/003_safety_terms.sql
psql "$DATABASE_URL" -f supabase/seed/004_pricing.sql
```

Notes:
- `supabase/seed/003_safety_terms.sql` is intentionally empty. Add terms only after native-speaker review (D-052).
- The storage buckets (`speaking-audio`, `social-media`, `lesson-notes`) are created by `0004`.
- Realtime publishes `messages` and `notifications`. Confirm they appear under Database → Replication after applying `0004`.

### Tests

```bash
npm test          # unit, adapter and database tests (about 185)
npm run typecheck
npm run build
```

Icons: `node scripts/render-icons.cjs` re-renders the PWA PNGs from `public/brand/logo.svg` (needs Playwright with Chromium).

## Configuration

All settings are in `.env.example`, with comments. Key switches:

| Variable | Effect |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Base URL for links and emails. Set to `https://speakeng.pro` once the domain is live. |
| `SPEECH_PRONUNCIATION_PROVIDER`, `SPEECH_JUDGE_PROVIDER` | `mock` or `azure` / `gemini`. A real provider needs its key, or it falls back to mock (flagged on screen). |
| `SPEECH_STRICT_MODE_ENABLED` | Turns strict scoring on for TalkEng Plus learners. |
| `CASHFREE_ENV` | `sandbox` (default). `production` is refused unless `ALLOW_LIVE_PAYMENTS=true`. |
| `CASHFREE_WEBHOOK_SECRET` | Verifies webhooks. Falls back to the secret key. Confirm against Cashfree's documentation. |
| `SUPPLIER_STATE_CODE`, `SAC_CODE` | Required before any invoice is issued. See D-058. |
| `EMAIL_PROVIDER=resend` + `RESEND_API_KEY` + `EMAIL_FROM` | Sends guardian consent emails. Without them the guardian is not emailed. |
| `CRON_SECRET` | Protects `/api/cron/reminders`. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only.** Never prefix with `NEXT_PUBLIC_`. |

## Deployment

### 1. Supabase
1. Create or choose a project (region: `ap-south-1` Mumbai is closest to the audience).
2. Apply the migrations and seeds (above).
3. Authentication → URL configuration: set **Site URL** to `https://speakeng.pro` and add `https://speakeng.pro/auth/callback` and the Vercel preview URL to **Redirect URLs**.
4. Authentication → Email: enable email confirmation. Customise templates later with the legal team.
5. Copy the project URL, anon key and service role key into Vercel (below).

### 2. Vercel
1. Import the GitHub repository `letters2avinash/speakeng`.
2. Framework preset: Next.js. Build command: default. Node 22.
3. Environment variables: every key in `.env.example`. Use production values only where approved. Keep `CASHFREE_ENV=sandbox`.
4. Deploy. The cron job in `vercel.json` runs hourly. **Vercel's Hobby plan only runs cron jobs once a day**, so change the schedule to `0 3 * * *` on Hobby and accept that reminders are sent daily.
5. Add the domain `speakeng.pro` (and `www.speakeng.pro`) under Settings → Domains. Vercel shows the DNS values to use.

### 3. DNS at Hostinger (speakeng.pro)
Use the values Vercel shows for your project. The usual records are:

| Type | Name | Value |
|---|---|---|
| A | `@` | `76.76.21.21` (Vercel's apex address; confirm on the Vercel Domains page) |
| CNAME | `www` | `cname.vercel-dns.com` |
| TXT | `_vercel` (if Vercel asks) | the verification value shown in Vercel |

Remove any old A or AAAA records on `@` that point elsewhere. Propagation can take a few hours.

### 4. Cashfree (sandbox)
Webhook URL: `https://speakeng.pro/api/webhooks/cashfree`. Events: payment success and payment failed. Test with sandbox keys before any live approval.

### 5. Checks after deploy
- `/`, `/learn`, `/speak`, `/pricing` load. `/dashboard` redirects guests to sign-in.
- Sign up with a test account. Confirm the email. Complete a speaking attempt (mock scores are labelled).
- `/admin` is reachable only with an admin role. Promote the first admin with SQL: `update public.profiles set role = 'admin' where handle = '<handle>';`.

## Structure

```
src/app/            routes (App Router): learn, speak, live, community, messages, account, admin, legal, api
src/lib/            domain logic: speech scoring, LMS progress, billing, payments, safety, live rules, i18n
src/components/     UI building blocks
supabase/migrations RLS schema and functions (0001-0005)
supabase/seed/      generated seed SQL
src/content/        source JSON for speaking tasks and courses
messages/           UI strings (en, hi complete for core keys)
tests/              unit, adapter and database tests
```

## Security notes
- RLS is enabled on every table. Answer keys, payment webhooks, coupons and guardian contacts are not readable by learners.
- Secrets live only in environment variables. The service role key is used on the server only.
- Webhooks are signature-checked on the raw body and replay-protected.
- Under-18 learners: consent gate, private profiles, friends-only posts and messages (see `DECISIONS.md`, D-011).

## Open items (need input)
See the final report, and `DECISIONS.md` for each item. In short: Supabase project choice, speech and AI keys, Cashfree test keys, email provider, VAPID keys, logo file, social links, legal review, GST and SAC confirmation, and the Vercel account and token.
