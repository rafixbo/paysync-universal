# PaySync — Universal Payment-SMS Verification

Verify bKash, Nagad, Rocket — and any payment method you add — by SMS.
No merchant account, no official payment API. Any user can sign up; the
admin adds methods and SMS formats from the UI. Inspired by the MIT-licensed
`zenjahid/bKash-Sync` (personal, single-user, bKash-only); PaySync is the
universal, multi-user, multi-method version with the original's flaws fixed.

## What it does

- **Android companion app** captures incoming payment SMS, parses amount /
  sender / TrxID / balance, syncs to PaySync. Formats are fetched dynamically
  from `GET /api/v1/formats` — new methods work without an app update.
- **Your site verifies** a payment with `GET /api/v1/verify-payment?senderNumber=…&trxId=…&amount=…&method=…` → `{matched, transaction}`.
- **Payment links** (`/pay/<id>`) — 6 types: ONE_TIME, DONATION, SUBSCRIPTION,
  INVOICE, PRODUCT, FLEXIBLE. Any site can use them without writing code.
- **Webhooks** — signed callbacks (`payment.received`, `payment.verified`,
  `payment.duplicate`, `payment.failed`, `kyc.approved`, `kyc.rejected`)
  with HMAC signatures, retries (1m/5m/15m/1h/4h, max 5) and a delivery log.
- **KYC gate (mandatory)** — sign up → submit KYC (full name, phone, NID
  number, date of birth, address) → admin approves → API keys activate.
  Until approval, all `/api/v1/*` calls return `403 KYC_NOT_APPROVED`, and
  link/webhook creation is blocked. First registered user is admin
  (auto-approved, KYC-exempt). NID is stored as text and never logged.
- **Scoped keys** — `pk_live_…` (publishable, read-only, app-safe) and
  `sk_live_…` (secret, server-only, full scope). Both stored as SHA-256
  hashes, shown once, rotatable/revocable separately.
- **Instant** — SSE stream `GET /api/v1/events` (auto-reconnect +
  `lastEventId` in the Dart/Kotlin SDKs) plus webhooks for servers.
- **SDKs** — `sdk/dart/` (Flutter) and `sdk/kotlin/` (Android, OkHttp +
  coroutines Flow), publishable-key only, https-only, never log the key.

## Fixes vs the original bKash-Sync

1. **Server-side re-parse** — the server re-parses `rawSms` with the
   admin-configured formats and rejects client-parsed amount/TrxID that
   disagree. Client values are never trusted alone.
2. **Hashed API keys** — SHA-256 hashes only; full key shown once. Scoped
   pk/sk keys; publishable keys can never ingest or create links.
3. **Pagination** — `page`/`limit` on dashboard lists, `cursor` on
   `GET /api/v1/transactions`.
4. **Rate limiting** — 60/min ingest, 120/min verify, pk keys capped 30/min,
   429 + `Retry-After`; bad-auth lock after 20 failed attempts in 10 min.
5. **Multi-method + dynamic formats** — no hardcoded bKash-only parser;
   admin adds methods/formats from the UI.
6. **No hardcoded encryption key/IV** — webhook secrets are AES-256-GCM
   encrypted with a key derived from `JWT_SECRET` (env).

## Run locally

```bash
cp .env.example .env.local   # set JWT_SECRET (long random string)
npm install
npm run dev                  # http://localhost:3000
```

First account registered becomes the admin. Data lives in `data/db.json`
(gitignored). Set `BLOB_READ_WRITE_TOKEN` for Vercel Blob persistence.

## Deploy to Vercel

1. Push this folder to a Git repo and import it in Vercel (framework: Next.js).
2. Set env vars: `JWT_SECRET` (required), `ADMIN_EMAIL` (optional),
   `BLOB_READ_WRITE_TOKEN` (recommended — create a Blob store in Vercel),
   `CRON_SECRET` (for webhook retries), `NEXT_PUBLIC_APP_URL` (your domain).
3. Deploy. No Vercel Cron is used (Hobby allows cron at most once a day).
   Webhook retries run from a free external scheduler instead — e.g.
   cron-job.org, every 5 minutes, GET
   `https://<your-domain>/api/cron/webhook-retries?secret=<CRON_SECRET>`.

## Integrate in 5 minutes

1. Sign up, submit KYC, get approved. Generate `sk_live_…` (server) and
   `pk_live_…` (app).
2. Create a link: `POST /api/v1/payment-links` (secret key) → `/pay/<id>`.
3. Redirect the customer to `/pay/<id>`; they pay and enter sender + TrxID.
4. PaySync verifies, POSTs a webhook to your callback URL, and redirects to
   your `successUrl` with `?status=success&payment_id=&trx_id=&amount=`.
5. **Never trust redirect params alone** — re-verify server-side with
   `GET /api/v1/verify-payment` before delivering the order.

See `/docs` on the site for the full API reference, webhook signature
snippets (Node + PHP), and the 6 link types. See `/docs/security` for
attack protection (replay HMAC, pinning, key theft, tamper) and what PaySync
honestly does *not* stop. See `/sdk` for the Dart + Kotlin SDKs.

## How an admin adds a method / format (worked example)

1. Admin → **Payment Methods** → Add: slug `upay`, name `Upay`, colour
   `#00A859`, sender hints `Upay, 16268`.
2. Admin → **Message Formats** → Add: method `upay`, name
   `Upay — money received`, sender contains `Upay`, body contains
   `You have received Tk`, regex
   `You have received Tk\s*(?<amount>[\d,]+(?:\.\d{1,2})?)\s*from\s*(?<sender>01[3-9]\d{8})[\s\S]*?TrxID\s*:?\s*(?<trxId>[A-Za-z0-9]+)`,
   example SMS `You have received Tk 200.00 from 01612345678. TrxID UPAY123456.`
3. Click **Test with example SMS** — the parser tester must return the parsed
   amount/sender/TrxID. The Android app picks the format up from
   `GET /api/v1/formats` on its next fetch — no app update needed.

## API at a glance

| Endpoint | Key | Notes |
|---|---|---|
| `POST /api/v1/verify` | pk or sk | key + phone check |
| `POST /api/v1/transactions` | sk only | ingest, server re-parse, dedupe |
| `POST /api/v1/synctransaction` | sk only | delta sync |
| `GET /api/v1/transactions` | pk or sk | cursor pagination |
| `GET /api/v1/verify-payment` | pk or sk | `{matched, transaction}` |
| `GET /api/v1/formats` | none | methods + formats, no user data |
| `GET /api/v1/events` | pk or sk | SSE live events |
| `POST/GET /api/v1/payment-links` | sk POST / pk-or-sk GET | 6 link types |

## Security notes

- `sk_live_…` in an app/APK **will** be stolen — keep it on your server.
- Webhook secrets and secret keys are AES-256-GCM encrypted at rest (key
  derived from `JWT_SECRET`); set a strong `JWT_SECRET` in production.
- PaySync verification is strong evidence, not bank-grade proof: a rooted
  phone can fake SMS. For high-value sales, confirm the money in your
  bKash/Nagad app too.
- **Regex confidence:** the seeded bKash format matches real bKash
  received-money SMS wording closely. The Nagad and Rocket formats are
  plausible received-money formats — verify them against a real SMS and edit
  the regex in Admin if the wording differs. The parser tester in the
  dashboard checks any SMS against any format before you rely on it.
