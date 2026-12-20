package com.centiq

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.res.ResourcesCompat

/** The calm screen shown instead of a paused app. Built in code so it needs no layout files. */
class BlockedActivity : Activity() {
    private var pkg = ""
    private var label = ""
    private val ui = Handler(Looper.getMainLooper())

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        read(intent)
        build()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        read(intent)
        ui.removeCallbacksAndMessages(null)
        build()
    }

    override fun onStop() {
        super.onStop()
        ui.removeCallbacksAndMessages(null)
        finish()
    }

    @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
    override fun onBackPressed() { goHome() }

    private fun read(i: Intent?) {
        pkg = i?.getStringExtra(EXTRA_PKG) ?: ""
        label = i?.getStringExtra(EXTRA_LABEL) ?: "this app"
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun font(id: Int): Typeface = ResourcesCompat.getFont(this, id) ?: Typeface.DEFAULT

    private fun text(s: String, size: Float, bold: Boolean, color: Int): TextView {
        val t = TextView(this)
        t.text = s
        t.textSize = size
        t.setTextColor(color)
        t.gravity = Gravity.CENTER
        t.typeface = font(if (bold) R.font.nunito_medium else R.font.nunito_regular)
        return t
    }

    private fun button(s: String, filled: Boolean): Button {
        val b = Button(this)
        b.text = s
        b.isAllCaps = false
        b.textSize = 16f
        b.minHeight = dp(52)
        val bg = GradientDrawable()
        bg.cornerRadius = dp(28).toFloat()
        bg.setColor(Color.parseColor(if (filled) "#283432" else "#2E2D33"))
        if (filled) bg.setStroke(dp(1), Color.parseColor("#24FFFFFF"))
        b.setTextColor(Color.WHITE)
        b.typeface = font(R.font.nunito_medium)
        b.background = bg
        return b
    }

    private fun build() {
        val cfg = Blocker.load(this)
        val root = LinearLayout(this)
        root.orientation = LinearLayout.VERTICAL
        root.gravity = Gravity.CENTER
        root.setBackgroundColor(Color.parseColor("#020203"))
        root.setPadding(dp(32), dp(48), dp(32), dp(48))

        root.addView(text("Q paused $label", 28f, true, Color.WHITE))
        val body = text("You asked Q to keep this closed right now. It opens again when your block ends.", 16f, false, Color.parseColor("#C7C7C9"))
        body.setPadding(0, dp(14), 0, dp(32))
        root.addView(body)

        val home = button("Take me home", true)
        home.setOnClickListener { goHome() }
        root.addView(home, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))

        val used = Blocker.passesUsedToday(this)
        val left = if (cfg == null) 0 else cfg.maxPasses - used
        val note = text("", 14f, false, Color.parseColor("#C7C7C9"))
        note.setPadding(0, dp(20), 0, dp(8))
        val need = button("I really need it", false)
        val gap = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        gap.topMargin = dp(14)

        if (cfg == null || cfg.maxPasses <= 0) {
            note.text = "This block has no breaks."
            root.addView(note)
        } else if (left <= 0) {
            note.text = "You have used today's breaks."
            root.addView(note)
        } else {
            root.addView(need, gap)
            root.addView(note)
            need.setOnClickListener { startWait(cfg.waitSeconds, cfg.passMinutes, left, need, note) }
        }
        setContentView(root)
    }

    private fun startWait(seconds: Int, minutes: Int, left: Int, btn: Button, note: TextView) {
        btn.isEnabled = false
        btn.alpha = 0.5f
        var remaining = seconds
        val step = object : Runnable {
            override fun run() {
                if (remaining > 0) {
                    note.text = "Take a slow breath. You can decide in $remaining s."
                    remaining--
                    ui.postDelayed(this, 1000)
                } else {
                    note.text = "Still want it? That is fine. This uses 1 of your $left breaks today."
                    btn.text = "Open $label for $minutes min"
                    btn.alpha = 1f
                    btn.isEnabled = true
                    btn.setOnClickListener {
                        Blocker.grantPass(this@BlockedActivity, pkg, minutes)
                        packageManager.getLaunchIntentForPackage(pkg)?.let { startActivity(it) }
                        finish()
                    }
                }
            }
        }
        step.run()
    }

    private fun goHome() {
        Blocker.log(this, pkg, "home")
        startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        finish()
    }

    companion object {
        const val EXTRA_PKG = "pkg"
        const val EXTRA_LABEL = "label"
    }
}
