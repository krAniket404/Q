package com.centiq

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONObject

/** Handles the buttons on a notification, and the user swiping it away. */
class QNotificationActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getStringExtra("id") ?: return
        val key = intent.getStringExtra("key") ?: id
        val kind = intent.getStringExtra("kind") ?: ""
        val title = intent.getStringExtra("title") ?: "Q"
        val body = intent.getStringExtra("body") ?: ""
        val reason = intent.getStringExtra("reason") ?: ""
        val now = System.currentTimeMillis()

        context.getSystemService(NotificationManager::class.java)?.cancel(id.hashCode())

        when (intent.action) {
            QNotifications.ACTION_HOLD -> {
                QNotifications.recordFeedback(context, key, "acted")
                QNotifications.schedule(context, JSONObject()
                    .put("id", "hold_followup:$key:$now")
                    .put("fireAt", now + 24L * 60 * 60 * 1000)
                    .put("title", "24 hours are up")
                    .put("body", "Still want what you were eyeing? If yes, go for it. If not, you just kept that money.")
                    .put("kind", "hold_followup")
                    .put("key", "hold:$key")
                    .put("reason", "You chose to hold purchases for 24 hours."))
            }
            QNotifications.ACTION_SNOOZE -> {
                QNotifications.recordFeedback(context, key, "snoozed")
                QNotifications.schedule(context, JSONObject()
                    .put("id", "$id:snooze")
                    .put("fireAt", now + 60L * 60 * 1000)
                    .put("title", title).put("body", body).put("kind", kind).put("key", key).put("reason", reason))
            }
            QNotifications.ACTION_NOT_HELPFUL -> QNotifications.recordFeedback(context, key, "not_helpful")
            QNotifications.ACTION_DISMISS -> QNotifications.recordFeedback(context, key, "dismissed")
        }
    }
}
