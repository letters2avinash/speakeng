# SpeakEng: decision log

Each entry: what was decided, why, and what would change the decision. Newest phases at the bottom.

## Phase 0: foundation

### D-001 Stack
- **Decision:** Next.js 15 (App Router, TypeScript), Tailwind CSS v4, Supabase (Postgres, Auth, Storage, Realtime, RLS), Vercel for hosting, GitHub for code. Vitest for tests.
- **Why:** The brief fixes this stack. Next 15 is the stable line that works well with the Supabase SSR helpers. Tailwind v4 keeps the CSS small and the design tokens in one `@theme` block.
- **Revisit if:** Next 16 becomes the stable default and the Supabase helpers support it.

### D-002 Brand and contact in one file
- **Decision:** Brand, contact and social links live in `src/lib/config/site.ts`. The domain comes from `NEXT_PUBLIC_SITE_URL`, falling back to `VERCEL_URL`, then localhost.
- **Why:** The domain (speakeng.fun) is connected later. One env value changes every absolute URL. Social links are placeholders until the real pages exist.

### D-003 Logo placeholder
- **Decision:** `public/brand/logo.svg` is a placeholder mark. PWA PNG icons are rendered from it by `scripts/render-icons.cjs`.
- **Why:** The Preptician logo file was not supplied. Swapping the file and re-running the script updates the icons.

### D-004 i18n: dictionaries, not a routing library
- **Decision:** UI strings live in `messages/<locale>.json`. The active locale is stored in a cookie (`speakeng_locale`). Lookup is requested locale, then English, then the key.
- **Why:** Vernacular content is one extra language on top of English, not a full site per language. A cookie avoids locale-prefixed URLs, which are awkward for a PWA. Missing keys never show blank labels.
- **Status:** English is complete. Hindi is partial. The other 10 vernacular languages fall back to English until reviewed by native speakers. They are flagged `translated: false` and marked with `*` in the switcher.

### D-005 PWA
- **Decision:** Web App Manifest from `src/app/manifest.ts`. Service worker `public/sw.js`: network-first for pages, cache-first for hashed static assets, and it never caches API responses or audio. Install prompt is shown only when the browser offers it and the user has not dismissed it. Web Push is the notification channel.
- **Why:** Installable and push-capable on Android Chrome. iOS needs the web app to be installed to Home Screen before push works. The structure (standalone manifest, Capacitor-friendly web build, no browser-only assumptions in core flows) allows wrapping later as Android/iOS apps.

### D-006 Security headers
- **Decision:** Strict-Transport-Security, nosniff, Referrer-Policy, frame and permissions headers set in `next.config.mjs`. Microphone is allowed for the same origin only (speaking lab).

## Phase 1: database, RLS, seed data

### D-007 Supabase project: not yet linked
- **Decision:** Migrations are written in `supabase/migrations/` and tested locally. They have not been applied to any remote project.
- **Why:** The connected Supabase account holds two unrelated active projects ("All Things Verbal" and "varc-fun-faculty-hub"). Applying SpeakEng schema there would mix data. Creating a new project needs an organisation choice and may carry a cost, so that is the user's call.
- **Revisit when:** The user chooses a project (new or existing) to deploy to.

### D-008 Local test engine: PGlite (Postgres 17 in Node)
- **Decision:** RLS, triggers, RPC functions and seeds are tested in-process with `@electric-sql/pglite`. `tests/db/shim.sql` stands in for the Supabase-managed `auth` and `storage` schemas and the roles.
- **Why:** Policies are the access layer. They have to be exercised, not just read. PGlite needs no daemon, so tests run in CI and on any laptop.
- **Limit:** Supabase-specific behaviour (Realtime publication, storage API routing, PostgREST column handling) is not covered. Those need a smoke test against a real project.

### D-009 Answer keys never reach learners
- **Decision:** Quiz and exercise answers live in `quiz_answer_keys` and `exercise_keys`, which have staff-only RLS. Learners grade through `submit_quiz()` and `grade_exercise()`.
- **Why:** A row-level policy cannot hide one column. A separate table is the only reliable way to keep answers out of a normal `select`.

### D-010 Sequential unlock is enforced in the database
- **Decision:** Lesson completion goes through `complete_lesson()`. It checks the unlock chain (module order, then lesson order) and any passed quiz. Learners have no direct insert on `lesson_progress`.
- **Why:** A client-side lock can be bypassed with one request.

