# React Native notes

**Cards and gauge.** Copy `assets/GlowCard.tsx` into the project. It draws the pool with `experimental_backgroundImage`, which needs the New Architecture and a version whose `processBackgroundImage.js` handles `radial-gradient`:

    grep -c "radial-gradient" node_modules/react-native/Libraries/StyleSheet/processBackgroundImage.js

If that prints 0, use a gradient already in the project (Skia, `react-native-svg` `RadialGradient`), or export each pool as a PNG stretched behind the content. Ask before adding a native module. The property is marked experimental, so keep it inside this one component.

```tsx
<GlowCard glow="ember" at="74% 50%" style={{ height: 145, justifyContent: 'space-between' }}>
  <Text style={label}>Steps</Text>
  <Text style={value}>1604</Text>
</GlowCard>
```

The dusk card is a plain `View` with `experimental_backgroundImage: 'linear-gradient(100deg, #4d4358, #8a5b67 50%, #c06f79)'`.

**Gauge.** `FanGauge` uses plain views, so its capsules are not tapered. For the taper, draw the `d` paths from `glowkit.fan()` if `react-native-svg` is installed.

**Spindles.** `glowkit.spindles()` returns rectangles. Map them to absolutely positioned `View`s with `borderRadius: w / 2`, computed in `useMemo`. Measure the width with `onLayout`.

**Corners.** `borderCurve: 'continuous'` gives squircles on iOS and is ignored on Android.

**Glass.** Use the solid fill `#283432` with a 1px `#ffffff24` border. Real blur needs a native module; for a tag floating over imagery, `#2b3533d9` is close enough.

**Fonts.** Bundle static Nunito files (Light, Regular, Medium, SemiBold). Android: `android/app/src/main/res/font/` with names like `nunito_medium.ttf`, where the filename is the `fontFamily`. iOS: add to the target and `UIAppFonts`, and use the PostScript name. Do not set `fontWeight` alongside a static cut.

**Layout.** Two tiles per row down to 320pt. Give values `numberOfLines={1}` and `adjustsFontSizeToFit`, since currency runs longer than "80". Use `minHeight` rather than `height` where users may enlarge text.

**Theme.** If the app has a theme object, add this as a new entry rather than hardcoding colours in screens, and keep semantic success, warning and danger colours separate from the glows.
