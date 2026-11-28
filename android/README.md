# PaySync Android companion app (source only)

**Companion source — APK build is a separate step.** This folder holds a
minimal Kotlin skeleton showing how the companion app works. It is not a
complete Gradle project; wire it into your own Android project (or use the
`sdk/kotlin/` PaySyncClient for verify-only flows in any app).

## How it works

1. `SmsReceiver` listens for incoming SMS (priority 999, only when the user
   has configured endpoint + secret key + phone and passed `POST /api/v1/verify`).
2. `FormatParser` fetches `GET /api/v1/formats` and matches SMS dynamically —
   no hardcoded bKash-only parser. New methods/formats added in Admin work
   without an app update.
3. `SyncWorker` (WorkManager) batches unsent transactions (30/batch, max 8
   retries) and POSTs them to `POST /api/v1/transactions` with the **secret
   key** (`sk_live_…`) plus timestamp+nonce+HMAC replay headers.
4. `HistoricalSmsScanner` imports old inbox SMS on first setup.

## Security warning

The companion app uses the **secret key** because it ingests transactions.
That means: **do not distribute this companion APK publicly** — anyone who
extracts the key can ingest fake transactions. The companion app is for the
merchant's own phone only. Apps you give to customers should use the
publishable key (`pk_live_…`) via `sdk/kotlin/` for verify-only flows.

## Setup (in the app's Settings tab)

- Endpoint: `https://YOUR-DOMAIN/api/v1`
- Secret key: `sk_live_…` from the dashboard (server-side key)
- Phone: your account phone number (verified via `POST /api/v1/verify`)
