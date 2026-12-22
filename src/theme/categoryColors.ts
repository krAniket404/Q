import { GlowName, glowFor } from './glows';
import { Theme } from './themes';

/**
 * Every spending category keeps one colour on every screen, like the metrics do.
 * `glow` is the rim colour behind a white icon (white text stays at 4.5:1 on it); `tint` is the brighter
 * version for a bar or dot on a dark panel. No tint is red: red-orange stays the hot colour for "over the limit".
 */
export interface CategoryColor { glow: GlowName; tint: string; icon: string }

const COLORS: Record<string, CategoryColor> = {
  'Dining & Delivery': { glow: 'amber', tint: '#F2C67E', icon: 'silverware-fork-knife' },
  Groceries: { glow: 'sage', tint: '#9CCFBF', icon: 'basket-outline' },
  Shopping: { glow: 'orchid', tint: '#E59BCB', icon: 'shopping-outline' },
  Travel: { glow: 'cobalt', tint: '#8FB0F5', icon: 'car-outline' },
  Entertainment: { glow: 'plum', tint: '#B9A5F0', icon: 'movie-open-outline' },
  Bills: { glow: 'slate', tint: '#A9BCD6', icon: 'receipt' },
  Health: { glow: 'teal', tint: '#6FD6C2', icon: 'heart-pulse' },
  'Personal Care': { glow: 'dusk', tint: '#E8A7B5', icon: 'face-woman-shimmer-outline' },
  Income: { glow: 'teal', tint: '#6FD6C2', icon: 'arrow-bottom-left' },
};
const OTHER = { edge: '#55585A', tint: '#C7C7C9', icon: 'dots-horizontal-circle-outline' };

export interface CategoryLook { edge: string; tint: string; icon: string }

/** The colour and icon of a category. Unknown categories and the monochrome theme are grey. */
export function categoryLook(category: string | undefined, theme: Theme): CategoryLook {
  const c = category ? COLORS[category] : undefined;
  if (!c) { return OTHER; }
  if (theme.id === 'none') { return { ...OTHER, icon: c.icon }; }
  return { edge: glowFor(c.glow, theme).edge, tint: (c.glow !== 'dusk' && theme.tints?.[c.glow]) || c.tint, icon: c.icon };
}
