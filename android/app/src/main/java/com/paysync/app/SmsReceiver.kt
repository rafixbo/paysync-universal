package com.paysync.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import android.util.Log

/**
 * Companion-app SMS receiver (skeleton — wire into a real app project).
 * Only active when the user configured endpoint + secret key + phone and
 * passed POST /api/v1/verify. Never logs SMS bodies or keys.
 */
class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val prefs = context.getSharedPreferences("paysync", Context.MODE_PRIVATE)
        if (!prefs.getBoolean("configured", false)) return
        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        for (msg in messages) {
            val sender = msg.originatingAddress ?: continue
            val body = msg.messageBody ?: continue
            // Hand the raw SMS to the parser; the server re-parses anyway.
            SyncStore.enqueue(context, sender, body, System.currentTimeMillis())
        }
    }
}
