import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.setTimeout(30000);
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');

import { AccessibilityInfo, StyleSheet } from 'react-native';
import FloatingTabBar, { getTabBarVisible, stretchFor, onTabBarScroll, setTabBarVisible, TAB_BAR_CLEARANCE } from '../src/components/FloatingTabBar';
import { THEMES } from '../src/theme/themes';

beforeAll(() => { jest.useFakeTimers(); });
afterAll(() => { jest.useRealTimers(); });

const scroll = (y: number) => ({ nativeEvent: { contentOffset: { y } } } as any);

test('renders five tabs and reports presses', async () => {
  const onChange = jest.fn();
  let r: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    r = ReactTestRenderer.create(<FloatingTabBar active="dashboard" onChange={onChange} theme={THEMES.q} />);
  });
  const nodes = r!.root.findAll(n => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function');
  const labels = [...new Set(nodes.map(n => n.props.accessibilityLabel))];
  expect(labels).toEqual(['Home', 'Spend', 'Budget', 'Coach', 'More']);
  expect(nodes.find(n => n.props.accessibilityLabel === 'Home')!.props.accessibilityState.selected).toBe(true);
  expect(nodes.find(n => n.props.accessibilityLabel === 'Budget')!.props.accessibilityState.selected).toBe(false);
  await ReactTestRenderer.act(() => { nodes.find(n => n.props.accessibilityLabel === 'Budget')!.props.onPress(); });
  expect(onChange).toHaveBeenCalledWith('budgets');
  await ReactTestRenderer.act(() => r!.unmount());
});

test('bar hides when scrolling down and returns when scrolling up', () => {
  setTabBarVisible(1);
  onTabBarScroll(scroll(10));
  onTabBarScroll(scroll(200));
  expect(getTabBarVisible()).toBe(0);
  onTabBarScroll(scroll(150));
  expect(getTabBarVisible()).toBe(1);
  onTabBarScroll(scroll(400));
  onTabBarScroll(scroll(10));
  expect(getTabBarVisible()).toBe(1);
});

test('hiding the bar drives the slide animation without errors', async () => {
  let r: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    r = ReactTestRenderer.create(<FloatingTabBar active="coach" onChange={() => {}} theme={THEMES.q} />);
  });
  await ReactTestRenderer.act(() => { setTabBarVisible(0); jest.advanceTimersByTime(600); });
  await ReactTestRenderer.act(() => { setTabBarVisible(1); jest.advanceTimersByTime(600); });
  await ReactTestRenderer.act(() => r!.unmount());
});

test('content clearance is larger than the bar height', () => {
  expect(TAB_BAR_CLEARANCE).toBeGreaterThanOrEqual(66 + 14);
});

// Native animations do not report back in Jest, so this uses reduced motion: same landing spots, no glide.
test('with reduced motion the bubble goes straight to the active tab, undeformed', async () => {
  let r: ReactTestRenderer.ReactTestRenderer;
  const spy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const bar = (active: any) => <FloatingTabBar active={active} onChange={() => {}} theme={THEMES.q} />;
  await ReactTestRenderer.act(() => { r = ReactTestRenderer.create(bar('dashboard')); });
  await ReactTestRenderer.act(() => { r!.root.findAll(n => n.props.accessibilityRole === 'tablist')[0].props.onLayout({ nativeEvent: { layout: { width: 360 } } }); });
  const shape = () => {
    const n = r!.root.findAll(v => { const s = StyleSheet.flatten(v.props.style) as any; return s?.width === 72 && s?.transform?.length === 3; })[0];
    return (StyleSheet.flatten(n.props.style) as any).transform.map((t: any) => { const v: any = Object.values(t)[0]; return typeof v === 'object' ? v.__getValue() : v; });
  };
  expect(shape()).toEqual([0, 1, 1]);
  for (const [tab, i] of [['transactions', 1], ['settings', 4], ['dashboard', 0]] as const) {
    await ReactTestRenderer.act(() => { r!.update(bar(tab)); });
    expect(shape()).toEqual([i * 72, 1, 1]);
  }
  spy.mockRestore();
  await ReactTestRenderer.act(() => r!.unmount());
});

test('longer trips stretch the bubble more, up to half its width', () => {
  expect(stretchFor(1)).toBeLessThan(stretchFor(-2));
  expect(stretchFor(4)).toBe(0.5);
});