### D-011 Minors: safer defaults, enforced in the database
- **Decision:**
  - Age band is self-declared at sign-up. Under-13 is refused by `handle_new_user()` (DPDP requires verifiable parental consent for under-18s, and SpeakEng does not serve under-13s).
  - Accounts aged 13–17 start with `consent_status = 'pending'`, a `private` profile and a guardian record.
  - Until consent is verified, a minor cannot post, message or upload social media.
  - Minors' posts are forced to friends-only. Minors message friends only. Minors cannot change `visibility` to public.
  - On leaderboards, minors appear as "Young learner" instead of their name.
- **Why:** These are the defaults the brief asks for. Putting them in triggers and RLS means a modified client cannot bypass them.
- **Open for legal review:** The consent mechanism (email link to the guardian) and whether a 13–17 band should have a separate, narrower feature set.

### D-012 Protection triggers and `current_user`
- **Decision:** Privileged profile and moderation columns are guarded by `BEFORE UPDATE` triggers that run as the invoking role. They skip the check only when `current_user = 'postgres'`, which is the owner role used by security-definer functions.
- **Why:** Security-definer triggers always see the owner as `current_user`, so the guard must not be declared `SECURITY DEFINER`. This is a pattern that depends on Supabase's owner-role naming. Tests cover both paths.

### D-013 Speaking task types are original
- **Decision:** Eight task types with invented names: Echo Chamber, Clear Voice Reading, Scene Sketch, Quick Quips, Story Relay, Spotlight Talk, Open Floor, Hot Seat. Each has 30 or more questions written for SpeakEng, set in Indian student and worker life. A test checks that no third-party test names appear.
- **Why:** The brief rules out third-party test names, question types and questions.
- **Note:** Echo Chamber prompts are spoken by the browser's built-in speech synthesis (no paid TTS). Scene Sketch scenes are text descriptions, not pictures, for now.

### D-014 Leaderboards exclude mock scores
- **Decision:** `question_leaderboard()` and `overall_leaderboard()` only count scores with `is_mock = false`. Overall needs at least three questions in the window.
- **Why:** Demo scores must never rank real learners. The windows are all-time, 30 days and 7 days (weekly).

### D-015 Dates and streaks use India time
- **Decision:** `daily_practice` and streaks use the Asia/Kolkata calendar day.
- **Why:** A learner in Bengaluru at 00:30 must not lose a streak because UTC is still yesterday.

### D-016 Bookings are created only after payment
- **Decision:** Learners have no insert policy on `bookings`. The server creates a booking after a verified payment.
- **Why:** A booking without payment would consume a seat. Seat rules (12 for group, 3 for personalised, solo must be alone) are enforced by `check_booking()`.

### D-017 Social writes are throttled and filtered in the database
- **Decision:** Posts are limited to 10 per hour, comments to 60 per hour and messages to 120 per hour. Blocked terms are either rejected (`reject`) or hidden with an automatic report (`hide`). Learners cannot unhide their own content.
- **Why:** Spam and abuse controls must hold even when the app is bypassed.
- **Limit:** The term list is a starting point, not a moderation system. It needs native-language review.

### D-018 Audio format for scoring (planned, implemented in Phase 4)
- **Decision:** Recordings are converted in the browser to 16 kHz mono 16-bit WAV, capped at 4 MB (`speaking-audio` bucket and `speaking_attempts.bytes` check).
- **Why:** Pronunciation engines need PCM at 16 kHz or higher. Sibilants (s, sh, z) lose detail below 16 kHz, so 8 kHz would hurt exactly the errors we need to detect. At 16 kHz, one minute is about 1.9 MB. Task maximums keep most answers under 1 MB.
- **Revisit when:** A compressed format (Opus in Ogg) is supported by the chosen engine, which would cut uploads by about 8x.

## Phase 2: auth, age gate, guardian consent, profiles

### D-019 Auth: email and password, email confirmation
- **Decision:** Supabase Auth with email and password. Confirmation links go to `/auth/callback`. Phone OTP is not included.
- **Why:** Email is free and needs no SMS provider. Phone OTP needs an SMS vendor and DLT template registration in India (TRAI). That is a separate decision for the owner.
- **Revisit when:** The owner picks an SMS provider and has DLT approval.

### D-020 Age is self-declared, and the limit is stated
- **Decision:** The age band is taken at sign-up and stored on the profile. The database refuses any band other than `13_17` or `18_plus`. A learner who lies about their age is not caught by this check.
- **Why:** Real age checks (document or face-based) are disproportionate for this product and need vendors and consent of their own. The guardian consent gate covers the main risk: a minor who says they are 18 still needs guardian email confirmation only if they declared 13–17. Honest limit recorded here, not hidden.
- **Open for legal review:** Whether self-declaration plus audit logs is enough under DPDP, or whether a stronger check is needed for the paid features.

