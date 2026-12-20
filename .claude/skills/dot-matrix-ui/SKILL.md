---
name: dot-matrix-ui
description: Design and build interfaces in a dot-matrix instrument-panel style - matte near-black cards on a warm amber-to-charcoal glow, dotted LED numerals, graphics drawn entirely from small dots, numbered monospace labels, and a single orange-red accent. Use this skill whenever the user asks for a dot-matrix, dotted, LED, Nothing-OS-like, retro-tech, hardware or instrument-panel look, refers to design.jpeg or "the DeerFlow / AIoT dashboard style", or wants a dashboard, widget, card, stat tile, chart, icon, screen or poster restyled to match it, on the web or in React Native.
---

# Dot-matrix UI

The look is a wall of small physical instruments. Each card is a matte black device with an LED display, lit by warm light from the upper left. The warmth belongs to the room; the devices themselves are monochrome with one orange-red lamp. Most choices below follow from that picture, so use it to settle cases not covered here.

Look at `references/source.jpeg` before designing; it is the reference this style was taken from.

## Files

- `assets/template.html`: working page with tokens, card anatomy and six example cards. For web work, start from its CSS and replace the content. It loads `dotkit.js` from the same folder, so copy both.
- `assets/dotkit.js`: generates the dot graphics (rings, gauges, ripples, dotted lines, bars, waveforms, pixel art). Use it instead of placing dots by hand, since even spacing is what makes them look right.
- `references/react-native.md`: read when the target is React Native.

## Tokens

| Role | Value | Use |
|---|---|---|
| Glow | `#fee5bf` → `#e9be93` → `#a28571` | Page background, upper left |
| Ground | `#523f32` → `#252525` | Page background, falling away downward |
| Panel | `#181818` top → `#0b0e11` bottom | Card fill; warm near the light, cool away from it |
| Hi | `#f2f2f0` | Values, titles, primary dots |
| Mid | `#8f9192` | Captions, units, secondary dots |
| Lo | `#4b4d4f` | Unlit dots only; too faint for text |
| Hairline | `#3a3c3e` | Pill outlines, short dividers |
| Accent | `#ff4014` | The one live thing |
| Ok | `#6fcf7f` | Rare one-line success message |

Shape: card radius 18px, padding 20px, gap 18px. Cards are portrait or near-square (about 5:6). Depth comes from a soft drop shadow and a faint top edge highlight, with no visible border and no blur or translucency.

## Type

Two voices, kept separate:

- **Display: Doto** (Google Fonts, `ROND` 100, weight 800). Hero figures, secondary values, page title. Below about 24px its dots merge into mush, so use the label face there.
- **Label: Share Tech Mono**, regular weight. Titles, captions, pills, sentences. Uppercase for labels; sentence case for human messages ("All systems operational").

Create hierarchy with size and grey level rather than bold. Rough scale: page title 52, hero 46, value 26, card title 15, caption 13. Words run wider than figures, so a hero word ("THINKING...") needs about 32px in a 280px card.

## Card anatomy

1. **Header**: two-digit index plus uppercase title, `01 AGENT STATUS`. Optionally one status at the right (`LIVE`, `● REC`, an icon). Number cards in reading order.
2. **Hero** (optional): one large value with its caption *beneath* it.
3. **Graphic**: one dot drawing with generous empty space around it.
4. **Footer**: one to three readouts, caption *above* value, pinned to the bottom edge. One may be a pill or an icon.

Give each card one subject. If it needs two graphics, make two cards. Vary the graphic between neighbours: the set feels alive because a ring sits beside bars beside a waveform while the anatomy stays constant.

## Dot graphics

Choose the form from what the data means:

| Content | Form | dotkit |
|---|---|---|
| Share of a whole, level | Dotted ring with lit segment | `gauge`, `ring` |
| Amounts per period | Dot columns | `bars` |
| Trend | Dotted line, ringed marker on the key point | `scale` + `polyline` |
| Activity, audio, pulse | Mirrored waveform or ECG line | `wave`, `polyline` |
| Presence, playback, scanning | Concentric rings fading outward | `ripple` |
| An object or mascot | Dotted outline or filled pixel art | `polyline`, `bitmap` |
| Steps | Outlined circles joined by a hairline; done = accent with a check | plain SVG |

- Keep dot size and pitch constant within a graphic. Show emphasis by changing tone, not size.
- Dots are crisp and flat. Blurred neon glows turn the look into generic cyberpunk.
- Small controls (play, lock, speaker, check) are thin solid icons, because dotted ones are illegible at that size.
- Give data graphics a text label for screen readers (`svg()` takes one) and show the key number as text.

## The accent

Orange-red means "look here, this is live": the current bar, the peak, the recording lamp, the change figure. Aim for one accented idea per card, with some cards having none. It stops working once it is decoration.

It does **not** mean error; the reference uses it for "All systems operational" and "STABLE". So when something really is wrong, say it in words (`● OFFLINE 4%`, `FAILED`) instead of relying on the colour.

## Motion

Keep it like hardware: dots switching in steps, a blinking caret, a ring sweeping, a waveform ticking. Avoid bouncy easing and card lift effects. Respect reduced-motion settings.

## Adapting it

- The reference is a tilted poster. Build real interfaces flat; use a perspective tilt only for a poster or hero shot.
- Its white title on the bright glow is hard to read. Use dark ink (`#1d1612`) there, or move light text onto the dark area.
- Dense screens (long lists, forms, settings) should use the panels, label font and accent, but keep dot graphics to a header or summary. Long text in Doto is tiring to read.
- In an existing product, map these tokens onto its theme system and ask before replacing its brand accent or font everywhere.
- Use the user's own content. DeerFlow's name, slogan and card topics belong to the reference, not the style.

## Check before finishing

Render it and look at a screenshot, at phone width too:

- Does any hero text overflow its card?
- Squint: is there one accent point per card at most, and does each card have one clear focus?
- Are captions readable (13px or more, Mid or brighter)?
- Did Doto load? A fallback font loses the style.
