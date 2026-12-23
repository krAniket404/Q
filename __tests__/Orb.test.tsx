import React from 'react';
import renderer, { act } from 'react-test-renderer';
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('../src/components/AnimatedNumber', () => 'AnimatedNumber');
import { Orb, contrast, mix, orbColor, orbLook, withAlpha } from '../src/components/Orb';
import { Beams, FloatingTag } from '../src/components/Coin';
import HomeHeader from '../src/components/home/HomeHeader';
import { LIGHT_THEMES, THEMES } from '../src/theme/themes';

const processBackgroundImage = require('react-native/Libraries/StyleSheet/processBackgroundImage').default;
const mount = (el: React.ReactElement) => { let r!: renderer.ReactTestRenderer; act(() => { r = renderer.create(el); }); return r; };
const IDS = ['q', 'haldi', 'rani', 'mor', 'none'];

test('colour helpers', () => {
  expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  expect(mix('#102030', '#102030', 0.7)).toBe('#102030');
  expect(withAlpha('#FF0000', 1)).toBe('#FF0000ff');
  expect(withAlpha('#FF0000', 0)).toBe('#FF000000');
});

describe.each(IDS)('orb in %s', id => {
  test.each([['dark', THEMES], ['light', LIGHT_THEMES]] as const)('%s: every layer is a gradient React Native can parse', (_m, set) => {
    const L = orbLook(set[id]);
    (['sphere', 'haze', 'floor'] as const).forEach(k => { const [g] = processBackgroundImage(L[k]); expect(g.type).toBe('radial-gradient'); expect(g.colorStops.length).toBeGreaterThanOrEqual(3); });
    expect(processBackgroundImage(L.flare)[0].type).toBe('linear-gradient');
  });
});

test('each palette glows in its own colour; monochrome is white on dark and near-black on light', () => {
  expect(orbColor(THEMES.rani)).toBe(THEMES.rani.accent);
  expect(orbColor(THEMES.mor)).toBe(THEMES.mor.on);
  expect(orbColor(LIGHT_THEMES.mor)).toBe(LIGHT_THEMES.mor.accent);
  expect(orbColor(THEMES.none)).toBe('#F5F5F2');
  expect(orbColor(LIGHT_THEMES.none)).toBe('#3A3835');
  expect(new Set(['q', 'haldi', 'rani', 'mor'].map(i => orbColor(THEMES[i]))).size).toBe(4);
});

test('the orb renders, is hidden from screen readers and takes no touches', () => {
  let r!: renderer.ReactTestRenderer;
  act(() => { r = renderer.create(<Orb size={150} />); });
  const root = r.toJSON() as any;
  expect(root.props.pointerEvents).toBe('none');
  expect(root.props.accessible).toBe(false);
  act(() => r.unmount());
});

test('the Q sits in the orb, and can be left out', () => {
  expect(mount(<Orb size={150} />).root.findAllByProps({ testID: 'q-mark' }).length).toBeGreaterThan(0);
  expect(mount(<Orb size={150} mark={false} />).root.findAllByProps({ testID: 'q-mark' }).length).toBe(0);
});

test('the Q stands out from the core of the orb (3:1, it is a large mark) in every palette, in both modes', () => {
  ['q', 'haldi', 'rani', 'mor'].forEach(id => [THEMES, LIGHT_THEMES].forEach(set => {
    const L = orbLook(set[id]);
    expect([id, set[id].mode, contrast(L.ink, L.core) >= 3]).toEqual([id, set[id].mode, true]);
  }));
});

test('the home header shows the orb and the tag, and no longer uses the coin', () => {
  let r!: renderer.ReactTestRenderer;
  act(() => { r = renderer.create(<HomeHeader greeting="Hi" monthSpend={1000} todaySpend={320} onWrap={() => {}} theme={THEMES.q} />); });
  expect(JSON.stringify(r.toJSON())).toMatch(/₹320 today/);
  expect(JSON.stringify(r.toJSON())).not.toMatch(/coin/i);
  act(() => r.unmount());
});

test('beams follow the palette in dark, and are off in light and monochrome', () => {
  const dark = mount(<Beams theme={THEMES.haldi} />).toJSON() as any;
  expect(dark.props.style[1].experimental_backgroundImage).toMatch(/linear-gradient/);
  expect(mount(<Beams theme={LIGHT_THEMES.q} />).toJSON()).toBeNull();
  expect(mount(<Beams theme={THEMES.none} />).toJSON()).toBeNull();
});

test('the tag reads on a light page too', () => {
  const r = mount(<FloatingTag theme={LIGHT_THEMES.q}>₹10 today</FloatingTag>);
  expect(JSON.stringify(r.toJSON())).toMatch(/#14110F/);
});

test('the Q stays inside the orb and its tail crosses the lower right of the ring', () => {
  const g = require('../src/components/Orb').qGeometry(150);
  expect(g.ring.left).toBeGreaterThan(0); expect(g.ring.left + g.ring.width).toBeLessThan(150);
  expect(g.tail.left + g.tail.width).toBeLessThan(150); expect(g.tail.top + g.tail.height).toBeLessThan(150);
  expect(g.tail.left + g.tail.width / 2).toBeGreaterThan(75); expect(g.tail.top).toBeGreaterThan(75);
});