### D-021 Guardian consent flow
- **Decision:** On sign-up for 13–17, a random token is generated server-side, stored as a SHA-256 hash, and emailed in a link valid for 7 days. Confirmation is a button on `/auth/guardian-consent` (POST), not a GET. Email link scanners cannot confirm consent by pre-fetching. Consent is recorded in `guardian_consents` and `audit_log`.
- **Why:** The brief requires verifiable parental consent. A link plus an explicit confirmation step is the proportionate version for now.
- **Needs input:** An email provider (`EMAIL_PROVIDER=resend` plus `RESEND_API_KEY`). Without one the account is created, but the guardian is not emailed, and the page tells the learner to contact the team.

### D-022 Account deletion
- **Decision:** Deleting an account soft-deletes the profile, anonymises it, blanks posts and messages, and deletes the login. An audit row is written.
- **Why:** This meets the erasure right in DPDP 2023. Soft delete keeps referential integrity for leaderboards and payments records, which India's tax law requires keeping (GST invoices).

### D-023 Route protection
- **Decision:** Middleware refreshes the session cookie on every request. Routes under `/dashboard`, `/account`, `/admin`, `/speak/history`, `/community/new` and `/checkout` redirect guests to sign-in with a `next` path. Pages still check roles, because middleware is not a security boundary on its own.

## Phase 3: LMS

### D-024 Learning order and unlock
- **Decision:** Lessons run in order: module sort, then lesson sort. Lesson 1 is always open. Each later lesson opens when the one before it is complete. The UI uses `unlockedLessonIds()` for locks, and the database enforces the same rule in `complete_lesson()`.
- **Why:** The brief asks for sequential unlock. Using one rule in two places, and testing both, prevents drift.

### D-025 Grading happens on the server
- **Decision:** Exercises are graded by `grade_exercise()`. Quizzes are graded by `submit_quiz()`, which scores all answers at once and records the attempt. Answer keys are never sent to the browser. Lesson completion needs a passed quiz when the lesson has one.
- **Why:** A learner who can read the answer key will get 100%, which makes progress and certificates meaningless.

### D-026 Video is unlisted YouTube via the privacy-enhanced domain
- **Decision:** Lessons embed `youtube-nocookie.com` with `loading="lazy"`. Video IDs are stored per lesson. The seed has no IDs yet, so lessons show text only.
- **Why:** The brief asks for unlisted YouTube videos. The no-cookie domain limits tracking, which matters for under-18 users. Lazy loading saves data on slow networks.
- **Needs input:** The owner's unlisted video IDs.

### D-027 Notes are private and served by signed URL
- **Decision:** PDFs live in the private `lesson-notes` bucket. The lesson page creates a 10-minute signed URL only when the lesson is unlocked for that learner.
- **Why:** Public links to course PDFs spread freely. Short-lived signed URLs keep notes with enrolled learners.

### D-028 Certificates
- **Decision:** `issue_certificate()` issues a code (`TE-` + 10 characters) only when every published lesson is complete. `/certificates/[code]` verifies it publicly and shows the first name only.
- **Why:** Verification without exposing full names to the internet.
- **Limit:** No PDF certificate yet. A printable page is shown. A PDF generator can come later.

## Phase 4: speaking lab and scoring engines

### D-029 Engines and the pipeline
- **Decision:** Two adapter interfaces, both swappable through env:
  - **Pronunciation:** Azure AI Speech REST, phoneme granularity, comprehensive dimension, en-IN, region `centralindia` by default.
  - **Audio judge:** Gemini (`gemini-2.5-flash` by default), which takes the WAV directly. It scores fluency, grammar, vocabulary, relevance and confidence, and is told to ignore accent.
  The orchestrator is `scoreAttempt()` in `src/lib/speech/pipeline.ts`. Missing keys fall back to mock scoring, and the result is marked `is_mock`. **Real engine errors fail the attempt** (status `failed`, code `ENGINE_UNAVAILABLE`). A learner is never shown a made-up score from a real provider failing.
- **Why Azure and Gemini:** Azure is the mature option for phoneme-level scores with an en-IN locale and an India region. Claude does not take audio input today, so the audio judge is a non-Claude model. Gemini accepts WAV inline, at low cost.
- **Revisit when:** A better audio model appears, or Azure's phoneme output proves too coarse for the flagged sound list.

### D-030 Unscripted tasks transcribe first
- **Decision:** Echo Chamber and Clear Voice Reading have known text, so the prompt is the reference for pronunciation. The other six tasks are unscripted. For those, Azure speech-to-text runs first and the transcript becomes the pronunciation reference.
- **Why:** Azure's pronunciation assessment needs reference text. Transcript-as-reference measures how well the spoken words match the sounds the engine expects. It does not measure intelligibility against a target, which is weaker.
- **Cost:** Two Azure calls for unscripted answers.
- **Limit:** Accuracy on unscripted answers is lower than on scripted ones. The UI should not present the two as equally precise.

