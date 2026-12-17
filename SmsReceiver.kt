package sn.tatapay.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import org.json.JSONObject

class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val msgs = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
        val sender = msgs.firstOrNull()?.originatingAddress
        if (!Senders.smsOk(sender)) return
        val body = msgs.joinToString("") { it.messageBody ?: "" }
        PaymentListenerPlugin.push(
            ctx,
            JSONObject().put("source", "sms").put("sender", sender).put("text", body)
                .put("ts", System.currentTimeMillis())
        )
    }
}
