package com.centiq

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.common.assets.ReactFontManager
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
          add(SmsPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    // React Native does not look in res/font by itself. Names must match src/theme/typography.ts.
    ReactFontManager.getInstance().apply {
      addCustomFont(this@MainApplication, "nunito_light", R.font.nunito_light)
      addCustomFont(this@MainApplication, "nunito_regular", R.font.nunito_regular)
      addCustomFont(this@MainApplication, "nunito_medium", R.font.nunito_medium)
      addCustomFont(this@MainApplication, "nunito_semibold", R.font.nunito_semibold)
    }
    loadReactNative(this)
  }
}