### D-031 Cost per attempt (estimates, to verify)
- **Decision:** Rates are in `src/lib/speech/scoring.ts` (`COST_RATES`) and stored per attempt in `speaking_scores.cost_micro_usd`.
  - Azure pronunciation: about $1 per audio hour (unverified: the Microsoft Q&A thread and the price page would not render).
  - Gemini 2.5 Flash audio input: about $1 per million tokens, at 32 tokens per second of audio (unverified: secondary sources).
  - Gemini text: about $0.30 per million input and $2.50 per million output (unverified).
- **Estimate:** A 30-second answer is about **$0.011 (roughly ₹0.9)**, mostly the pronunciation call. Monthly AI cost per learner depends on usage (see the final report).
- **Action:** Confirm current rates on the Azure and Google pricing pages before the first paid plan launches. Update `COST_RATES`. The tests will check the arithmetic.

### D-032 Scoring formula
- **Decision:**
  - Overall = 0.30 clarity + 0.20 fluency + 0.15 rhythm and stress + 0.15 grammar + 0.10 vocabulary + 0.10 relevance. Confidence is shown but not in the overall.
  - Clarity = 85% engine accuracy + 15% completeness, minus penalties for issues that hurt understanding (v/w, z/j, s/sh, vowel length, added vowels).
  - Standard mode penalises only understanding issues. Strict mode also penalises other accent differences and stress errors, at a higher weight.
  - Bands: developing below 50, competent 50–69, proficient 70–84, advanced 85 and above.
- **Why:** The brief asks for clarity over accent, with flags only where understanding suffers. Weights are a first proposal, to be checked against human examiner ratings before launch (a calibration task, not done here).

### D-033 Storage and the 16 kHz WAV upload
- **Decision:** The browser converts each recording to 16 kHz mono 16-bit WAV (see D-018), uploads it to `speaking-audio/<uid>/<uuid>.wav`, and then calls `submitAttemptAction`. The server checks the path belongs to the learner, checks size and the WAV header, then scores.
- **Limit:** Serverless time limits. A scored attempt makes two or three provider calls and can take 10 to 20 seconds. Long answers may need a queue. Noted for the deploy phase.

### D-034 Daily free-tier cap
- **Decision:** Free learners get 5 scored attempts per India calendar day (`FREE_DAILY_SPEAKING_ATTEMPTS`), lowered from 15 in Phase 9 (D-059) because each attempt costs real money. The cap is checked against attempts in the learner's own data (RLS). Plans can raise it (Phase 9).
- **Why:** Engine calls cost money. Without a cap, a free account can spend without limit.

### D-035 Model answers and listening
- **Decision:** Listening prompts and model answers are read by the device's speech synthesis (free, offline on most phones). Model answers come from the judge. Mock mode returns a placeholder labelled as demo.
- **Why:** Human-recorded model answers are a content cost. A pre-recorded answer per question can replace this later without changing the UI.

## Phase 5: leaderboards, dashboard, progress guarantee

### D-036 Progress guarantee rule
- **Decision:** Eligible when the learner practised on at least 5 distinct India-calendar days in each of the last 4 weeks, has at least 3 real (non-mock) scored answers in both the first and the latest week, and the latest week's average is less than 2 points above the first week's average. An eligible learner can file one pending claim at a time. An admin approves or rejects it (Phase 10).
- **Why:** The brief asks for "no rise in Speaking Score", which needs a definition. Averages over whole weeks avoid one lucky answer deciding the outcome. Requiring real scores stops demo data from creating claims.
- **Risk:** Learners can practise many short answers to meet the day count. That is intended (daily habit is the point). The claim still needs admin approval.
- **Revisit when:** Real score data shows the 2-point threshold is too tight or too loose.

### D-037 Leaderboards
- **Decision:** Per-question boards rank each learner's best score, ties broken by fewer attempts. Overall boards average each learner's best score per question, and need 3 questions in the window. Windows are all-time, 30 days and 7 days. Both are database functions (D-014). Minors appear as "Young learner" (D-011).
- **Why:** "Best score" rewards effort on one question. The overall average needs several questions so it cannot be gamed by one lucky answer.
- **Limit:** The overall board is computed on each request. At large volumes it needs a materialised view refreshed on a schedule. That is not needed yet.

### D-038 Dates on the dashboard
- **Decision:** Streaks, weeks and practice days use India time. Session times show in IST (`Asia/Kolkata`).

## Phase 6: live sessions

