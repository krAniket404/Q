// Shared design tokens for the glow-card look: a near-black room, cards that glow at the rim, smoky green glass controls.
export const Palette = {
  bg: '#14100D',
  panel: '#1E1813',      // flat rows and form fields
  glass: '#2E251C',      // buttons, segmented controls
  glassBar: '#241D16',   // tab bar
  glassLit: '#43372A',   // the selected segment
  plain: '#2E2923',      // secondary buttons
  ink: '#FFFFFF',
  silver: '#C7C7C9',     // captions, sentences
  smoke: '#A6A8AB',      // placeholders, fine print
  hot: '#F0492B',        // the one bar or dot to look at; it does not mean "error"
  on: '#05B095',         // gauges and switches
  mint: '#6FD6C2',
  amber: '#E8BC72',      // caution, always with words
  red: '#FF9480',        // something is wrong, always with words
};

/** Bars and dots on a glow card that are present but not the point. Too faint for text. */
export const DIM = 'rgba(255,255,255,0.30)';
/** Empty track behind a bar or gauge. */
export const UNLIT = 'rgba(255,255,255,0.14)';

// Never go below `micro` for text users need to read.
export const TypeScale = { micro: 13, label: 15, body: 16, lead: 20, value: 30, title: 34, hero: 44 };
export const RADIUS = 28;
export const GUTTER = 17;

export type QCoreState = 'idle' | 'analyzing' | 'noticed' | 'warning' | 'insight' | 'success';
