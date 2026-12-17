package com.centiq

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Alarms disappear when the phone restarts or the app updates, so Q puts them back. */
class QBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val a = intent.action
        if (a == Intent.ACTION_BOOT_COMPLETED || a == Intent.ACTION_MY_PACKAGE_REPLACED) {
            QNotifications.restoreAll(context)
            try { Blocker.sync(context) } catch (e: Exception) { /* the blocker restarts when the app is next opened */ }
        }
    }
}
