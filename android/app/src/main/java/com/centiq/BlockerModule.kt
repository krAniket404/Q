package com.centiq

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/** The bridge JavaScript uses: `NativeModules.QBlocker`. */
class QBlockerModule(private val rc: ReactApplicationContext) : ReactContextBaseJavaModule(rc) {
    override fun getName(): String = "QBlocker"

    @ReactMethod
    fun getLaunchableApps(promise: Promise) {
        try {
            val pm = rc.packageManager
            val query = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            val seen = HashSet<String>()
            val items = ArrayList<Pair<String, String>>()
            for (ri in pm.queryIntentActivities(query, 0)) {
                val p = ri.activityInfo.packageName
                if (Blocker.neverBlock(rc, p) || !seen.add(p)) continue
                items.add(Pair(p, ri.loadLabel(pm).toString()))
            }
            items.sortBy { it.second.lowercase(Locale.ROOT) }
            val arr = JSONArray()
            for (item in items) arr.put(JSONObject().put("pkg", item.first).put("label", item.second))
            promise.resolve(arr.toString())
        } catch (e: Exception) {
            promise.reject("E_APPS", e)
        }
    }

    @ReactMethod
    fun hasUsageAccess(promise: Promise) {
        try { promise.resolve(Blocker.hasUsageAccess(rc)) } catch (e: Exception) { promise.reject("E_USAGE", e) }
    }

    @ReactMethod
    fun hasOverlayPermission(promise: Promise) {
        try { promise.resolve(Blocker.hasOverlay(rc)) } catch (e: Exception) { promise.reject("E_OVERLAY", e) }
    }

    @ReactMethod
    fun openUsageAccessSettings() {
        try { rc.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { /* screen missing on this phone */ }
    }

    @ReactMethod
    fun openOverlaySettings() {
        try {
            rc.startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + rc.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) { /* screen missing on this phone */ }
    }

    /** Saves the settings and starts or stops the watcher. Resolves true when the watcher is running. */
    @ReactMethod
    fun applyConfig(json: String, promise: Promise) {
        try {
            Blocker.prefs(rc).edit().putString(Blocker.KEY_CONFIG, json).commit()
            promise.resolve(Blocker.sync(rc))
        } catch (e: Exception) {
            promise.reject("E_APPLY", e)
        }
    }

    @ReactMethod
    fun getLog(promise: Promise) {
        try { promise.resolve(Blocker.logJson(rc)) } catch (e: Exception) { promise.reject("E_LOG", e) }
    }
}
