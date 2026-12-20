# React Native notes

**Graphics.** `dotkit.js` has no DOM dependency except `svg()`, which returns a web string. In React Native, use `toPaths()` with `react-native-svg`. Check that it is listed in `package.json` (importing it somewhere is not proof) and ask before adding it, since it is a native module and needs a rebuild.

```tsx
import React from 'react';
import Svg, { Path } from 'react-native-svg';
import dotkit from './dotkit';

const TONES: Record<string, string> = { hi: '#f2f2f0', mid: '#8f9192', lo: '#4b4d4f', accent: '#ff4014' };
type Dot = { x: number; y: number; r: number; t: string };

export function DotGraphic({ dots, width, height, label }: { dots: Dot[]; width: number; height: number; label: string }) {
  const paths: Record<string, string> = dotkit.toPaths(dots);
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} accessible accessibilityLabel={label}>
      {Object.entries(paths).map(([tone, d]) => <Path key={tone} d={d} fill={TONES[tone]} />)}
    </Svg>
  );
}
```

Compute dots in `useMemo`. Without `react-native-svg`, absolutely positioned round `View`s work for small graphics (up to roughly 100 dots); beyond that the view count gets expensive.

**Fonts.** React Native does not reliably support variable font axes, so bundle static files: a rounded ExtraBold cut of Doto, plus Share Tech Mono. Android: `android/app/src/main/res/font/` with lowercase underscore names, where the filename is the `fontFamily`. iOS: add to the Xcode target and `UIAppFonts`, then use the font's PostScript name. Do not set `fontWeight` alongside a static cut, or Android may swap the font.

**Surfaces.** Gradients need a library or an SVG `LinearGradient`. If neither is available, use flat `#121315` panels on a `#252525` ground; the style survives without the glow, though it loses some warmth. Use `elevation` on Android and `shadow*` on iOS.

**Layout.** On phones, use two columns only if each card is at least 160pt wide. At that width drop the hero to about 30 and limit the footer to two readouts. Let long values shrink with `adjustsFontSizeToFit` and `numberOfLines={1}`.

**Theme.** If the app has a theme object, add this as a new theme entry rather than hardcoding colours in components, and keep semantic success/warning/danger colours separate from the accent.
