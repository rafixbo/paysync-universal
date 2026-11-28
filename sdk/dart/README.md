# PaySync Dart SDK (Flutter)

Publishable-key client — **read-only**. Safe to embed in a Flutter app.

## Install

```yaml
# pubspec.yaml
dependencies:
  paysync:
    path: ./sdk/dart
  flutter_secure_storage: ^9.0.0
```

## Store the key securely (never hardcode it)

```dart
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
const _storage = FlutterSecureStorage();
// On first run, save the pk_live_... key from your PaySync dashboard:
await _storage.write(key: 'paysync_pk', value: 'pk_live_...');
// Later:
final pk = await _storage.read(key: 'paysync_pk');
```

## Use

```dart
import 'package:paysync/paysync.dart';

final client = PaySyncClient(
  publishableKey: pk, // pk_live_... ONLY — never sk_live_...
  baseUrl: 'https://your-paysync.vercel.app', // https only
);

// 1. Verify a payment the customer claims to have made:
final res = await client.verifyPayment(
  senderNumber: '01712345678',
  trxId: '9AB1234567',
  amount: '500.00',
  method: 'bkash',
);
if (res['matched'] == true) { /* paid — show success */ }

// 2. Check a payment link's status:
final link = await client.getPaymentLinkStatus('link-id');
print(link['link']['status']); // active | paid | expired | ...

// 3. Live events (auto-reconnects):
client.events().listen((e) {
  if (e['event'] == 'payment.verified') { /* refresh UI instantly */ }
});
```

## Security

- `pk_live_...` can only read: verify-payment, link status, formats, events.
  It cannot ingest transactions or create links — the server returns
  `403 SCOPE_FORBIDDEN` if you try.
- Never put `sk_live_...` in an app. It lives on your server only.
- The SDK never logs the key. `baseUrl` must be `https` (localhost http
  allowed for dev only).
- Certificate pinning (opt-in): pin your PaySync domain in `HttpClient`
  via `badCertificateCallback` / a pinned `SecurityContext` — see
  `/docs/security` on the site for a snippet. Pinning is opt-in, not forced.
- This SDK does not make your app unhackable: a rooted device or a modified
  APK can still read the pk key — but a pk key is harmless by design, because
  it is read-only. Protect your server with the secret key + replay
  signatures + IP allowlist instead.
