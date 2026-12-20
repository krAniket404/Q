/** Everything Home can show, in reading order. Tiles are one number each and open on tap; the rest are full-width cards below them. */
export const HOME_CARDS = [
  { id: 'wellness', name: 'Wellness score', tile: true },
  { id: 'subs', name: 'Subscriptions', tile: true },
  { id: 'forecast', name: 'Month forecast', tile: true },
  { id: 'goals', name: 'Savings', tile: true },
  { id: 'streaks', name: 'Streaks', tile: true },
  { id: 'vault', name: '24-hour rule', tile: true },
  { id: 'repetitive', name: 'Repeat payments', tile: true },
  { id: 'persona', name: 'Persona', tile: true },
  { id: 'chart', name: 'Week', tile: false },
  { id: 'heatmap', name: 'Last 30 days', tile: false },
  { id: 'feed', name: 'What Q sees', tile: false },
];

/** Home starts with four tiles and two charts; the rest are one tap away in "Choose what shows here". */
export const DEFAULT_PINS = ['wellness', 'subs', 'forecast', 'goals', 'chart', 'heatmap'];
export const LAYOUT_VERSION = 3;
const OLD_DEFAULT = ['wellness', 'chart', 'heatmap', 'subs', 'goals']; // version 2

/**
 * Which cards to show after loading saved state. Someone still on an old default never chose it, so they move to the
 * current one: before version 2 that was "everything on", in version 2 it was OLD_DEFAULT. Any other selection is kept.
 */
export function pinsFromSaved(saved: { pinnedFeatures?: string[]; layoutVersion?: number }): string[] {
  const pins = saved.pinnedFeatures;
  if (!Array.isArray(pins)) { return DEFAULT_PINS; }
  const has = (ids: string[]) => ids.every(id => pins.includes(id));
  const untouched = (!saved.layoutVersion && has(HOME_CARDS.map(c => c.id))) || (saved.layoutVersion === 2 && pins.length === OLD_DEFAULT.length && has(OLD_DEFAULT));
  return untouched ? DEFAULT_PINS : pins;
}
