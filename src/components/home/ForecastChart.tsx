import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View } from 'react-native';
import AnimatedNumber from '../AnimatedNumber';
import Card from '../ui/Card';
import Money from '../ui/Money';
import Text from '../ui/Text';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { forecastOn, lineSegments, MonthForecast } from '../../lib/forecast';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';

const HEIGHT = 176;
const PAD = 10;
const LINE = 3;
const DOT = 12;
const RING = 34;
const rupees = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;

/**
 * The month as a running total. The line draws itself up to today, then the days to come open out one by one: each capsule
 * is the likely range for that day, with the forecast as a dot inside it. Drag across to read any day.
 */
export default function ForecastChart({ forecast: f, theme }: { forecast: MonthForecast; theme: Theme }) {
  const [width, setWidth] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const reduce = useReduceMotion();
  const draw = useRef(new Animated.Value(0)).current;   // the line, up to today
  const open = useRef(new Animated.Value(0)).current;   // the days to come
  const pulse = useRef(new Animated.Value(0)).current;  // the ring around today
  const { today, daysInMonth: n } = f;
  const ready = width > 0;

  useEffect(() => {
    if (!ready) { return undefined; }
    pulse.setValue(0);
    if (reduce) { draw.setValue(1); open.setValue(1); return undefined; }
    draw.setValue(0); open.setValue(0);
    const run = Animated.sequence([
      Animated.timing(draw, { toValue: 1, delay: 150, duration: 400 + 800 * (today / n), easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.timing(open, { toValue: 1, duration: 300 + 700 * (1 - today / n), easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true })),
    ]);
    run.start();
    return () => run.stop();
  }, [ready, reduce, today, n, draw, open, pulse]);

  const plot = useMemo(() => {
    const top = Math.max(f.high, f.spent, ...f.last, 1);
    const x = (day: number) => PAD + (day / n) * (width - 2 * PAD);
    const y = (v: number) => HEIGHT - PAD - (v / top) * (HEIGHT - 2 * PAD);
    const line = f.actual.map((v, d) => ({ x: x(d), y: y(v) }));
    const ahead = Array.from({ length: n - today }, (_, i) => {
      const day = today + 1 + i, on = forecastOn(f, day);
      return { day, x: x(day), mid: y(on.mid), low: y(on.low), high: y(on.high) };
    });
    return { x, y, line, ahead, segments: lineSegments(line, LINE) };
  }, [f, n, today, width]);

  const pick = (px: number) => setSel(Math.min(n, Math.max(1, Math.round(((px - PAD) / Math.max(width - 2 * PAD, 1)) * n))));
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const startX = useRef(0);
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: e => { startX.current = e.nativeEvent.locationX; pickRef.current(startX.current); },
    onPanResponderMove: (_, g) => pickRef.current(startX.current + g.dx),
    onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx), // let the sheet scroll
  })).current;

  const dateOf = (day: number) => new Date(f.monthStart.getFullYear(), f.monthStart.getMonth(), day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const hasLast = f.last.length > 0;
  const gap = hasLast ? f.spent - f.last[Math.min(today, f.last.length - 1)] : 0;
  const compared = !hasLast ? 'Drag across to read any day.'
    : Math.abs(gap) < 1 ? 'Level with this time last month.' : `${rupees(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than this time last month.`;
  const readDay = (day: number) => {
    const then = f.last[day] === undefined ? '' : `Last month: ${rupees(f.last[day])}`;
    if (day <= today) { return [`${day === today ? 'Today' : dateOf(day)}: ${rupees(f.actual[day])} so far`, then]; }
    const on = forecastOn(f, day);
    return [`${dateOf(day)}: about ${rupees(on.mid)}`, then];
  };
  const read = sel === null ? [compared, hasLast ? 'Drag across to read any day.' : ''] : readDay(sel);
  const range = Math.round(f.high) > Math.round(f.low) ? `Likely between ${rupees(f.low)} and ${rupees(f.high)}` : null;

  const tip = plot.line[today];
  const stops = plot.line.map((_, d) => d / today);
  const barW = Math.max(3, Math.min(6, ((width - 2 * PAD) / n) * 0.55));
  const pickedY = sel === null ? 0 : plot.y(sel <= today ? f.actual[sel] : forecastOn(f, sel).mid);
  const cap = [styles.cap, { color: theme.textPrimary }];
  const move = (d: number) => setSel(s => Math.min(n, Math.max(1, (s ?? today) + d)));

  return (
    <Card title="By month end" sub={range || undefined} glow="cobalt" at="50% 58%" size="64% 66%" theme={theme}>
      <Money size={TypeScale.hero} theme={theme} accessibilityLabel={rupees(f.projected)}>
        {reduce ? Math.round(f.projected).toLocaleString('en-IN') : <AnimatedNumber value={Math.round(f.projected)} duration={1300} />}
      </Money>
      <View accessible accessibilityRole="adjustable" accessibilityLabel={`Spending this month: ${rupees(f.spent)} by day ${today} of ${n}, heading for about ${rupees(f.projected)}. ${compared}`}
        accessibilityValue={{ text: sel === null ? '' : read.filter(Boolean).join('. ') }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => move(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        onLayout={e => setWidth(e.nativeEvent.layout.width)} style={styles.plot} {...pan.panHandlers}>
        {ready ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: draw.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>
              {f.last.slice(1, n + 1).map((v, i) => <View key={i} style={[styles.past, { backgroundColor: theme.textSecondary, left: plot.x(i + 1) - 1.5, top: plot.y(v) - 1.5 }]} />)}
            </Animated.View>

            {plot.ahead.map((a, i) => {
              const at = (i / plot.ahead.length) * 0.7;
              const grow = open.interpolate({ inputRange: [at, at + 0.3], outputRange: [0, 1], extrapolate: 'clamp' });
              const h = Math.max(barW, a.low - a.high);
              return (
                <Animated.View key={a.day} style={{ position: 'absolute', left: a.x - barW / 2, top: (a.low + a.high - h) / 2, width: barW, height: h, opacity: grow, transform: [{ scaleY: grow }] }}>
                  <View style={[StyleSheet.absoluteFill, styles.range, { borderRadius: barW / 2, backgroundColor: theme.on }]} />
                  <View style={[styles.mid, { left: barW / 2 - 1.5, top: a.mid - (a.low + a.high - h) / 2 - 1.5, backgroundColor: theme.textPrimary }]} />
                </Animated.View>
              );
            })}

            {/* A window that slides right while its content stays put, so the line appears to be drawn. */}
            <Animated.View style={[styles.window, { width: tip.x, transform: [{ translateX: draw.interpolate({ inputRange: [0, 1], outputRange: [plot.line[0].x - tip.x, 0] }) }] }]}>
              <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: draw.interpolate({ inputRange: [0, 1], outputRange: [tip.x - plot.line[0].x, 0] }) }] }]}>
                {plot.line.slice(1).map((p, i) => <View key={`s${i}`} style={[styles.stem, { backgroundColor: theme.unlit, left: p.x - 1, top: p.y, height: HEIGHT - PAD - p.y }]} />)}
                {plot.segments.map((s, i) => (
                  <View key={i} style={[styles.line, { left: s.left, top: s.top, width: s.width, backgroundColor: theme.textPrimary, transform: [{ rotate: `${s.angle}rad` }] }]} />
                ))}
              </Animated.View>
            </Animated.View>

            {sel !== null ? <View style={[styles.hair, { backgroundColor: theme.textSecondary, left: plot.x(sel) - 0.5 }]} /> : null}

            <Animated.View style={[styles.head, { transform: [
              { translateX: draw.interpolate({ inputRange: [0, 1], outputRange: [plot.line[0].x, tip.x] }) },
              { translateY: draw.interpolate({ inputRange: stops, outputRange: plot.line.map(p => p.y) }) },
            ] }]}>
              <Animated.View style={[styles.ring, { borderColor: theme.accent, opacity: pulse.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.8, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }] }]} />
              <View style={[styles.dot, { backgroundColor: theme.accent }]} />
            </Animated.View>

            {sel !== null && sel !== today ? <View style={[styles.picked, { left: plot.x(sel) - 5, top: pickedY - 5, backgroundColor: theme.textPrimary }]} /> : null}
          </View>
        ) : null}
      </View>
      <View style={styles.axis}><Text style={cap}>{dateOf(1)}</Text><Text style={cap}>{dateOf(n)}</Text></View>
      <View accessibilityLiveRegion="polite" style={styles.read}>
        <Text style={[styles.lead, { color: theme.textPrimary }]}>{read[0]}</Text>
        <Text style={cap}>{read[1]}</Text>
      </View>
      <View style={styles.legend}>
        <View style={styles.key}><View style={[styles.keyLine, { backgroundColor: theme.textPrimary }]} /><Text style={cap}>This month</Text></View>
        <View style={styles.key}><View style={[styles.keyDot, { backgroundColor: theme.accent }]} /><Text style={cap}>Today</Text></View>
        {today < n ? <View style={styles.key}><View style={[styles.keyBar, { backgroundColor: theme.on }]} /><Text style={cap}>Likely range</Text></View> : null}
        {hasLast ? <View style={styles.key}>{[0, 1, 2].map(i => <View key={i} style={[styles.keyPast, { backgroundColor: theme.textSecondary }]} />)}<Text style={cap}>Last month</Text></View> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  cap: { fontSize: TypeScale.micro, lineHeight: 19 },
  lead: { fontSize: TypeScale.label, lineHeight: 21 },
  plot: { height: HEIGHT, marginTop: 10, marginHorizontal: -PAD },
  window: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  line: { position: 'absolute', height: LINE, borderRadius: LINE / 2 },
  stem: { position: 'absolute', width: 2, borderRadius: 1, },
  past: { position: 'absolute', width: 3, height: 3, borderRadius: 1.5, },
  range: { opacity: 0.6 },
  mid: { position: 'absolute', width: 3, height: 3, borderRadius: 1.5 },
  hair: { position: 'absolute', top: 0, bottom: 0, width: 1, },
  head: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  ring: { position: 'absolute', left: -RING / 2, top: -RING / 2, width: RING, height: RING, borderRadius: RING / 2, borderWidth: 2 },
  dot: { position: 'absolute', left: -DOT / 2, top: -DOT / 2, width: DOT, height: DOT, borderRadius: DOT / 2 },
  picked: { position: 'absolute', width: 10, height: 10, borderRadius: 5 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  read: { marginTop: 14, minHeight: 40 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, marginTop: 14 },
  key: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 6 },
  keyLine: { width: 14, height: LINE, borderRadius: LINE / 2 },
  keyDot: { width: 8, height: 8, borderRadius: 4 },
  keyBar: { width: 5, height: 14, borderRadius: 2.5, opacity: 0.6 },
  keyPast: { width: 3, height: 3, borderRadius: 1.5, },
});
