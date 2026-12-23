import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, Pressable, StyleSheet, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Text from './ui/Text';
import { Motion } from '../theme/motion';
import { Theme } from '../theme/themes';
import { Palette, TypeScale } from '../theme/tokens';
import { useReduceMotion } from '../hooks/useReduceMotion';

export type TabId = 'dashboard' | 'transactions' | 'budgets' | 'coach' | 'settings';
const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Home', icon: 'home-outline' },
  { id: 'transactions', label: 'Spend', icon: 'format-list-bulleted' },
  { id: 'budgets', label: 'Budget', icon: 'chart-donut' },
  { id: 'coach', label: 'Coach', icon: 'message-text-outline' },
  { id: 'settings', label: 'More', icon: 'dots-horizontal' },
];

// Bar visibility is shared state so any screen can drive it from its scroll handler.
let visible = 1; // 1 = shown, 0 = tucked away
const listeners = new Set<(v: number) => void>();
export const getTabBarVisible = () => visible;
export function setTabBarVisible(v: number) {
  if (v === visible) { return; }
  visible = v;
  listeners.forEach(l => l(v));
}

let lastY = 0;
/** Pass to a ScrollView/FlatList: hides the bar while reading down, brings it back on scroll up. */
export function onTabBarScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
  const y = e.nativeEvent.contentOffset.y;
  const dy = y - lastY;
  if (y < 40 || dy < -8) { setTabBarVisible(1); } else if (dy > 8) { setTabBarVisible(0); }
  lastY = y;
}

export const TAB_BAR_CLEARANCE = 150; // bottom padding scroll content needs so nothing hides behind the bar
const MOVE = { duration: Motion.duration, easing: Motion.ease, useNativeDriver: true };

// The bubble is elastic: it leaves by stretching towards the new tab, then gathers itself and is round again as it lands.
const EASE = Motion.ease;
export const GLIDE = Motion.duration;
const OUT = Math.round(Motion.duration * 0.4); // the part of the glide spent stretching; the rest is spent settling
/** How much longer the bubble gets, as a share of its width. Longer trips stretch it more. */
export const stretchFor = (tabs: number) => Math.min(0.5, 0.22 + 0.08 * Math.abs(tabs));

export default function FloatingTabBar({ active, onChange, theme }: { active: TabId; onChange: (t: TabId) => void; theme: Theme }) {
  const reduce = useReduceMotion();
  const [w, setW] = useState(0);
  const index = TABS.findIndex(t => t.id === active);
  const itemW = w / TABS.length;
  const x = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => { setTabBarVisible(1); }, [active]); // a new screen always starts with the bar visible

  const stretch = useRef(new Animated.Value(0)).current; // signed: positive when heading right
  const last = useRef(index);

  useEffect(() => {
    const trip = index - last.current;
    last.current = index;
    if (reduce || trip === 0) { x.setValue(index * itemW); stretch.setValue(0); return undefined; }
    const to = (value: Animated.Value, toValue: number, duration: number) => Animated.timing(value, { toValue, duration, easing: EASE, useNativeDriver: true });
    const a = Animated.parallel([
      to(x, index * itemW, GLIDE),
      Animated.sequence([to(stretch, Math.sign(trip) * stretchFor(trip), OUT), to(stretch, 0, GLIDE - OUT)]),
    ]);
    a.start();
    return () => a.stop(); // a new tap carries on from wherever the bubble is
  }, [index, itemW, reduce, stretch, x]);

  // Half of the extra length is added as movement, so the back edge stays put while the front edge reaches out.
  const bubble = {
    transform: [
      { translateX: Animated.add(x, Animated.multiply(stretch, (itemW - 8) / 2)) },
      { scaleX: stretch.interpolate({ inputRange: [-1, 0, 1], outputRange: [2, 1, 2] }) },
      { scaleY: stretch.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.6, 1, 0.6] }) },
    ],
  };

  useEffect(() => {
    const apply = (v: number) => {
      const to = v ? 0 : 140;
      if (reduce) { slide.setValue(to); return; }
      Animated.timing(slide, { toValue: to, ...MOVE }).start();
    };
    listeners.add(apply);
    return () => { listeners.delete(apply); };
  }, [reduce, slide]);

  return (
    <Animated.View style={[styles.wrap, { transform: [{ translateY: slide }] }]} pointerEvents="box-none">
      {/* Soft fade so content never collides with the bar */}
      <View style={[styles.fade, { experimental_backgroundImage: `linear-gradient(180deg, ${theme.bg}00 0%, ${theme.bg} 70%)` }]} pointerEvents="none" />
      <View style={[styles.bar, { backgroundColor: theme.id === 'q' && theme.mode === 'dark' ? Palette.glassBar : theme.glass, borderColor: theme.borderStrong }]} accessibilityRole="tablist" onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Animated.View pointerEvents="none" style={[styles.indicator, { width: itemW }, bubble]}>
            <View style={[styles.pill, { backgroundColor: theme.glassHighlight, borderColor: theme.borderStrong }]} />
          </Animated.View>
        )}
        {TABS.map(t => {
          const on = t.id === active;
          const color = on ? theme.textPrimary : theme.textSecondary;
          return (
            <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => onChange(t.id)}
              style={({ pressed }) => [styles.item, { opacity: pressed ? 0.6 : 1 }]}>
              <Icon name={t.icon} size={22} color={color} />
              <Text style={[styles.label, { color }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 150, justifyContent: 'flex-end', paddingHorizontal: 16, paddingBottom: 14 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 104 },
  bar: { flexDirection: 'row', height: 66, borderRadius: 33, borderWidth: 1 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: TypeScale.micro, marginTop: 2 },
  indicator: { position: 'absolute', top: 0, bottom: 0, left: 0, padding: 4 },
  pill: { flex: 1, borderRadius: 29, borderWidth: 1 },
});
