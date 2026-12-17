package com.centiq

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.json.JSONObject

/** The bridge JavaScript uses: `NativeModules.QNotifications`. */
class QNotificationsModule(private val rc: ReactApplicationContext) : ReactContextBaseJavaModule(rc) {
    override fun getName(): String = "QNotifications"

    @ReactMethod
    fun ensureChannels(promise: Promise) {
        try { QNotifications.ensureChannels(rc); promise.resolve(true) } catch (e: Exception) { promise.reject("E_CHANNELS", e) }
    }

    @ReactMethod
    fun canScheduleExact(promise: Promise) {
        try { promise.resolve(QNotifications.canScheduleExact(rc)) } catch (e: Exception) { promise.reject("E_EXACT", e) }
    }

    @ReactMethod
    fun openExactAlarmSettings() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val i = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + rc.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            try { rc.startActivity(i) } catch (e: Exception) { /* settings screen not available */ }
        }
    }

    @ReactMethod
    fun scheduleAt(id: String, fireAtMs: Double, title: String, body: String, kind: String, key: String, reason: String, promise: Promise) {
        try {
            QNotifications.schedule(rc, JSONObject()
                .put("id", id).put("fireAt", fireAtMs.toLong()).put("title", title).put("body", body)
                .put("kind", kind).put("key", key).put("reason", reason))
            promise.resolve(true)
        } catch (e: Exception) { promise.reject("E_SCHEDULE", e) }
    }

    @ReactMethod
    fun cancel(id: String, promise: Promise) {
        try { QNotifications.cancel(rc, id); promise.resolve(true) } catch (e: Exception) { promise.reject("E_CANCEL", e) }
    }

    @ReactMethod
    fun cancelAll(promise: Promise) {
        try { QNotifications.cancelAll(rc); promise.resolve(true) } catch (e: Exception) { promise.reject("E_CANCEL", e) }
    }

    @ReactMethod
    fun listScheduled(promise: Promise) {
        try { promise.resolve(QNotifications.listScheduled(rc)) } catch (e: Exception) { promise.reject("E_LIST", e) }
    }

    @ReactMethod
    fun drainFeedback(promise: Promise) {
        try { promise.resolve(QNotifications.drainFeedback(rc)) } catch (e: Exception) { promise.reject("E_FEEDBACK", e) }
    }

    /** The key of the notification the user tapped to open the app (or null), read once. */
    @ReactMethod
    fun getLaunchNotification(promise: Promise) {
        try {
            val intent = rc.currentActivity?.intent
            val key = intent?.getStringExtra("q_notif_key")
            if (key != null) { intent.removeExtra("q_notif_key"); intent.removeExtra("q_notif_id") }
            promise.resolve(key)
        } catch (e: Exception) { promise.resolve(null) }
    }

    @ReactMethod
    fun showNow(title: String, body: String, promise: Promise) {
        try {
            QNotifications.show(rc, "test:" + System.currentTimeMillis(), title, body, "risk_window", "test", "This is a test of your notification settings.")
            promise.resolve(true)
        } catch (e: Exception) { promise.reject("E_SHOW", e) }
    }
}