### D-039 Webinars and bookable sessions are different things
- **Decision:** Webinars are free, in English, with one communication skill each, led by one team member. Registration is a simple row (`webinar_registrations`). Group sessions (up to 12) and personalised sessions (up to 3) are paid, booked per seat. A paid booking is created only by the server after payment (D-016).
- **Why:** The brief separates free webinars from paid sessions. Keeping them apart in the schema avoids paid seats appearing in free listings.

### D-040 Minors and live sessions
- **Decision:** A minor can register for a webinar only after guardian consent is verified. This is enforced in the `webinar_registrations` insert policy and again in the server action.
- **Why:** Live sessions include a visible video call and chat. They are not in the minor's pre-consent feature set (D-011).

### D-041 Times and the team calendar
- **Decision:** Every time on the site is India Standard Time (`Asia/Kolkata`), with the zone shown. The team calendar takes wall-clock IST input and converts to UTC on save. Slots must be published at least 60 minutes ahead. Durations are 30 to 120 minutes. Capacity is fixed at 12 (group) or 3 (personalised).
- **Why:** The audience is in India. Converting once at the input point avoids daylight-saving and offset mistakes that hit users in other zones.

### D-042 Reminders
- **Decision:** `/api/cron/reminders` runs under `CRON_SECRET` and writes an in-app notification for each registrant of a webinar starting within an hour. The `reminder_sent_at` column stops repeats. Web Push is added with notifications in Phase 7.
- **Needs input:** A Vercel Cron schedule (added with deployment), and the `CRON_SECRET` value.

### D-043 Recordings
- **Decision:** Recordings are links (`recording_url`), usually hosted on Google Drive or YouTube (unlisted). The site does not host video.
- **Why:** Video hosting costs and bandwidth on cheap plans are a poor fit for this product.

## Phase 7: community, messaging, notifications, sharing, AI helper

### D-044 Social writes obey the same rules everywhere
- **Decision:** Posts, comments, messages and reports go through the same checks: the minor rules (D-011), blocks, the automatic content filter, and rate limits (D-017). These run in the database, so the app and any other client get the same result.
- **Why:** Checks in the UI alone are easy to bypass.

### D-045 Feed visibility
- **Decision:** Posts are visible to others when public, not hidden, not deleted, not blocked either way, and the author's profile is public. Friends-only posts go to friends. Minors' posts are always friends-only.
- **Limit:** There is no "followers" feed yet. Following is stored and shown as a count only.

### D-046 Messaging
- **Decision:** DMs open through `open_dm()`. Group chats open through `create_group()`, which checks every pair (up to 12 people). Messages stream through Supabase Realtime, and RLS applies to each event. The client sends through the normal insert path, so the database trigger checks membership and rules.
- **Why:** The brief asks for DMs and group chats. The pairwise check is the only way to stop a minor from being added to a group with a stranger.

### D-047 Notifications and Web Push
- **Decision:** In-app notifications are always written. Web Push goes to each subscription when VAPID keys are set. Push is requested only after the learner taps a button (never on page load). Subscriptions that return 404 or 410 are deleted.
- **Needs input:** VAPID keys (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).
- **Limit:** iOS sends web push only to web apps added to the Home Screen. The UI says so.

### D-048 Score cards are generated on demand
- **Decision:** A score card is a row in `score_cards` that points at a scored attempt. The PNG (1080 × 1080) is drawn by `next/og` at request time. No image is stored. The image is visible to the owner, or to anyone who can see a post that carries the card.
- **Why:** Stored images would need storage, cleanup and a privacy review. Generating from the score keeps the card in sync with the data.
- **Instagram:** Instagram has no web share intent. The UI downloads the card and asks the learner to post it in the app.

### D-049 Share links
- **Decision:** WhatsApp, Facebook, LinkedIn and X use their public share URLs. The device share sheet is used where available. Each share is recorded in `post_shares`.
- **Why:** These need no API keys or app registration.

### D-050 AI English helper
- **Decision:** `/api/assistant` calls the Anthropic Messages API (default model `claude-haiku-5-5`, set by env). It has a 30-message daily cap per learner, a 500-character input cap and short replies. It is limited to English help and asks the model never to collect personal data. The conversation is stored per learner (`assistant_messages`).
- **Why:** Haiku is the cheapest current Claude model with enough quality for short English help. A reply costs well under a tenth of a rupee at these caps. The system prompt is a first safeguard and is not a substitute for moderation. Crisis wording is handled in the prompt.
- **Needs input:** `ANTHROPIC_API_KEY`. Without one the page says the helper is not available.

### D-051 Reporting and blocking
- **Decision:** Reports can be filed on posts, comments, profiles and messages (reasons: harassment, sexual content, spam, hate, self-harm, scam, privacy, other). Blocking removes friendship and follows, and stops messages and profile views in both directions.
- **Review:** Staff review the queue in the admin panel (Phase 10).

