package com.centiq

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/**
 * The App Blocker's rules, passes and log. JavaScript saves the settings as one JSON string under [KEY_CONFIG]
 * (see src/lib/blocker.ts); this file reads that same string, so the service keeps working with the app closed.
 * [ruleActive] mirrors `ruleActive` in blocker.ts: change them together.
 */
object Blocker {
    const val PREFS = "centiq_prefs"
    const val KEY_CONFIG = "blocker_config_v1"
    private const val KEY_LOG = "blocker_log_v1"
    private const val KEY_PASS_UNTIL = "blocker_pass_until_"
    private const val KEY_PASS_DAY = "blocker_pass_day"
    private const val KEY_PASS_COUNT = "blocker_pass_count"

    class Rule(val days: Set<Int>, val startMin: Int, val endMin: Int)
    class Config(
        val enabled: Boolean,
        val apps: Map<String, String>,
        val rules: List<Rule>,
        val riskOn: Boolean,
        val risk: List<Rule>,
        val waitSeconds: Int,
        val passMinutes: Int,
        val maxPasses: Int
    )

    fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun load(ctx: Context): Config? = parse(prefs(ctx).getString(KEY_CONFIG, null))

    fun parse(json: String?): Config? {
        if (json.isNullOrBlank()) return null
        return try {
            val o = JSONObject(json)
            val apps = LinkedHashMap<String, String>()
            val a = o.optJSONArray("apps") ?: JSONArray()
            for (i in 0 until a.length()) {
                val x = a.optJSONObject(i) ?: continue
                val p = x.optString("pkg", "")
                if (p.isNotEmpty()) apps[p] = x.optString("label", p)
            }
            val rules = ArrayList<Rule>()
            val r = o.optJSONArray("rules") ?: JSONArray()
            for (i in 0 until r.length()) {
                val x = r.optJSONObject(i) ?: continue
                val days = HashSet<Int>()
                val da = x.optJSONArray("days") ?: JSONArray()
                for (j in 0 until da.length()) days.add(da.optInt(j))
                rules.add(Rule(days, x.optInt("startMin"), x.optInt("endMin")))
            }
            val risk = ArrayList<Rule>()
            val k = o.optJSONArray("riskList") ?: JSONArray()
            for (i in 0 until k.length()) {
                val x = k.optJSONObject(i) ?: continue
                risk.add(Rule(setOf(x.optInt("weekday")), x.optInt("startMin"), x.optInt("endMin")))
            }
            Config(
                o.optBoolean("enabled", false), apps, rules, o.optBoolean("useRiskWindows", false), risk,
                o.optInt("waitSeconds", 60), o.optInt("passMinutes", 10), o.optInt("maxPasses", 2)
            )
        } catch (e: Exception) {
            null
        }
    }

    /** [dow] is 0 = Sunday ... 6 = Saturday; [m] is minutes after midnight. A rule that crosses midnight belongs to the day it started on. */
    fun ruleActive(r: Rule, dow: Int, m: Int): Boolean {
        if (r.startMin < r.endMin) return r.days.contains(dow) && m >= r.startMin && m < r.endMin
        if (r.startMin > r.endMin) return (r.days.contains(dow) && m >= r.startMin) || (r.days.contains((dow + 6) % 7) && m < r.endMin)
        return false
    }

    fun isBlockedNow(c: Config, pkg: String, now: Calendar = Calendar.getInstance()): Boolean {
        if (!c.enabled || !c.apps.containsKey(pkg)) return false
        val dow = now.get(Calendar.DAY_OF_WEEK) - 1
        val m = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE)
        if (c.rules.any { ruleActive(it, dow, m) }) return true
        return c.riskOn && c.risk.any { ruleActive(it, dow, m) }
    }

    /** The phone's home screen app. Blocking it would trap the user, so it is never blocked. */
    fun homePackage(ctx: Context): String? {
        val i = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        return ctx.packageManager.resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName
    }

    /** Apps that must stay usable: Q itself, the home screen, settings, the dialer and emergency features. */
    fun neverBlock(ctx: Context, pkg: String): Boolean {
        if (pkg == ctx.packageName || pkg == homePackage(ctx)) return true
        val p = pkg.lowercase(Locale.ROOT)
        return p == "android" || p == "com.android.settings" || p == "com.android.systemui" ||
            p.contains("launcher") || p.contains("dialer") || p.contains("emergency") || p.contains("telecom")
    }

    // ── breaks ("I really need it") ─────────────────────────────
    private fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    fun passesUsedToday(ctx: Context): Int {
        val p = prefs(ctx)
        return if (p.getString(KEY_PASS_DAY, "") == today()) p.getInt(KEY_PASS_COUNT, 0) else 0
    }

    fun hasPass(ctx: Context, pkg: String): Boolean = System.currentTimeMillis() < prefs(ctx).getLong(KEY_PASS_UNTIL + pkg, 0L)

    fun grantPass(ctx: Context, pkg: String, minutes: Int) {
        val used = passesUsedToday(ctx)
        prefs(ctx).edit()
            .putString(KEY_PASS_DAY, today()).putInt(KEY_PASS_COUNT, used + 1)
            .putLong(KEY_PASS_UNTIL + pkg, System.currentTimeMillis() + minutes * 60_000L).apply()
        log(ctx, pkg, "pass")
    }

    // ── a small log, so the app can show "blocked 9 times this week" ──
    @Synchronized
    fun log(ctx: Context, pkg: String, kind: String) {
        try {
            val p = prefs(ctx)
            val arr = try { JSONArray(p.getString(KEY_LOG, "[]")) } catch (e: Exception) { JSONArray() }
            arr.put(JSONObject().put("t", System.currentTimeMillis()).put("pkg", pkg).put("kind", kind))
            val out = JSONArray()
            for (i in maxOf(0, arr.length() - 300) until arr.length()) out.put(arr.get(i))
            p.edit().putString(KEY_LOG, out.toString()).apply()
        } catch (e: Exception) {
            // logging must never break blocking
        }
    }

    fun logJson(ctx: Context): String = prefs(ctx).getString(KEY_LOG, "[]") ?: "[]"

    // ── permissions and the service ─────────────────────────────
    @Suppress("DEPRECATION")
    private fun usageMode(ops: AppOpsManager, ctx: Context): Int =
        if (Build.VERSION.SDK_INT >= 29) {
            ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
        } else {
            ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
        }

    fun hasUsageAccess(ctx: Context): Boolean {
        val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        return usageMode(ops, ctx) == AppOpsManager.MODE_ALLOWED
    }

    fun hasOverlay(ctx: Context): Boolean = Settings.canDrawOverlays(ctx)

    /** Starts the watcher when it should be running and stops it otherwise. Returns true if it is now running. */
    fun sync(ctx: Context): Boolean {
        val c = load(ctx)
        val want = c != null && c.enabled && c.apps.isNotEmpty() && hasUsageAccess(ctx) && hasOverlay(ctx)
        val i = Intent(ctx, BlockerService::class.java)
        try {
            if (want) {
                if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i) else ctx.startService(i)
            } else {
                ctx.stopService(i)
            }
        } catch (e: Exception) {
            return false
        }
        return want
    }
}
