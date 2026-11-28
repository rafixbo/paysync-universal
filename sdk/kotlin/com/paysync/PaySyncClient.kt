package com.paysync

import kotlinx.coroutines.*
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import okhttp3.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * PaySync Kotlin SDK — publishable key ONLY (pk_live_...).
 * Read-only: verify-payment, payment-link status, formats, live events.
 * It can NEVER ingest transactions or create links (server: 403 SCOPE_FORBIDDEN).
 *
 * Security rules:
 *  - https only: throws on http baseUrl (except localhost dev).
 *  - the key is never logged (never Log.d the key or full headers).
 *  - store the key in EncryptedSharedPreferences (see README), never in code.
 *  - pk calls send a timestamp header only; no HMAC needed (read-only).
 *  - events() is a Flow with auto-reconnect + lastEventId resume + backoff.
 */
class PaySyncClient(
    private val publishableKey: String,
    private val baseUrl: String,
    private val client: OkHttpClient = defaultClient(baseUrl),
) {
    init {
        require(baseUrl.startsWith("https://") || baseUrl.startsWith("http://localhost")) {
            "PaySync baseUrl must be https (http only for localhost dev)"
        }
        require(publishableKey.startsWith("pk_live_")) {
            "Use a publishable key (pk_live_...) in apps. Never embed a secret key (sk_live_...) — it will be stolen from the APK."
        }
    }

    companion object {
        fun defaultClient(baseUrl: String): OkHttpClient {
            val builder = OkHttpClient.Builder()
                .connectTimeout(15, TimeUnit.SECONDS)
                .readTimeout(0, TimeUnit.SECONDS) // SSE needs a long read timeout
            // OPTIONAL certificate pinning (opt-in): pin your PaySync domain.
            // Get the SHA-256 pin from your hosting cert, e.g.:
            //   .certificatePinner(CertificatePinner.Builder()
            //       .add("your-paysync.vercel.app", "sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
            //       .build())
            return builder.build()
        }
    }

    private fun headers(): Headers = Headers.Builder()
        .add("x-api-key", publishableKey)
        .add("X-PaySync-Timestamp", (System.currentTimeMillis() / 1000).toString())
        .build()

    private fun get(path: String, query: Map<String, String> = emptyMap()): JSONObject {
        val url = HttpUrl.parse("$baseUrl$path")!!.newBuilder()
        query.forEach { (k, v) -> url.addQueryParameter(k, v) }
        val req = Request.Builder().url(url.build()).headers(headers()).get().build()
        client.newCall(req).execute().use { res ->
            val body = res.body?.string().orEmpty()
            if (!res.isSuccessful) throw PaySyncException(body, res.code)
            return JSONObject(if (body.isBlank()) "{}" else body)
        }
    }

    /** Verify a payment: sender + TrxID + amount (+ method). */
    fun verifyPayment(senderNumber: String, trxId: String, amount: String, method: String? = null): JSONObject =
        get("/api/v1/verify-payment", buildMap {
            put("senderNumber", senderNumber); put("trxId", trxId); put("amount", amount)
            if (method != null) put("method", method)
        })

    /** Status of a payment link. */
    fun getPaymentLinkStatus(linkId: String): JSONObject =
        get("/api/v1/payment-links/$linkId")

    /** Enabled methods + SMS formats (dynamic — no hardcoded parser). */
    fun fetchFormats(): JSONObject = get("/api/v1/formats")

    /** Live events. Auto-reconnects with lastEventId + exponential backoff. */
    fun events(): Flow<JSONObject> = flow {
        var lastEventId = 0L
        var delayMs = 1000L
        while (true) {
            try {
                val url = HttpUrl.parse("$baseUrl/api/v1/events")!!.newBuilder()
                    .addQueryParameter("lastEventId", lastEventId.toString()).build()
                val req = Request.Builder().url(url).headers(headers())
                    .addHeader("Accept", "text/event-stream").get().build()
                client.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) throw IOException("SSE failed: ${res.code}")
                    delayMs = 1000L
                    val source = res.body!!.source()
                    var dataBuffer = ""
                    var eventId = 0L
                    while (!source.exhausted()) {
                        val line = source.readUtf8Line() ?: break
                        when {
                            line.startsWith("id: ") -> eventId = line.removePrefix("id: ").toLongOrNull() ?: eventId
                            line.startsWith("data: ") -> dataBuffer = line.removePrefix("data: ")
                            line.isEmpty() && dataBuffer.isNotEmpty() -> {
                                lastEventId = eventId
                                emit(JSONObject(dataBuffer))
                                dataBuffer = ""
                            }
                        }
                    }
                }
            } catch (e: Exception) {
                delay(delayMs)
                delayMs = minOf(delayMs * 2, 30_000L)
            }
        }
    }
}

class PaySyncException(message: String, val statusCode: Int) : IOException(message)
