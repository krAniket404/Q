import React from 'react';
import renderer, { act } from 'react-test-renderer';
import PullCord, { stretch, clicks, PULL } from '../src/components/ui/PullCord';
import ThemeVeil, { veil } from '../src/components/ui/ThemeVeil';
import { THEMES, LIGHT_THEMES } from '../src/theme/themes';

const mount = (el: React.ReactElement) => { let r!: renderer.ReactTestRenderer; act(() => { r = renderer.create(el); }); return r; };

test('a short tug does not switch; a full pull does', () => {
  expect(clicks(PULL - 1)).toBe(false);
  expect(clicks(PULL)).toBe(true);
  expect(clicks(-30)).toBe(false);
});

test('the cord resists, and has a hard stop', () => {
  expect(stretch(-10)).toBe(0);
  expect(stretch(40)).toBeLessThan(40);
  expect(stretch(5000)).toBeLessThanOrEqual(PULL * 1.5);
  expect(stretch(80)).toBeGreaterThan(stretch(40));
});

test('screen readers get a switch that reflects the room and flips it', () => {
  const onToggle = jest.fn();
  const dark = mount(<PullCord theme={THEMES.q} onToggle={onToggle} />).root.findByProps({ testID: 'pull-cord' });
  expect(dark.props.accessibilityRole).toBe('switch');
  expect(dark.props.accessibilityState).toEqual({ checked: true });
  act(() => dark.props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } }));
  expect(onToggle).toHaveBeenCalledTimes(1);
  expect(mount(<PullCord theme={LIGHT_THEMES.q} onToggle={onToggle} />).root.findByProps({ testID: 'pull-cord' }).props.accessibilityState).toEqual({ checked: false });
});

test('the veil takes the old room colour, and calling it with nothing mounted is harmless', () => {
  expect(() => veil('#14100D')).not.toThrow();
  const r = mount(<ThemeVeil />);
  act(() => veil('#14100D'));
  const v = r.root.findByProps({ testID: 'theme-veil' });
  expect(JSON.stringify(v.props.style)).toMatch(/#14100D/);
  expect(v.props.pointerEvents).toBe('none');
});
