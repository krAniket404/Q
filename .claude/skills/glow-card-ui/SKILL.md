---
name: glow-card-ui
description: Design and build interfaces in a premium dark "glow card" style - near-black screens, cinematic product imagery, rounded cards with a saturated rim and a dark pool inside (sage, orchid, cobalt, ember), frosted pill controls, thin rounded Nunito type, spindle bar charts and capsule fan gauges. Use this skill whenever the user asks for a glow-card, inverted-glow, vignette-gradient, smart-ring or premium wellness-app look, refers to design-2.jpeg or "the ring app / health tracking style", or wants a mobile screen, dashboard, onboarding, card, stat tile or chart restyled to match it, on the web or in React Native.
---

# Glow-card UI

The look: a black room in which a few coloured panels glow at their edges. The screen is nearly black, one realistic object is lit out of the darkness, and colour lives only in the cards. Everything else is thin white type and smoky green glass.

The reference is `references/source.jpeg` (three phone screens). View it before starting; it settles questions this text does not.

## Files

- `assets/template.html`: the three reference screens rebuilt for another subject. Start web work by copying it with `glowkit.js`, then replace the content.
- `assets/glowkit.js`: geometry for the spindle chart and fan gauge, as plain shapes or SVG strings.
- `assets/GlowCard.tsx`: React Native card and gauge, with no extra dependencies.
- `references/react-native.md`: read when the target is React Native.

## The signature: inverted glow

Ordinary gradient cards are bright in the middle. These are the reverse: **saturated at the rim, with a soft dark pool inside**, like light leaking around a blurred black shape. Getting this right matters more than anything else here.

- Use a flat edge colour with an elliptical radial gradient of the core colour over it. Hold the core solid to about 28%, then fade through several alpha stops. Two stops alone look like a cheap spotlight.
- The pool should nearly fill the card, leaving the rim brightest at the corners.
- The pool can move. Centre it for plain tiles, shift it right for variety (Steps), or put it behind the chart so the graphic gets the darkest ground.
- One card per screen may instead use a plain diagonal blend (dusk), usually the one holding a product image.

| Glow | Edge | Core | White text on bare edge |
|---|---|---|---|
| Sage | `#5f7a73` | `#04040f` | 4.7:1 |
| Orchid | `#bd709f` | `#66133f` | 3.5:1 |
| Cobalt | `#28427f` | `#02020c` | 9.7:1 |
| Ember | `#a04b39` | `#521407` | 5.9:1 |
| Dusk | `#4d4358` → `#8a5b67` → `#c06f79`, 100° | none | 3.6:1 at the pink end |

To add a hue, pick a muted mid-tone edge and a core that is either near-black (cool hues) or a very deep version of the edge (warm hues). Avoid neon.

## Other tokens

| Role | Value |
|---|---|
| Screen | `#020203` |
| Canvas behind phone mockups | `#272322` |
| Text / secondary text | `#ffffff` / white at 78% |
| Glass fill / selected glass | `#283432` / `#3c4b48` |
| Glass rim | 1px inner line, white at 14% |
| Plain secondary button | `#2e2d33` |
| Chart hot / dim | `#e0371a` / `#f0a08c` at 45% |
| Gauge on / off | `#05b095` / `#a3b8b2` |

Sizes are for a 393pt wide phone, measured from the reference:

- Side margin 17. Gap between tiles 8, between stacked cards 12. Card padding 18.
- Card radius 28, with continuous (squircle) corners where supported.
- Tile about 176 x 145. Full-width card 223 to 262 tall.
- Pill button 52 tall, round icon button 50, segmented control 50, chip 30 (extend its touch area to 44).

## Type

**Nunito**, for its rounded ends. Keep weights light; the calm comes from 300 to 500, with 600 only for a gauge value or one card title.

