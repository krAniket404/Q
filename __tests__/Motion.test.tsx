import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Text as RNText } from 'react-native';
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
import ConfirmButton from '../src/components/ui/ConfirmButton';
import StatusStrip, { showStatus } from '../src/components/ui/StatusStrip';
import AnimatedNumber from '../src/components/AnimatedNumber';
import { Motion } from '../src/theme/motion';
import { THEMES } from '../src/theme/themes';

const theme = THEMES.q;
const mount = (el: React.ReactElement) => { let r!: renderer.ReactTestRenderer; act(() => { r = renderer.create(el); }); return r; };
const words = (n: any): string => (n == null ? '' : typeof n === 'string' ? n : Array.isArray(n) ? n.map(words).join('') : words(n.children));
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('ConfirmButton: a question without a pop-up', () => {
  test('first tap arms it in place, second tap does it', () => {
    const onConfirm = jest.fn();
    const r = mount(<ConfirmButton label="Log out" confirmLabel="Tap again to log out" onConfirm={onConfirm} theme={theme} />);
    const btn = () => r.root.findByProps({ accessibilityRole: 'button' });
    expect(words(r.toJSON())).toMatch(/Log out/);
    act(() => btn().props.onPress());
    expect(onConfirm).not.toHaveBeenCalled();
    expect(words(r.toJSON())).toMatch(/Tap again to log out/);
    act(() => btn().props.onPress());
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(words(r.toJSON())).toMatch(/^Log out/);
  });
  test('it disarms itself, so a stray later tap does nothing', () => {
    const onConfirm = jest.fn();
    const r = mount(<ConfirmButton label="Remove" onConfirm={onConfirm} theme={theme} />);
    act(() => r.root.findByProps({ accessibilityRole: 'button' }).props.onPress());
    act(() => { jest.advanceTimersByTime(Motion.armed + 10); });
    expect(words(r.toJSON())).toMatch(/Remove/);
    act(() => r.root.findByProps({ accessibilityRole: 'button' }).props.onPress());
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('StatusStrip: telling without stopping', () => {
  test('shows the text, takes no touches, and does not block anything', () => {
    const r = mount(<StatusStrip theme={theme} />);
    act(() => showStatus('Moved ₹500 into Trip.'));
    const root = r.toJSON() as any;
    expect(root.props.pointerEvents).toBe('none');
    expect(words(root)).toMatch(/Moved ₹500 into Trip/);
    act(() => { jest.advanceTimersByTime(Motion.hold + Motion.duration + 50); });
  });
  test('showing a status with none mounted is harmless', () => {
    expect(() => showStatus('nobody is listening')).not.toThrow();
  });
});

test('a number starts at its value, not at zero', () => {
  const r = mount(<AnimatedNumber value={1234} />);
  expect(words(r.toJSON())).toBe('1,234');
});

test('one curve and one length', () => {
  expect(Motion.duration).toBe(280);
  expect(typeof Motion.ease).toBe('function');
  expect(Motion.ease(0)).toBeCloseTo(0, 5);
  expect(Motion.ease(1)).toBeCloseTo(1, 5);
  expect(Motion.ease(0.2)).toBeGreaterThan(0.2);   // starts fast, settles gently
});
