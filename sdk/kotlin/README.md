# PaySync Kotlin SDK (Android)

Publishable-key client — **read-only**. Safe to embed in an Android app.

## Install

Copy `com/paysync/PaySyncClient.kt` into your app, or add the Gradle snippet
in `build.gradle.kts` (OkHttp + coroutines + security-crypto).

## Store the key securely (never hardcode it)

```kotlin
// EncryptedSharedPreferences — never put the key in strings.xml / BuildConfig.
val masterKey = MasterKey.Builder(context)
    .setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build()
val prefs = EncryptedSharedPreferences.create(
    context, "paysync", masterKey,
    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM)
// First run: save the pk_live_... key from your PaySync dashboard:
prefs.edit().putString("paysync_pk", "pk_live_...").apply()
val pk = prefs.getString("paysync_pk", null)!!
```

## Use

```kotlin
val client = PaySyncClient(
    publishableKey = pk, // pk_live_... ONLY — never sk_live_...
    baseUrl = "https://your-paysync.vercel.app", // https only
)

// 1. Verify a payment:
val res = client.verifyPayment("01712345678", "9AB1234567", "500.00", "bkash")
if (res.optBoolean("matched")) { /* paid */ }

// 2. Payment-link status:
val link = client.getPaymentLinkStatus("link-id")
val status = link.getJSONObject("link").getString("status")

// 3. Live events (Flow, auto-reconnect):
lifecycleScope.launch {
    client.events().collect { e ->
        if (e.optString("event") == "payment.verified") { /* refresh UI */ }
    }
}
```

## Security

- `pk_live_...` is read-only (verify, link status, formats, events). Ingest /
  link creation with it returns `403 SCOPE_FORBIDDEN`.
- Never put `sk_live_...` in an app — it lives on your server only, with
  timestamp+nonce+HMAC replay signatures on POSTs.
- The SDK never logs the key. `baseUrl` must be `https`.
- Certificate pinning is opt-in: see `CertificatePinner` in
  `PaySyncClient.defaultClient()` — add your domain's SHA-256 pin.
- Hardening the host app (R8/ProGuard obfuscation, Play Integrity, root
  checks) helps, but does not make an app unhackable. The real protection
  is the scoped key: even a stolen pk key cannot move money or fake payments,
  because the server re-parses SMS and only the secret key can ingest.
