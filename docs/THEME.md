# Q theme: glow cards

A near-black room, one lit metal coin, and a few cards that glow at the rim with a dark pool inside. Type is thin, white and rounded. The style guide is the `glow-card-ui` skill in `.claude/skills`.

## Rules

- **Colour is identity, not status.** Each metric keeps one glow everywhere: wellness sage, subscriptions orchid, forecast and budget cobalt, savings and "where it went" ember, streaks amber, 24-hour rule plum, repeat payments slate, persona and "noticed" dusk. Problems are stated in words.
- **Categories have colours too.** Each spending category keeps one colour and icon everywhere (`src/theme/categoryColors.ts`): Dining amber, Groceries sage, Shopping orchid, Travel cobalt, Entertainment plum, Bills slate, Health teal, Personal care dusk, Other grey. The rim colour sits behind a white icon in an `IconBadge`; the brighter tint colours bars, dots and the Spend mix. No tint is red, so red-orange still means over the limit.
- List rows can carry an `IconBadge` in a glow colour (Coach questions, Settings rows). It labels the row; it never signals a problem.
- Glow cards are for numbers and charts. Lists, forms and settings use flat `theme.glass` panels.
- On a glow card all text is `textPrimary`. Grey and coloured text are too faint on the rim.
- The hot colour (`theme.accent`) marks the bar or dot to look at: the peak day, an impulse, over the limit. Say nearby what it means.
- Home tiles show one number each and open a sheet with the rest. Add detail to the sheet, not the tile.
- Sentence case, never all caps. Text people need to read is 13px or larger.

## Colour themes

Theme `q` is the default. Haldi (turmeric), Rani (magenta) and Mor (peacock) are optional (More, then Theme): each has its own room colour, cream type, accent and a full set of card colours (`glows`, `tints` in `themes.ts`), so each metric and category keeps its own colour. A theme without `glows` uses the default cards. Any new set must keep its type at 4.5:1 on every rim; `__tests__/Palettes.test.ts` checks that. The lit coin and light beams are shown only on `q`, as for the other themes.

## Files

- `src/theme/glows.ts`: the glows. `tokens.ts`, `themes.ts`, `typography.ts`: colours, sizes, fonts. Theme `q` is the default; the other themes keep their own background and accent, and the monochrome one gets grey glows.
- `src/components/ui/`: `Text` (use instead of React Native's), `Card` (`glow="sage"` or flat), `FanGauge`, `ShareBar`, `Money`, `Button`, `RoundButton`, `Segmented`, `Toggle`, `Stepper`, `Field`, `Sheet`, `DetailHeader`.
- `src/components/Coin.tsx`: the coin, the light beams behind it and the floating tag. `QCore` is the coin as a status mark.
- `src/components/home/InsightCards.tsx`: the swipeable "What Q sees" cards, one figure each.
- `src/lib/spindles.ts`: the mirrored bars of the 30-day chart.
- `src/components/home/ForecastChart.tsx`: the animated month forecast, drawn with plain Views. `src/lib/forecast.ts` works out the figures for both Home and Coach.
- `src/lib/homeCards.ts`: what Home can show, the order and the default set. People still on an old default move to the new one once; any other selection is kept.

Glows use `experimental_backgroundImage`, which is built into React Native. It is marked experimental, so keep it inside `glows.ts` and `Coin.tsx` (the tab bar fade is the one other use).

## Fonts

Nunito in four static weights (SIL OFL, see `NUNITO_LICENSE.txt`), cut from the full family because the usual web download has no rupee sign. Files are in `android/app/src/main/res/font` and are registered by name in `MainApplication.kt`; without that, Android silently uses the system font. A new font needs a native rebuild. iOS needs the same .ttf files in the Xcode target and `UIAppFonts` in Info.plist. That is not done, so iOS falls back to the system font.

## Dark and light

Five palettes: Q Intelligence (default), Haldi, Rani, Mor and Monochrome. Each has a dark and a light version (`THEMES` and `LIGHT_THEMES` in `src/theme/themes.ts`). The choice is two settings: the palette and the appearance (Dark, Light, or Match phone), both in More → Appearance. `themeFor(id, appearance, systemIsDark)` picks the one to draw with, and an unknown or removed id falls back to Q Intelligence.

Light cards are pale (soft coloured rim, near-white pool) with dark type, so components keep using `theme.textPrimary` everywhere. Anything that was white on a dark card now reads from the theme: `dim`, `unlit`, `overlay`, `overlayLine`. Do not hard-code white or `rgba(255,255,255,...)` in a component. `__tests__/LightMode.test.ts` checks contrast for every palette in both modes.

The sign-in screens are still always dark.
