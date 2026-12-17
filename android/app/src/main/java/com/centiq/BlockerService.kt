package com.centiq

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder

/**
 * Watches which app is in front, once a second. When it is one the user chose and a block is running,
 * it opens Q's "paused" screen on top. Needs Usage access (to see the front app) and "Display over other apps"
 * (so Android lets it open that screen from the background). Nothing leaves the phone.
 */
class BlockerService : Service() {
    private var thread: HandlerThread? = null
    private var handler: Handler? = null
    private var current: String? = null
    private var lastLaunch = 0L
    private var firstPoll = true

    private val tick = object : Runnable {
        override fun run() {
            try { poll() } catch (e: Exception) { /* keep watching */ }
            handler?.postDelayed(this, 1000)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startAsForeground()
        if (thread == null) {
            val t = HandlerThread("q-blocker")
            t.start()
            thread = t
            handler = Handler(t.looper).also { it.post(tick) }
        }
        return START_STICKY
    }

    override fun onDestroy() {
        handler?.removeCallbacksAndMessages(null)
        thread?.quitSafely()
        thread = null
        handler = null
        super.onDestroy()
    }

    private fun startAsForeground() {
        val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(NotificationChannel(CHANNEL, "App blocker", NotificationManager.IMPORTANCE_MIN))
        }
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = newBuilder().setContentTitle("Q is guarding your spending hours")
            .setContentText("Tap to change which payment apps are paused.")
            .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
            .setContentIntent(open)
            .setOngoing(true)
            .build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) else startForeground(NOTIF_ID, n)
    }

    @Suppress("DEPRECATION")
    private fun newBuilder(): Notification.Builder =
        if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CHANNEL) else Notification.Builder(this)

    /** The newest app that came to the front in the last few seconds, or null if nothing changed. */
    @Suppress("DEPRECATION")
    private fun foreground(): String? {
        val usm = getSystemService(USAGE_STATS_SERVICE) as UsageStatsManager
        val end = System.currentTimeMillis()
        val begin = if (firstPoll) end - 60_000L else end - 5_000L
        firstPoll = false
        val events = usm.queryEvents(begin, end) ?: return null
        val e = UsageEvents.Event()
        var pkg: String? = null
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            if (e.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND) pkg = e.packageName
        }
        return pkg
    }

    private fun poll() {
        val cfg = Blocker.load(this)
        if (cfg == null || !cfg.enabled) { stopSelf(); return }
        foreground()?.let { current = it }
        val p = current ?: return
        if (!cfg.apps.containsKey(p) || Blocker.neverBlock(this, p)) return
        if (!Blocker.isBlockedNow(cfg, p) || Blocker.hasPass(this, p)) return
        val now = System.currentTimeMillis()
        if (now - lastLaunch < 2500) return
        lastLaunch = now
        Blocker.log(this, p, "block")
        val i = Intent(this, BlockedActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(BlockedActivity.EXTRA_PKG, p)
            .putExtra(BlockedActivity.EXTRA_LABEL, cfg.apps[p] ?: p)
        startActivity(i)
    }

    companion object {
        private const val CHANNEL = "q_blocker"
        private const val NOTIF_ID = 4107
    }
}
