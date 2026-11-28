package com.paysync.app

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/**
 * SyncWorker outline (skeleton): batches queued SMS (30/batch, max 8 retries)
 * and POSTs them to POST /api/v1/transactions with the secret key plus
 * replay-protection headers (timestamp + nonce + HMAC-SHA256 of
 * timestamp.nonce.rawBody with the secret key).
 *
 * SyncStore is a placeholder for the real Room outbox (PENDING/SENT/FAILED);
 * implement it with Room in the real app. Never log the secret key or SMS.
 */
object SyncStore {
    fun enqueue(context: Context, sender: String, body: String, at: Long) { /* Room insert */ }
}

class SyncWorker(appContext: Context, params: WorkerParameters) : CoroutineWorker(appContext, params) {
    private val http = OkHttpClient()

    override suspend fun doWork(): Result {
        val prefs = applicationContext.getSharedPreferences("paysync", Context.MODE_PRIVATE)
        val baseUrl = prefs.getString("endpoint", null) ?: return Result.failure()
        val secretKey = prefs.getString("secret_key", null) ?: return Result.failure()
        // TODO: read queued items from Room, batch 30, POST each batch.
        // On 2xx mark SENT; on 4xx mark FAILED (do not retry auth errors);
        // on 5xx/network return Result.retry() (WorkManager backoff, max 8 tries).
        return Result.success()
    }

    /** Replay-protection headers for secret-key POSTs. */
    fun replayHeaders(secretKey: String, rawBody: String): Map<String, String> {
        val ts = (System.currentTimeMillis() / 1000).toString()
        val nonce = UUID.randomUUID().toString()
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(secretKey.toByteArray(), "HmacSHA256"))
        val sig = mac.doFinal("$ts.$nonce.$rawBody".toByteArray())
            .joinToString("") { "%02x".format(it) }
        return mapOf(
            "X-PaySync-Timestamp" to ts,
            "X-PaySync-Nonce" to nonce,
            "X-PaySync-Signature" to sig,
        )
    }
}