## Phase 8: safety, legal and privacy

### D-052 Automatic filter is empty by design
- **Decision:** `blocked_terms` ships empty (`supabase/seed/003_safety_terms.sql`). Admins add terms after review. Each term is `reject` (refused) or `hide` (posted, hidden, and a report is opened automatically).
- **Why:** A term list written by one team will miss Hindi, Bengali, Tamil and the other languages, and may over-block ordinary words. Native-speaker moderators must own the list. A starter list here would look finished when it is not.
- **Needs input:** Moderator review of the starter list in each supported language.

### D-053 Moderation actions are logged
- **Decision:** Every hide, restore, delete, warn or dismissal is written to `moderation_actions` with the actor and an optional note, and the report is closed with who handled it. Staff can read and write these rows. Learners cannot.
- **Why:** Under DPDP and the platform's own duties, the team has to show what it did and why.

### D-054 Legal pages are drafts
- **Decision:** Privacy, terms, refund and grievance pages are published as drafts, with a visible banner, and bracketed items to confirm. The grievance officer's name comes from `GRIEVANCE_OFFICER_NAME`. Until it is set, the page shows a placeholder.
- **Why:** The brief asks for drafts marked for legal review. These are not legal advice, and they must not be presented as final.
- **Needs input:** Counsel review, a named grievance officer, retention periods, refund windows, and governing law.

### D-055 Right of access and erasure
- **Decision:** `/api/account/export` returns the learner's own data as JSON, and it does not include speaking recordings (those stay in storage and can be requested). Account deletion anonymises the profile and removes the login (D-022).
- **Why:** These are the two rights the product can offer now without a manual process.

### D-056 Minors: summary of safeguards
- **Decision:** Under 18 (ages 13 to 17): guardian consent before community, messages and live sessions; private profile; friends-only posts; messaging friends only; "Young learner" on leaderboards; no targeted ads and no tracking. Speaking, lessons and the leaderboard are open without consent.
- **Why:** This follows the brief and D-011. It is listed in one place for the legal review.

### D-057 No advertising or behavioural tracking
- **Decision:** The site has no ad pixels and no third-party analytics. Error reporting (Sentry) is planned for Phase 11 and will not collect personal data beyond what is needed to debug.

## Phase 9: payments (Cashfree sandbox), pricing, GST invoices

### D-058 GST on inclusive prices
- **Decision:** Every price is GST-inclusive at 18% (`GST_RATE_PERCENT`). Taxable value is `round(total / 1.18)`, and the tax is the rest. Same state code as the supplier gives CGST and SGST (each half, the odd paisa to SGST). A different state gives IGST. Money is integer paise throughout.
- **Why:** Learners see one price with no surprise tax. The split is computed from the supplier and place-of-supply state codes that the invoice records.
- **Needs confirmation by a chartered accountant:** the SAC code (`SAC_CODE`, placeholder `999293`), the rate for this kind of online coaching, the supplier state code (`SUPPLIER_STATE_CODE`, must be set before any invoice is issued), and whether any exemption applies to the programme.

### D-059 Pricing (INR, GST-inclusive)
- **Decision:**

  | Item | Price | Why |
  |---|---|---|
  | Free | ₹0 | Free courses, 5 speaking attempts a day, community, webinars. Enough to build a habit and to see the value. |
  | SpeakEng Plus (monthly) | ₹199 / month | Under the price of a meal out, so students and job seekers can pay from their own money. Caps are 20 attempts a day and 150 in any rolling 30 days. At 150 a month the speech and AI cost is about ₹135 (at about ₹0.9 an attempt, D-031), which leaves a thin margin. Heavy users are the point to watch. |
  | 12-week programme | ₹1,499 one time | Works out to about ₹125 a month, a visible saving over Plus. Gives 84 days of Plus, which is the period the progress guarantee measures. |
  | Group session seat | ₹299 per learner | Up to 12 learners, so the coach earns ₹3,588 a session at full capacity. |
  | Personalised seat (shared) | ₹699 per learner | Up to 3 learners, so ₹2,097 at full capacity. |
  | Personalised session (solo) | ₹1,199 | Higher fee for the whole slot, as the brief asks. |

- **Storage:** Prices live in `plans` and `session_prices` (seed `004_pricing.sql`). Admins change them without a deploy. An order always uses the price at purchase time, stored on the order.
- **Revisit when:** Real conversion and cost data are in. Pricing is a business decision for the owner.

