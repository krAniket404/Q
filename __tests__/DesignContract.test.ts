import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '..');
const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(e.name) ? [p] : [];
});
const files = [path.join(ROOT, 'App.tsx'), ...walk(path.join(ROOT, 'src'))].filter(f => !/SvgAreaChart|WebViewChart/.test(f));
const rel = (f: string) => path.relative(ROOT, f).split(path.sep).join('/');   // forward slashes on every system, Windows included
const code = (f: string) => fs.readFileSync(f, 'utf8').split('\n').filter(l => !l.trim().startsWith('//') && !l.trim().startsWith('*') && !l.trim().startsWith('/*'));

// Files allowed to hold their own timing, and why.
const OWN_TIMING = new Set([
  'src/theme/motion.ts',                  // the one place
  'src/components/MonthlyWrapModal.tsx',  // a story that advances by itself, timed to be read
]);

test('there are no pop-up alerts anywhere', () => {
  const bad = files.filter(f => code(f).some(l => /\bAlert\.alert\b|\bAlert\.prompt\b/.test(l)));
  expect(bad.map(rel)).toEqual([]);
});

test('no file writes its own duration or easing curve', () => {
  const bad = files.filter(f => !OWN_TIMING.has(rel(f))).filter(f => code(f).some(l => /\bduration:\s*\d/.test(l) || /Easing\.(bezier|cubic|quad|exp|out|in)\b/.test(l)));
  expect(bad.map(rel)).toEqual([]);
});

test('layout changes go through settleLayout(), not presets', () => {
  const bad = files.filter(f => rel(f) !== 'src/theme/motion.ts').filter(f => code(f).some(l => /LayoutAnimation\.(Presets|configureNext)/.test(l)));
  expect(bad.map(rel)).toEqual([]);
});

test('every cover-the-screen layer is drawn by Panel, so they all open and close the same way', () => {
  const bad = files.filter(f => rel(f) !== 'src/components/ui/Panel.tsx').filter(f => code(f).some(l => /<Modal\b/.test(l) || /animationType=/.test(l)));
  expect(bad.map(rel)).toEqual([]);
});
