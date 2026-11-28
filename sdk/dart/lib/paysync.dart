// PaySync Dart SDK — publishable key ONLY (pk_live_...).
// Read-only: verify-payment, payment-link status, formats, live events.
// It can NEVER ingest transactions or create links.
// Security rules enforced here:
//  - https only: throws if baseUrl is http.
//  - the key is never printed/logged.
//  - store the key in flutter_secure_storage (see README), never in code.
//  - pk calls send a timestamp header only; no HMAC needed (read-only).
//  - events() auto-reconnects with lastEventId + backoff (Vercel caps long SSE).
import 'dart:async';
import 'dart:convert';
import 'dart:io';

class PaySyncException implements Exception {
  final String message;
  final int? statusCode;
  PaySyncException(this.message, [this.statusCode]);
  @override
  String toString() => 'PaySyncException($statusCode): $message';
}

class PaySyncClient {
  final String publishableKey;
  final String baseUrl;
  final HttpClient _http = HttpClient();

  PaySyncClient({required this.publishableKey, required this.baseUrl}) {
    final uri = Uri.parse(baseUrl);
    if (uri.scheme != 'https' && uri.host != 'localhost') {
      throw ArgumentError('PaySync baseUrl must be https (http is allowed only for localhost dev).');
    }
    if (!publishableKey.startsWith('pk_live_')) {
      throw ArgumentError('Use a publishable key (pk_live_...) in apps. Never embed a secret key (sk_live_...) — it will be stolen from the APK.');
    }
  }

  Map<String, String> get _headers => {
        'x-api-key': publishableKey,
        'X-PaySync-Timestamp': (DateTime.now().millisecondsSinceEpoch ~/ 1000).toString(),
        'Content-Type': 'application/json',
      };

  Future<Map<String, dynamic>> _get(String path, [Map<String, String>? query]) async {
    final uri = Uri.parse('$baseUrl$path').replace(queryParameters: query);
    final req = await _http.getUrl(uri);
    _headers.forEach(req.headers.set);
    final res = await req.close().timeout(const Duration(seconds: 15));
    final body = await res.transform(utf8.decoder).join();
    final json = body.isEmpty ? <String, dynamic>{} : jsonDecode(body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw PaySyncException(json['error']?.toString() ?? 'Request failed', res.statusCode);
    }
    return json;
  }

  /// Check whether a payment exists: sender + TrxID + amount (+ method).
  Future<Map<String, dynamic>> verifyPayment({
    required String senderNumber,
    required String trxId,
    required String amount,
    String? method,
  }) async {
    return _get('/api/v1/verify-payment', {
      'senderNumber': senderNumber,
      'trxId': trxId,
      'amount': amount,
      if (method != null) 'method': method,
    });
  }

  /// Status of a payment link created on the PaySync dashboard / server.
  Future<Map<String, dynamic>> getPaymentLinkStatus(String linkId) async {
    return _get('/api/v1/payment-links/$linkId');
  }

  /// Enabled payment methods + SMS formats (dynamic — no hardcoded parser).
  Future<Map<String, dynamic>> fetchFormats() async {
    return _get('/api/v1/formats');
  }

  /// Live events for this account. Auto-reconnects with lastEventId + backoff.
  /// Note: on Vercel, long SSE connections may be capped — always handle
  /// reconnects, and treat webhooks as the reliable server-side channel.
  Stream<Map<String, dynamic>> events() async* {
    var lastEventId = 0;
    var delay = const Duration(seconds: 1);
    while (true) {
      try {
        final uri = Uri.parse('$baseUrl/api/v1/events').replace(
          queryParameters: {'lastEventId': lastEventId.toString()},
        );
        final req = await _http.getUrl(uri);
        _headers.forEach(req.headers.set);
        req.headers.set('Accept', 'text/event-stream');
        final res = await req.close();
        if (res.statusCode >= 400) {
          final body = await res.transform(utf8.decoder).join();
          throw PaySyncException(body, res.statusCode);
        }
        delay = const Duration(seconds: 1);
        var dataBuffer = '';
        var eventId = 0;
        await for (final chunk in res.transform(utf8.decoder)) {
          for (final line in chunk.split('\n')) {
            if (line.startsWith('id: ')) eventId = int.tryParse(line.substring(4)) ?? eventId;
            if (line.startsWith('data: ')) dataBuffer = line.substring(6);
            if (line.isEmpty && dataBuffer.isNotEmpty) {
              lastEventId = eventId;
              yield jsonDecode(dataBuffer) as Map<String, dynamic>;
              dataBuffer = '';
            }
          }
        }
      } catch (_) {
        await Future.delayed(delay);
        delay = Duration(seconds: (delay.inSeconds * 2).clamp(1, 30));
      }
    }
  }

  void close() => _http.close(force: true);
}
