package com.centiq

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject

/**
 * Q's notification engine on the Android side.
 * JavaScript decides WHAT to send and WHEN (the planner); this file only schedules, shows and remembers.
 * Everything scheduled is stored, so alarms can be restored after a restart.
 */
object QNotifications {
    private const val SCHEDULE_PREFS = "q_notif_schedule"
    private const val SCHEDULE_KEY = "scheduled"
    private const val FEEDBACK_PREFS = "q_notif_feedback"
    private const val FEEDBACK_KEY = "queue"

    const val ACTION_FIRE = "com.centiq.QN_FIRE"
    const val ACTION_HOLD = "com.centiq.QN_HOLD_24H"
    const val ACTION_SNOOZE = "com.centiq.QN_SNOOZE_1H"
    const val ACTION_NOT_HELPFUL = "com.centiq.QN_NOT_HELPFUL"
    const val ACTION_DISMISS = "com.centiq.QN_DISMISS"

    fun channelFor(kind: String): String = when (kind) {
        "risk_window", "hold_followup" -> "q_risk"
        "bill_due" -> "q_bills"
        "budget_pace" -> "q_budget"
        else -> "q_digest"
    }

    fun ensureChannels(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        nm.createNotificationChannel(NotificationChannel("q_risk", "Spending-hour heads-ups", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "A short warning before the hours when you usually spend the most"
        })
        nm.createNotificationChannel(NotificationChannel("q_bills", "Bills and subscriptions", NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = "Renewals that are about to be charged"
        })
        nm.createNotificationChannel(NotificationChannel("q_budget", "Budget alerts", NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = "When a category is close to its limit"
        })
        nm.createNotificationChannel(NotificationChannel("q_digest", "Weekly summary and tips", NotificationManager.IMPORTANCE_LOW).apply {
            description = "Sunday summary and payday reminders"
        })
    }

    // ---- stored schedule --------------------------------------------------------------------

    private fun load(ctx: Context): JSONArray {
        val raw = ctx.getSharedPreferences(SCHEDULE_PREFS, Context.MODE_PRIVATE).getString(SCHEDULE_KEY, null) ?: return JSONArray()
        return try { JSONArray(raw) } catch (e: Exception) { JSONArray() }
    }

    private fun save(ctx: Context, list: JSONArray) {
        ctx.getSharedPreferences(SCHEDULE_PREFS, Context.MODE_PRIVATE).edit().putString(SCHEDULE_KEY, list.toString()).apply()
    }

    fun listScheduled(ctx: Context): String = load(ctx).toString()

    private fun upsert(ctx: Context, n: JSONObject) {
        val old = load(ctx)
        val next = JSONArray()
        for (i in 0 until old.length()) {
            val o = old.getJSONObject(i)
            if (o.optString("id") != n.optString("id")) next.put(o)
        }
        next.put(n)
        save(ctx, next)
    }

    private fun remove(ctx: Context, id: String) {
        val old = load(ctx)
        val next = JSONArray()
        for (i in 0 until old.length()) {
            val o = old.getJSONObject(i)
            if (o.optString("id") != id) next.put(o)
        }
        save(ctx, next)
    }

    fun noteFired(ctx: Context, id: String) = remove(ctx, id)

    // ---- alarms -----------------------------------------------------------------------------

    private fun alarmIntent(ctx: Context, n: JSONObject): Intent =
        Intent(ctx, QNotificationReceiver::class.java).setAction(ACTION_FIRE).apply {
            putExtra("id", n.optString("id"))
            putExtra("title", n.optString("title"))
            putExtra("body", n.optString("body"))
            putExtra("kind", n.optString("kind"))
            putExtra("key", n.optString("key"))
            putExtra("reason", n.optString("reason"))
        }

    fun canScheduleExact(ctx: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        return am.canScheduleExactAlarms()
    }

