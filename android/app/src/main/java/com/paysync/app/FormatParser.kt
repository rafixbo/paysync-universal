package com.paysync.app

import org.json.JSONArray
import org.json.JSONObject

/**
 * Dynamic format parser: fetches GET /api/v1/formats and matches SMS against
 * the server's enabled formats (senderContains / bodyContains / regex with
 * named groups amount, sender, trxId, balance). No hardcoded bKash-only regex.
 * The server re-parses rawSms on ingest — client parsing is a convenience,
 * never the source of truth.
 */
data class ParsedSms(
    val amountTk: String,
    val senderNumber: String,
    val trxId: String,
    val balance: String?,
    val methodSlug: String,
    val formatId: String,
)

object FormatParser {
    data class RemoteFormat(
        val id: String, val methodSlug: String, val senderContains: String,
        val bodyContains: String, val regex: String, val priority: Int,
    )

    fun parseFormats(json: JSONObject): List<RemoteFormat> {
        val out = mutableListOf<RemoteFormat>()
        val arr: JSONArray = json.optJSONArray("formats") ?: return out
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            out += RemoteFormat(
                id = o.getString("id"), methodSlug = o.getString("methodSlug"),
                senderContains = o.optString("senderContains"),
                bodyContains = o.optString("bodyContains"),
                regex = o.getString("regex"), priority = o.optInt("priority", 100),
            )
        }
        return out.sortedBy { it.priority }
    }

    /** Returns a parsed SMS, or null when no enabled format matches. */
    fun parse(sms: String, sender: String, formats: List<RemoteFormat>): ParsedSms? {
        for (f in formats) {
            if (f.senderContains.isNotEmpty() && !sender.contains(f.senderContains, ignoreCase = true)) continue
            if (f.bodyContains.isNotEmpty() && !sms.contains(f.bodyContains)) continue
            val regex = try { Regex(f.regex) } catch (_: Exception) { continue }
            val m = regex.find(sms) ?: continue
            val amount = m.groups["amount"]?.value ?: continue
            val from = m.groups["sender"]?.value ?: continue
            val trxId = m.groups["trxId"]?.value ?: continue
            val balance = m.groups["balance"]?.value
            return ParsedSms(amountTk = amount, senderNumber = from, trxId = trxId, balance = balance, methodSlug = f.methodSlug, formatId = f.id)
        }
        return null
    }
}
