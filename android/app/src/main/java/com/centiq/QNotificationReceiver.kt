package com.centiq

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Fires when a scheduled alarm goes off and shows the notification. */
class QNotificationReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getStringExtra("id") ?: return
        QNotifications.show(
            context, id,
            intent.getStringExtra("title") ?: "Q",
            intent.getStringExtra("body") ?: "",
            intent.getStringExtra("kind") ?: "",
            intent.getStringExtra("key") ?: id,
            intent.getStringExtra("reason") ?: ""
        )
        QNotifications.noteFired(context, id)
    }
}