    /** Schedules one alarm. Exact when the user allowed it, otherwise the system's nearest window. */
    fun scheduleAlarm(ctx: Context, n: JSONObject) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pi = PendingIntent.getBroadcast(ctx, n.optString("id").hashCode(), alarmIntent(ctx, n), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val at = n.optLong("fireAt")
        try {
            if (canScheduleExact(ctx)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        } catch (e: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        }
    }

    fun schedule(ctx: Context, n: JSONObject) {
        ensureChannels(ctx)
        upsert(ctx, n)
        scheduleAlarm(ctx, n)
    }

    fun cancel(ctx: Context, id: String) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val probe = Intent(ctx, QNotificationReceiver::class.java).setAction(ACTION_FIRE)
        val pi = PendingIntent.getBroadcast(ctx, id.hashCode(), probe, PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
        if (pi != null) { am.cancel(pi); pi.cancel() }
        remove(ctx, id)
    }

    fun cancelAll(ctx: Context) {
        val all = load(ctx)
        for (i in 0 until all.length()) cancel(ctx, all.getJSONObject(i).optString("id"))
        save(ctx, JSONArray())
    }

    /** After a restart: put every future alarm back. */
    fun restoreAll(ctx: Context) {
        ensureChannels(ctx)
        val all = load(ctx)
        val keep = JSONArray()
        val now = System.currentTimeMillis()
        for (i in 0 until all.length()) {
            val n = all.getJSONObject(i)
            if (n.optLong("fireAt") > now) { keep.put(n); scheduleAlarm(ctx, n) }
        }
        save(ctx, keep)
    }

    // ---- showing a notification -------------------------------------------------------------

    private fun actionIntent(ctx: Context, action: String, id: String, key: String, kind: String, title: String, body: String, reason: String, slot: Int): PendingIntent {
        val i = Intent(ctx, QNotificationActionReceiver::class.java).setAction(action).apply {
            putExtra("id", id); putExtra("key", key); putExtra("kind", kind)
            putExtra("title", title); putExtra("body", body); putExtra("reason", reason)
        }
        return PendingIntent.getBroadcast(ctx, id.hashCode() * 10 + slot, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    fun show(ctx: Context, id: String, title: String, body: String, kind: String, key: String, reason: String) {
        ensureChannels(ctx)
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        val notifId = id.hashCode()
        val open = Intent(ctx, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("q_notif_key", key)
            putExtra("q_notif_id", id)
        }
        val openPi = PendingIntent.getActivity(ctx, notifId, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val text = if (reason.isNotEmpty()) body + "\n\nWhy: " + reason else body

        val b = NotificationCompat.Builder(ctx, channelFor(kind))
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setColor(0xFF5FD3A2.toInt())
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(if (kind == "risk_window") NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(openPi)
            .setDeleteIntent(actionIntent(ctx, ACTION_DISMISS, id, key, kind, title, body, reason, 0))

        if (kind == "risk_window") b.addAction(0, "Hold 24h", actionIntent(ctx, ACTION_HOLD, id, key, kind, title, body, reason, 1))
        b.addAction(0, "Snooze 1h", actionIntent(ctx, ACTION_SNOOZE, id, key, kind, title, body, reason, 2))
        b.addAction(0, "Not helpful", actionIntent(ctx, ACTION_NOT_HELPFUL, id, key, kind, title, body, reason, 3))

        try { nm.notify(notifId, b.build()) } catch (e: SecurityException) { /* notification permission not granted */ }
    }

    // ---- what the user did with it ----------------------------------------------------------

    fun recordFeedback(ctx: Context, key: String, outcome: String) {
        val p = ctx.getSharedPreferences(FEEDBACK_PREFS, Context.MODE_PRIVATE)
        val q = try { JSONArray(p.getString(FEEDBACK_KEY, "[]")) } catch (e: Exception) { JSONArray() }
        q.put(JSONObject().put("key", key).put("outcome", outcome).put("at", System.currentTimeMillis()))
        p.edit().putString(FEEDBACK_KEY, q.toString()).apply()
    }

    /** Hands the queue to JavaScript and empties it. */
    fun drainFeedback(ctx: Context): String {
        val p = ctx.getSharedPreferences(FEEDBACK_PREFS, Context.MODE_PRIVATE)
        val raw = p.getString(FEEDBACK_KEY, "[]") ?: "[]"
        p.edit().putString(FEEDBACK_KEY, "[]").apply()
        return raw
    }
}
