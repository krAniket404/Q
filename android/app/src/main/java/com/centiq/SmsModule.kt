package com.centiq

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.database.Cursor
import android.net.Uri
import android.provider.Telephony
import com.facebook.react.bridge.*
import androidx.core.content.ContextCompat
import android.content.Intent
import android.app.PendingIntent
import androidx.biometric.BiometricPrompt
import androidx.biometric.BiometricManager
import androidx.fragment.app.FragmentActivity
import java.util.concurrent.Executor

class SmsModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "SmsModule"

    @ReactMethod
    fun hasPermission(promise: Promise) {
        val granted = ContextCompat.checkSelfPermission(reactApplicationContext, Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED
        promise.resolve(granted)
    }

    override fun initialize() {
        super.initialize()
        ReactContextSingleton.reactContext = reactApplicationContext
    }

    /**
     * Reads the last year of the inbox, but hands the app ONLY messages from bank-style senders that look like a
     * money movement. One-time passwords, personal chats and offers never leave this function.
     */
    @ReactMethod
    fun readBankSMS(promise: Promise) {
        if (ContextCompat.checkSelfPermission(reactApplicationContext, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
            promise.reject("NO_PERMISSION", "SMS permission has not been granted")
            return
        }
        try {
            val smsList = Arguments.createArray()
            val since = System.currentTimeMillis() - 365L * 24 * 60 * 60 * 1000
            val cursor: Cursor? = reactApplicationContext.contentResolver.query(
                Telephony.Sms.Inbox.CONTENT_URI,
                arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE),
                Telephony.Sms.DATE + " >= ?", arrayOf(since.toString()), Telephony.Sms.DATE + " DESC"
            )
            var scanned = 0
            cursor?.use {
                val iAddr = it.getColumnIndex(Telephony.Sms.ADDRESS)
                val iBody = it.getColumnIndex(Telephony.Sms.BODY)
                val iDate = it.getColumnIndex(Telephony.Sms.DATE)
                if (iAddr >= 0 && iBody >= 0 && iDate >= 0 && it.moveToFirst()) {
                    do {
                        scanned++
                        val address = it.getString(iAddr)
                        val body = it.getString(iBody)
                        if (SmsFilter.isTransactionSms(address, body)) {
                            val m = Arguments.createMap()
                            m.putString("address", address)
                            m.putString("body", body)
                            m.putDouble("date", it.getLong(iDate).toDouble())
                            smsList.pushMap(m)
                        }
                    } while (it.moveToNext() && scanned < 20000 && smsList.size() < 3000)
                }
            }
            promise.resolve(smsList)
        } catch (e: SecurityException) {
            promise.reject("NO_PERMISSION", "SMS permission has not been granted", e)
        } catch (e: Exception) {
            android.util.Log.e("SmsModule", "readBankSMS failed: ${e.message}")
            promise.reject("SMS_READ_FAILED", e)
        }
    }

    @ReactMethod
    fun saveData(key: String, value: String, promise: Promise) {
        try {
            android.util.Log.d("SmsModule", "Saving data for key: $key (length: ${value.length})")
            val prefs = reactApplicationContext.getSharedPreferences("centiq_prefs", Context.MODE_PRIVATE)
            // Encrypted with a Keystore key. If the Keystore itself fails on some phone, keep working rather than lose the user's data.
            val stored = if (SecureStore.shouldEncrypt(key)) {
                try { SecureStore.encrypt(value) } catch (e: Exception) { android.util.Log.e("SmsModule", "Encrypt failed for $key: ${e.message}"); value }
            } else value
            val success = prefs.edit().putString(key, stored).commit() // Use commit() for immediate write confirmation in debug
            if (success) {
                promise.resolve(true)
            } else {
                android.util.Log.e("SmsModule", "SharedPreferences commit failed for key: $key")
                promise.reject("SAVE_FAILED", "Failed to commit to SharedPreferences")
            }
        } catch (e: Exception) {
            android.util.Log.e("SmsModule", "Exception saving data: ${e.message}")
            promise.reject("SAVE_ERROR", e)
        }
    }

    @ReactMethod
    fun loadData(key: String, promise: Promise) {
        try {
            android.util.Log.d("SmsModule", "Loading data for key: $key")
            val prefs = reactApplicationContext.getSharedPreferences("centiq_prefs", Context.MODE_PRIVATE)
            val data = prefs.getString(key, null)?.let { if (SecureStore.shouldEncrypt(key)) SecureStore.decrypt(it) else it }
            android.util.Log.d("SmsModule", "Data loaded for key: $key (found: ${data != null})")
            promise.resolve(data)
        } catch (e: Exception) {
            android.util.Log.e("SmsModule", "Exception loading data: ${e.message}")
            promise.reject("LOAD_ERROR", e)
        }
    }

    @ReactMethod
    fun openNotificationSettings(promise: Promise) {
        try {
            val intent = Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")
            getCurrentActivity()?.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("SETTINGS_ERROR", e)
        }
    }

    @ReactMethod
    fun isNotificationServiceEnabled(promise: Promise) {
        val pkgName = reactApplicationContext.packageName
        val flat = android.provider.Settings.Secure.getString(reactApplicationContext.contentResolver, "enabled_notification_listeners")
        val enabled = flat != null && flat.contains(pkgName)
        promise.resolve(enabled)
    }

    @ReactMethod
    fun getPendingNotifLabel(promise: Promise) {
        val prefs = reactApplicationContext.getSharedPreferences("centiq_prefs", Context.MODE_PRIVATE)
        val status = prefs.getString("pending_notif_label", null)
        val result = Arguments.createMap()
        if (status != null) {
            result.putString("status", "found")
            result.putBoolean("isImpulsive", status == "impulsive")
            prefs.edit().remove("pending_notif_label").apply()
        } else {
            result.putString("status", "not_found")
        }
        promise.resolve(result)
    }

    @ReactMethod
    fun scheduleRepeatingNotification(id: String, hours: Float, title: String, message: String, promise: Promise) {
        try {
            val context = reactApplicationContext
            val intent = Intent(context, DailyReminderReceiver::class.java).apply {
                putExtra("title", title)
                putExtra("message", message)
            }
            val pendingIntent = PendingIntent.getBroadcast(
                context, id.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as android.app.AlarmManager
            val interval = (hours * 3600 * 1000).toLong()
            alarmManager.setRepeating(
                android.app.AlarmManager.RTC_WAKEUP,
                System.currentTimeMillis() + interval,
                interval,
                pendingIntent
            )
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("NOTIF_ERROR", e)
        }
    }

    @ReactMethod
    fun scheduleDailyReminder(hour: Int, minute: Int, title: String, message: String, promise: Promise) {
        try {
            val context = reactApplicationContext
            val intent = Intent(context, DailyReminderReceiver::class.java).apply {
                putExtra("title", title)
                putExtra("message", message)
            }
            val pendingIntent = PendingIntent.getBroadcast(
                context, 999, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as android.app.AlarmManager
            val calendar = java.util.Calendar.getInstance().apply {
                set(java.util.Calendar.HOUR_OF_DAY, hour)
                set(java.util.Calendar.MINUTE, minute)
                set(java.util.Calendar.SECOND, 0)
                if (before(java.util.Calendar.getInstance())) {
                    add(java.util.Calendar.DATE, 1)
                }
            }
            alarmManager.setExactAndAllowWhileIdle(
                android.app.AlarmManager.RTC_WAKEUP,
                calendar.timeInMillis,
                pendingIntent
            )
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("REMINDER_ERROR", e)
        }
    }

    @ReactMethod
    fun showNotification(title: String, message: String, promise: Promise) {
        try {
            val context = reactApplicationContext
            val intent = Intent(context, DailyReminderReceiver::class.java).apply {
                putExtra("title", title)
                putExtra("message", message)
            }
            context.sendBroadcast(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("NOTIF_ERROR", e)
        }
    }

    @ReactMethod
    fun cancelNotification(id: String, promise: Promise) {
        try {
            val context = reactApplicationContext
            val intent = Intent(context, DailyReminderReceiver::class.java)
            val pendingIntent = PendingIntent.getBroadcast(
                context, id.hashCode(), intent, PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            )
            if (pendingIntent != null) {
                val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as android.app.AlarmManager
                alarmManager.cancel(pendingIntent)
                pendingIntent.cancel()
            }
            promise.resolve("Cancelled")
        } catch (e: Exception) {
            promise.reject("CANCEL_ERROR", e)
        }
    }

    @ReactMethod
    fun authenticateUser(promise: Promise) {
        val activity = getCurrentActivity() as? FragmentActivity
        if (activity == null) {
            promise.reject("AUTH_ERROR", "Activity is null or not a FragmentActivity")
            return
        }

        val executor = ContextCompat.getMainExecutor(activity)
        val biometricPrompt = BiometricPrompt(activity, executor,
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    super.onAuthenticationSucceeded(result)
                    promise.resolve(true)
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    super.onAuthenticationError(errorCode, errString)
                    promise.reject("AUTH_ERROR", errString.toString())
                }

                override fun onAuthenticationFailed() {
                    super.onAuthenticationFailed()
                }
            })

        val promptInfoBuilder = BiometricPrompt.PromptInfo.Builder()
            .setTitle("Unlock CentiQ")
            .setSubtitle("Secure your financial data")
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.DEVICE_CREDENTIAL)

        // Android API requirement: setNegativeButtonText must NOT be called if DEVICE_CREDENTIAL is allowed.
        // The system will provide its own "Use PIN/Password" or "Cancel" button.
        
        val promptInfo = promptInfoBuilder.build()

        activity.runOnUiThread {
            biometricPrompt.authenticate(promptInfo)
        }
    }
}
