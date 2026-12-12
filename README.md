# NEXORA AI

A website audit tool built for **Rabeeb Codes Technologies** (hiring assessment).

A visitor enters a public URL. NEXORA AI runs **Google PageSpeed Insights** (mobile + desktop), shows the real scores and findings, adds **AI recommendations grounded only in those findings** (High / Medium / Low), and offers a **branded PDF report**. Visitors can request a follow-up, which creates a **lead**. A protected **admin area** lists audits and leads, tracks lead status and notes, shows simple analytics, and builds an editable **proposal** that exports to a branded PDF with prices labelled as estimates.

- **Live URL:** _add after deploying to Vercel_
- **Walkthrough video:** _add link_
- **Sample PDFs:** [`docs/sample-audit-report.pdf`](docs/sample-audit-report.pdf), [`docs/sample-proposal.pdf`](docs/sample-proposal.pdf)

---

## Features

**Visitor**
- ✅ Responsive landing page (hero, how it works, what we check, trust and data use, footer)
- ✅ URL form with a client-side check, staged progress text, a spinner, and friendly errors with "Try again"
- ✅ Strict server-side URL validation with SSRF protection
- ✅ Mobile and desktop results in tabs: 4 score cards ("Not available" when PageSpeed doesn't return a category, never 0), core metrics (LCP, CLS, TBT, FCP, Speed Index), findings grouped by category with a severity badge "based on Lighthouse score"
- ✅ A separate panel labelled **"AI-generated interpretation"**: summary, High/Medium/Low recommendations, each linked to the measured findings it is based on, plus a Retry button on failure
- ✅ Branded PDF report download
- ✅ "Request a follow-up" form with a consent checkbox (creates or updates the lead)
- ✅ Partial-result banner with a re-run option when only one strategy succeeds

**Admin**
- ✅ JWT session login (httpOnly cookie), logout, roles (ADMIN / MEMBER)
- ✅ Dashboard: total audits, audits in the last 7 days, new leads, total leads, count per status (bar chart), latest 5 leads
- ✅ Leads list: filter by status, search by name/email/business/URL, 20 per page
- ✅ Audits list: every audit, mobile performance and SEO scores, link to full results
- ✅ Lead detail: contact details, audit summary, top findings, AI summary, status dropdown, notes timeline, assign dropdown (ADMIN only), delete (ADMIN only), proposals list
- ✅ Proposal builder: pick findings (high severity pre-ticked) → draft from a fixed service template → edit every field (services rows can be added and removed) → save / mark final → branded proposal PDF with estimate disclaimers. The lead moves to "Proposal Sent" only after an explicit confirmation checkbox.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Frontend + backend | Next.js 16 (App Router), TypeScript | One project; server routes keep keys hidden; one-click Vercel deploys |
| Styling | Tailwind CSS v4 | Fast, responsive, consistent brand colour (`#0F766E`) |
| Database | PostgreSQL (Neon) + Prisma 6 | Typed queries; `schema.prisma` doubles as schema documentation |
| Validation | zod | The same rules for every API input |
| Auth | bcryptjs + jose (HS256 JWT in an httpOnly cookie) | Simple, explainable, no third-party login |
| Audit source | Google PageSpeed Insights API v5 | Real, attributable measurements |
| AI | Configurable: Groq, Anthropic (Claude), Google Gemini or OpenAI | Grounded summaries; the provider is switched with one env var |
| PDF | @react-pdf/renderer | PDFs built from React components on the server |
| Hosting | Vercel | Free tier, automatic deploys from GitHub |

## Architecture

```
Browser ──► Next.js (Vercel)
             ├─ Pages (server components)  /, /audit/[id], /admin/*
             ├─ proxy.ts  (layer-1 guard for /admin and /api/admin)
             └─ Route handlers  /api/*
                   ├─► Google PageSpeed Insights API  (audit)
                   ├─► LLM API: Groq / Anthropic / Gemini / OpenAI  (recommendations)
                   └─► PostgreSQL on Neon via Prisma  (audits, leads, notes, proposals, users)
```

**Audit request flow**
1. `POST /api/audit` validates the body with zod and checks the rate limit (5 audits per IP hash per 10 minutes).
2. `validatePublicUrl()` normalizes the URL and blocks private, reserved and internal targets (including after a DNS lookup).
3. An `Audit` row is created as `PENDING`, and PageSpeed runs **mobile and desktop in parallel** (`Promise.allSettled`, 55-second timeout each).
4. Each result is **normalized** into a compact shape (scores, metrics, findings with derived severity) and saved. Status is `COMPLETED`, `PARTIAL` or `FAILED` with an error code.
5. The results page renders the measured data first, then calls `POST /api/audit/[id]/recommendations`, which is cached after the first success.

Key files: `src/lib/url-guard.ts`, `src/lib/pagespeed.ts`, `src/lib/ai.ts`, `src/lib/auth.ts`, `src/proxy.ts`, `src/pdf/*`.

## Setup

```bash
git clone <repo-url> nexora-ai && cd nexora-ai
npm install                      # also runs prisma generate
cp .env.example .env             # fill in real values (Prisma CLI and Next.js both read .env)
npx prisma migrate deploy        # or: npx prisma migrate dev  (local development)
npx prisma db seed               # creates the ADMIN user and a MEMBER "Sales Team" user
npm run dev                      # http://localhost:3000   admin: /admin/login
```

Other scripts: `npm test` (URL guard unit tests), `npm run lint`, `npm run typecheck`, `npm run build`.

> Neon connection strings: remove `&channel_binding=require` if it's present, because Prisma's engine can't connect with it.

## Environment variables

| Name | Purpose | Where to get it |
|---|---|---|
| `DATABASE_URL` | Pooled Postgres connection used by the app | Neon dashboard → Connection string (pooled) |
| `DIRECT_URL` | Direct (non-pooled) connection used by migrations | Neon dashboard → Connection string (pooling off) |
| `PAGESPEED_API_KEY` | Google PageSpeed Insights API key | Google Cloud Console → APIs & Services → Credentials |
| `LLM_PROVIDER` | `groq`, `anthropic`, `gemini` or `openai` | — |
| `LLM_API_KEY` | API key for the chosen provider | The provider's console |
| `LLM_MODEL` | Optional model override | Defaults: groq `openai/gpt-oss-120b`, anthropic `claude-opus-5-5`, gemini `gemini-2.5-flash`, openai `gpt-4o-mini` |
| `SESSION_SECRET` | 32+ random characters; signs JWTs and salts IP hashes | `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `APP_URL` | Public site URL, used by the CSRF Origin check | e.g. `https://nexora-ai.vercel.app` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | **Seed script only** (password of 12+ characters). Don't add them to Vercel. | You choose |

## Database schema

See [`prisma/schema.prisma`](prisma/schema.prisma).

| Model | Purpose | Relations |
|---|---|---|
| `User` | Staff accounts (`ADMIN` / `MEMBER`), bcrypt password hash | has many `Note`, `Proposal`; assigned `Lead`s |
| `Audit` | URL, status, normalized `mobile` / `desktop` JSON, error code, cached AI output, `ipHash` | one optional `Lead`, many `Proposal`s |
| `Lead` | Follow-up request: name, email, business, message, consent, status | belongs to one `Audit` (unique); optional assignee; has `Note`s and `Proposal`s |
| `Note` | Internal note on a lead | belongs to `Lead` and author `User` |
| `Proposal` | Title, objectives, services JSON, deliverables, timeline, budget (Decimal), currency, selected findings, DRAFT/FINAL | belongs to `Audit`, creator `User`, optional `Lead` |
| `RateLimitEvent` | Hashed-IP events for lead and failed-login rate limiting | — |

## API endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/audit` | Public (rate-limited) | Validate URL, run PageSpeed, save, return `{ id, status }` |
| GET | `/api/audit/[id]` | Public | Saved audit (without `ipHash`) |
| POST | `/api/audit/[id]/recommendations` | Public | Generate or return cached AI recommendations |
| GET | `/api/audit/[id]/pdf` | Public | Branded audit PDF |
| POST | `/api/leads` | Public (rate-limited) | Create or update the lead for an audit |
| POST | `/api/admin/login` | Public (rate-limited) | Sign in, set the session cookie |
| POST | `/api/admin/logout` | Public | Clear the session cookie |
| GET | `/api/admin/stats` | User | Dashboard counts |
| GET | `/api/admin/leads?status=&q=&page=` | User | Leads list |
| GET / PATCH / DELETE | `/api/admin/leads/[id]` | User / User (assignment: ADMIN) / ADMIN | Lead detail, update status/assignee, delete |
| POST | `/api/admin/leads/[id]/notes` | User | Add a note (1–2,000 characters) |
| GET | `/api/admin/audits?page=` | User | Audits list |
| GET | `/api/admin/users` | User | Team members for the assign dropdown |
| POST | `/api/admin/proposals` | User | Create a draft from `{ leadId?, auditId, selectedFindingIds }` |
| GET / PATCH | `/api/admin/proposals/[id]` | User | Read or update a proposal |
| GET | `/api/admin/proposals/[id]/pdf` | User | Branded proposal PDF |

Unauthenticated admin calls return `401`. A wrong role returns `403`, and so do mutating requests from another origin.

## Security

- **SSRF guard** (`src/lib/url-guard.ts`, 27 unit tests): http/https only, max 2,048 characters, no credentials in the URL, port empty/80/443 only. Blocks `localhost`, `.local`, `.internal` and `.localhost`, and private or reserved IPv4/IPv6 ranges, including IPv4-mapped IPv6 and encodings such as `http://0x7f000001`. The hostname is resolved, and the URL is rejected if **any** address is private. PageSpeed fetches the site from Google's servers, not ours, but the guard still stops our API from being used to probe internal addresses and covers any server-side fetch added later.
- **Two auth layers:** `src/proxy.ts` redirects or rejects requests without a valid session, **and** every admin page and API handler calls `requireUser()` / `apiRequireUser()` itself, which re-verifies the JWT and reloads the user from the database. We don't rely on the proxy alone: a matcher mistake or a future route outside the matcher would otherwise be unprotected, and reloading the user makes role changes and deletions take effect immediately.
- **Session cookie:** HS256 JWT (8-hour expiry), `HttpOnly`, `Secure` in production, `SameSite=Lax`, `Path=/`.
- **CSRF:** mutating admin requests must carry an `Origin` header that matches the site.
- **Rate limits:** audits (5 per 10 minutes), leads (5 per 10 minutes) and failed logins (5 per 15 minutes) per **salted SHA-256 IP hash**. Raw IPs are never stored.
- **Validation:** every input goes through zod with length limits.
- **Safe errors:** handlers are wrapped in `safeHandler()`. The browser only receives `{ error: { code, message } }` with friendly text, and real errors are logged on the server.
- **Secrets** live only in environment variables; `src/lib/env.ts` imports `server-only`, so it can't be bundled into client code.
- **Headers:** `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy` and a Content-Security-Policy (`next.config.ts`).
- **Login:** the same "Invalid email or password" message for an unknown email or a wrong password, and a dummy bcrypt comparison so response timing doesn't reveal which accounts exist.

## Data and privacy

| Data | Why | Shared with |
|---|---|---|
| Audited URL and results | To show and report the audit | URL → Google PageSpeed Insights |
| Findings, scores and metrics (no personal data) | To write AI recommendations | The configured LLM provider (disclosed on the landing page and the AI panel) |
| Name, email, business, message (only if the visitor requests a follow-up and ticks consent) | To contact the visitor about that audit | Nobody. Never in the PDF, never sent to the AI. |
| Salted hash of the IP | Abuse prevention (rate limiting) | Nobody |

## Key technical decisions

- **Next.js monolith:** one deployable app. API keys stay in server routes, and there's no separate backend to host.
- **Normalize PageSpeed data:** we store a compact shape instead of the roughly 1 MB raw response. That keeps the UI, PDF and AI input consistent and the database small.
- **Separate AI endpoint:** measured results never wait on the AI or depend on it. The output is cached in the `Audit` row, so a refresh doesn't trigger a second (paid) call.
- **Grounding check:** the AI output is validated with zod. Finding IDs that don't exist are removed, and recommendations left with no valid links are dropped.
- **Template map for proposals, not AI:** drafts are predictable, cost nothing and are fully editable.
- **JWT in an httpOnly cookie:** stateless, explainable sessions, still checked against the database on every request.
- **`cacheComponents` disabled:** Next 16's Cache Components would require Suspense boundaries around every cookie or database read. Plain dynamic rendering is simpler to reason about for an admin app.

## Known limitations

- Rate limiting counts database rows. It's basic; Redis or Upstash would be better at scale.
- Each audit is a single PageSpeed run, so scores can vary between runs.
- No email notifications for new leads.
- The re-run on a partial result repeats both strategies instead of only the missing one.
- On the Vercel Hobby plan, functions are capped at 60 seconds. Very slow sites may hit the timeout message.
- The proposal template map is intentionally simple (one service per category).

## Credits

- [Google PageSpeed Insights / Lighthouse](https://developers.google.com/speed/docs/insights/v5/about): all scores and findings
- LLM provider (Groq by default in this deployment; Anthropic, Google Gemini and OpenAI are also supported) for the AI explanations
- Open source: Next.js, React, Tailwind CSS, Prisma, zod, jose, bcryptjs, @react-pdf/renderer