| Use | Size / weight |
|---|---|
| Onboarding title | 40, first line 300, second line 500 |
| Home claim | 34 / 400, two or three short lines |
| Screen title, card title | 20-21 / 500 |
| Metric value | 30 / 400, unit at 13 on the same baseline |
| Labels, body, buttons | 15 / 400-500 |
| Chips, axis, captions | 13 / 400 |

Use title or sentence case, never all caps. Hierarchy comes from size and weight, not from grey shades or coloured text.

## Screen patterns

1. **Onboarding.** The object fills the upper 60% on a dark set with faint diagonal light beams, and melts into black. Then a two-weight title, one sentence, and two full-width pills: glass for the main action, plain for skip.
2. **Home.** Avatar and greeting on the left, round bell on the right. The object sits right of centre, and the large claim overlaps its faded base at lower left. A 2 x 2 tile grid ends the screen, each tile a different glow.
3. **Detail.** Round back button, centred title, segmented control, then full-width cards in different glows. Let the last card run off the bottom to invite scrolling.

A floating glass tag touches the hero object (a small icon card, or a status pill tilted about -16°). It names something true about the object. Use one per hero.

## Components

- **Metric tile:** label top left, value and unit bottom left, pool between them. No icon, no trend arrow.
- **Full-width card:** title left and outlined chip right (`View all ›`), an optional small subtitle, one graphic, then a footer row spread edge to edge (axis labels, or white dots with values).
- **Glass control:** smoky green fill, hairline rim, faint inner light. Use backdrop blur only when it floats over imagery.
- **Selected segment:** a lighter glass pill filling its third of the track.
- **Icons:** thin outline, rounded ends, about 1.6 stroke at 22px.

## Charts

| Data | Form | glowkit |
|---|---|---|
| Two opposed series over time (in/out, high/low) | Spindles: mirrored thin bars split by a pair of dots | `spindles` |
| Score or share of a goal | Fan of 11 tapered capsules, value in the mouth | `fan` |
| A few parts or zones | White dot and value, in a footer row | markup |

- No gridlines, axis lines or chart borders.
- The reference alternates hot and dim bars for rhythm. With real data, let hot mean something (the dominant side, today, over the limit) and say what it means nearby.
- The fan rounds to the nearest of 11 steps, so always print the exact value.
- White dots cannot identify categories. If the parts need names, write them.
- Give every chart a text label for screen readers.

## Imagery

The hero object carries half the mood. Use a real cut-out photo or render: single subject, dark set, rim-lit, fading to black at the bottom. If there is none, ask for one or build a simple lit form as the template does. For a product with no physical object, choose one that stands for it (a card, a coin, a key). Do not fill the gap with emoji, flat illustration or abstract blobs.

## Motion

Slow and soft: cards fade up 8 to 12px in sequence, the pool drifts slightly, capsules light one after another, the segment pill slides. 250 to 500ms, ease-out, no bounce. Respect reduced-motion settings.

## Adapting it

- **Colour is identity here, not status.** Ember does not mean danger. Keep one glow per metric across screens, and state problems in words.
- **Contrast:** on orchid and the pink end of dusk, small white text falls below 4.5:1. Put it over the pool, or darken the edge (orchid `#a3568a` gives about 4.9:1).
- **Dense screens** (lists, forms, settings): use black ground, `#14181a` rows and glass controls, with at most one glow card as a summary. A list of glowing rows is exhausting.
- **Wide screens:** keep cards at 340 to 420px wide and add columns instead of stretching them.
- **Existing products:** map these tokens onto the theme system, and ask before replacing the brand font or accent everywhere.
- Use the user's own content. The ring, the hand, "Jerome Bell" and the health metrics belong to the reference, not the style.

## Check before finishing

Render it and look at a screenshot beside `references/source.jpeg`, at 360px wide too:

- Are cards brighter at the rim than in the middle, with no visible gradient ring?
- Do neighbouring cards have different glows, and is the screen otherwise black?
- Is all small text readable over the rim?
- Does anything overflow or get cut off on the right?
- Did Nunito load?