### D-060 Cashfree: sandbox only, with a hard guard
- **Decision:** `CASHFREE_ENV` defaults to `sandbox`. Production is refused unless `ALLOW_LIVE_PAYMENTS=true` as well. Keys are dummy until test keys are issued. Orders are created with a server-side price. The browser never sends an amount. Order status is confirmed with Cashfree's API before any order is marked paid.
- **Webhook:** The signature is `base64(HMAC-SHA256(timestamp + rawBody, secret))`, checked in constant time. Timestamps more than 5 minutes away are rejected. Each event is stored once (unique key). Fulfilment is idempotent.
- **Amount check:** The amount Cashfree reports must match the order total to the paisa, or the order is not fulfilled.
- **Limit:** The webhook signing secret is taken from `CASHFREE_WEBHOOK_SECRET`, or falls back to the secret key. Confirm the exact method against Cashfree's current webhook documentation when test keys arrive. The tests cover the scheme as described, not a live Cashfree signature.

### D-061 Fulfilment and refunds
- **Decision:** A verified payment creates a subscription (plan) or a booking (session), then an invoice. A session whose seat has filled, or whose slot has closed, while the learner was paying is not booked. It is marked `failed` with `refund_required`, and an audit entry is written. Refunds are manual for now.
- **Why:** The payment provider takes the money. The app cannot automatically refund inside this phase without a tested refund flow. Flagging it is safer than a silent failure.
- **Needs input:** A refund process owned by the team, and a test of Cashfree's refund API.

### D-062 Entitlements and invoices
- **Decision:** Access is computed from active subscriptions (`entitlementFrom()`). Free: 5 speaking attempts a day, no strict mode, free courses only. Plus and programme: 20 attempts a day and 150 in any rolling 30 days, strict mode, all courses. Invoices are numbered `SE/<FY>/<6 digits>` from a database sequence (`nextval_invoice_seq`, service role only) and shown at `/invoices/[id]`.
- **Why:** Entitlements in one function keep the limits in sync across speaking, lessons and the billing page. The financial year follows the Indian April to March cycle.

### D-063 Coupons
- **Decision:** Percentage or flat discounts. Checked for active status, validity window, usage cap, and item scope. A flat discount cannot exceed the subtotal. Codes are upper-cased and stored in upper case. Coupons are not readable by learners, so codes cannot be listed.
- **Why:** Public code lists invite abuse.

### D-064 Usage caps were corrected in Phase 9
- **What changed:** The first draft set Plus at 60 attempts a day and free at 15. At about one US cent per scored answer, a Plus learner at that cap could cost about ₹55 a day against a ₹199 monthly price. That is a loss. Free at 15 a day was also an open-ended cost for unpaid accounts.
- **Now:** Free 5 a day. Plus and programme 20 a day, and 150 in any rolling 30 days (enforced in `speak/actions.ts`).
- **Still open:** The margin on Plus is thin at the monthly ceiling. Real cost data from the first month should decide the ceiling and the price.

## Phase 10: admin panel

### D-065 One guard, one audit trail
- **Decision:** Every admin screen and every admin server action checks the role (`requireArea`) and writes an `audit_log` row. Admin reads use the service role after the check, because the admin screens need cross-learner views that RLS would hide. Areas: analytics, users, content, live and team, payments, guarantee (admins only); scoring review and moderation (admins and moderators).
- **Why:** A single place to check permissions is easier to audit than checks scattered across pages. The permission table is tested.
- **Risk:** A bug in an admin action runs with full database rights. Each action therefore re-checks the role, and the reads are limited to what the screen needs.

### D-066 Free months through guarantee approval
- **Decision:** Approving a claim creates a 30-day Plus subscription with no order and no payment. The audit log records who approved it.
- **Why:** Matches the brief. Without an order there is no invoice, which is right for a gift. Finance should still be told about these in the monthly reconciliation.

### D-067 Prices are changed in the admin panel
- **Decision:** Plan and session prices are edited in rupees and stored in paise. Changing a price affects new orders only. Existing orders keep the price they were created with.
- **Why:** Price changes must not change what a learner already agreed to pay.

### D-068 Refunds stay manual
- **Decision:** When a paid booking cannot be fulfilled (the seat filled or the slot closed during payment), the order is marked `failed` with `refund_required`. The payments page shows these as a banner. Refunds are made by hand in Cashfree.
- **Why:** See D-061. An automated refund flow needs its own test pass against the live refund API.

## Phase 11: quality, error tracking, deployment readiness

### D-069 Tests
- **Decision:** Vitest for unit and adapter tests (scoring, GST, coupons, entitlements, guarantee, LMS progress, live rules, WAV, Cashfree signatures, admin permissions). PGlite for database tests (RLS, triggers, RPC functions, seeds, group rules, notifications). 185 tests at this phase.
- **Gap:** No browser end-to-end tests yet. The recorder, checkout and realtime thread need Playwright tests against a running Supabase. Recommended next step.

### D-070 Lighthouse (mobile emulation, production build, local)
- **Result:** Home 94 performance, 100 accessibility, 100 best practices, 91 SEO. Sign-in 95 / 100 / 100 / 91. LCP about 2.4 to 2.7 s.
- **SEO 91:** Lighthouse reports "no meta description" on these pages even though the description is present in the HTML. This is a measurement quirk to check on the deployed site, not a missing tag. The score clears 90.
- **Limit:** Measured against the local build with no database. Pages that query Supabase may be slower on a real network.

### D-071 Error tracking
- **Decision:** Sentry via `instrumentation.ts` and `instrumentation-client.ts`. Off unless `NEXT_PUBLIC_SENTRY_DSN` is set. `beforeSend` strips request bodies, cookies and authorization headers, so learners' answers and messages never reach error tracking. Error pages (`error.tsx`, `global-error.tsx`) report the error.
- **Not done:** Source-map upload. The Next.js wrapper from `@sentry/nextjs` does not load in this config, so I removed it. Add the build plugin with `SENTRY_AUTH_TOKEN` when the Sentry project exists (D-072).

### D-072 Source maps
- **Decision:** Source maps are not uploaded. Stack traces are readable from the server build but less clear in Sentry. Fix at deployment.

### D-073 Cron
- **Decision:** `vercel.json` schedules `/api/cron/reminders` once a day (03:00 UTC). The first deployment failed on the Hobby plan, which allows only daily cron. Hourly reminders need the Pro plan. The README covers the change.
- **Effect:** Webinar reminders go out a day ahead and not an hour before, until the owner upgrades or moves reminders to a different scheduler.

### D-074 Deployment status
- **Not done here:** Vercel deployment. The sandbox has no Vercel token or CLI, and the network does not allow Vercel's API. The Supabase connection is available, but both existing projects belong to other work and were left untouched (D-007).

## Domain and logo update

### D-075 Domain is speakeng.fun
- **Decision:** The site's domain is `speakeng.fun` (the owner's registration). Every reference, including the default site URL, the auth redirect guidance, the email sender, the score card footer and the README, now uses it. The earlier `speakeng.pro` references in this log are superseded.
- **Action for owner:** Add DNS records at the registrar that holds speakeng.fun, using the values Vercel shows on the project's Domains page.

### D-076 Logo is the owner's supplied artwork
- **Decision:** `public/brand/logo.png` (512 px) replaces the placeholder SVG. PWA icons (192, 512 and maskable 512) are generated from it. The placeholder SVG and its render script are removed.
- **Note:** The supplied artwork has a white background. The icons use a white background too, so the maskable icon has a safe margin.

### D-077 Product renamed to SpeakEng
- **Decision:** The product name is SpeakEng and the website is speakeng.fun. The code, UI strings, docs and emails use these names. The short code prefix moved from TE to SE for certificate codes (`SE-`), invoice numbers (`SE/<FY>/...`) and payment order IDs (`SE_...`). The cookie is now `speakeng_locale`.
- **Why:** The owner asked for SpeakEng everywhere.
- **Not renamed:** The Vercel project and GitHub repository names still say `talkeng`. Changing them is a separate step.

## Google Play app

### D-078 Play app is a Trusted Web Activity
- **Decision:** The Android app on Google Play opens speakeng.fun full screen through a Trusted Web Activity, built with PWABuilder (or Bubblewrap). Package id `fun.speakeng.app`. It opens `/?source=twa`.
- **Digital Asset Links:** `/.well-known/assetlinks.json` is served from `ANDROID_PACKAGE_NAME` and `ANDROID_CERT_SHA256` (comma-separated). Add both the upload key and the Play app signing key fingerprints, or the app shows a browser address bar.

### D-079 No purchases inside the Play app
- **Decision:** Google Play's payments policy requires Play Billing for digital plans and does not allow pointing learners to another way to pay. Inside the Play app, elements marked `data-web-only` (plans, checkout, seat booking, "See plans" links) are hidden and a short note (`data-app-only`) is shown. Detection: `?source=twa` or an `android-app://` referrer, kept in sessionStorage so the normal website is not affected. Learners who paid on the website keep their access when they sign in.
- **Later:** Selling inside the app needs Play Billing (Digital Goods API), optionally with India's alternative billing alongside it.

### D-080 Account deletion
- **Decision:** `/legal/delete-account` is a public page for Play's account deletion link. Deleting an account now also removes speaking recordings from storage and the attempts rows (scores and shares cascade).
