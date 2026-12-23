import React, { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Button from '../ui/Button';
import Money from '../ui/Money';
import Text from '../ui/Text';
import { GlowName, glowStyle } from '../../theme/glows';
import { Theme } from '../../theme/themes';
import { GUTTER, RADIUS, TypeScale } from '../../theme/tokens';
import { Typography } from '../../theme/typography';

export type InsightKind = 'hike' | 'duplicate' | 'weekend' | 'late' | 'top' | 'unusual' | 'sweep';
export interface Insight {
  kind: InsightKind; icon: string; title: string; text: string;
  figure: number; rupee?: boolean; unit?: string;
  /** 0..1, drawn as ten capsules. */
  share?: number;
  /** The earlier amount, drawn as a bar above the current one. */
  from?: number;
  /** Offer to sort payees into categories. */
  sort?: boolean;
}

const GLOW: Record<InsightKind, GlowName> = { hike: 'orchid', duplicate: 'slate', weekend: 'cobalt', late: 'plum', top: 'ember', unusual: 'amber', sweep: 'sage' };
const GAP = 8;
const PEEK = 36; // how much of the next card shows, so it is clear there is more
const STEPS = Array.from({ length: 10 }, (_, i) => i);

/** One of each kind first, then the rest, so six price rises do not bury everything else. */
export function mixKinds(items: Insight[]): Insight[] {
  const seen: Partial<Record<InsightKind, number>> = {};
  return items
    .map((item, i) => { const round = seen[item.kind] || 0; seen[item.kind] = round + 1; return { item, i, round }; })
    .sort((a, b) => a.round - b.round || a.i - b.i)
    .map(x => x.item);
}

function Graphic({ item, theme }: { item: Insight; theme: Theme }) {
  if (item.from !== undefined) {
    const top = Math.max(item.from, item.figure, 1);
    return (
      <View style={styles.graphic}>
        <View style={[styles.bar, { width: `${Math.max(4, (item.from / top) * 100)}%`, backgroundColor: theme.dim }]} />
        <View style={[styles.bar, { backgroundColor: theme.textPrimary, width: `${Math.max(4, (item.figure / top) * 100)}%` }]} />
      </View>
    );
  }
  if (item.share === undefined) { return null; }
  const on = item.share > 0 ? Math.max(1, Math.round(Math.min(item.share, 1) * 10)) : 0;
  return <View style={[styles.graphic, styles.steps]}>{STEPS.map(i => <View key={i} style={[styles.step, { backgroundColor: i < on ? theme.textPrimary : theme.dim }]} />)}</View>;
}

/** What Q sees: one glowing card per finding, swiped sideways. Expects to sit in a parent with GUTTER side padding that does not clip it. */
export default function InsightCards({ items, onSweep, onSort, theme }: { items: Insight[]; onSweep: (amount: number) => void; onSort?: () => void; theme: Theme }) {
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const cards = mixKinds(items);
  const cardW = width - GUTTER * 2 - (cards.length > 1 ? PEEK : 0);
  const at = Math.min(page, cards.length - 1);
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.heading, { color: theme.textPrimary }]}>What Q sees</Text>
        {cards.length > 1 ? <Text style={[styles.cap, { color: theme.textSecondary }]}>{at + 1} of {cards.length}</Text> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} scrollEnabled={cards.length > 1} decelerationRate="fast" snapToInterval={cardW + GAP} disableIntervalMomentum
        style={styles.bleed} contentContainerStyle={styles.track} scrollEventThrottle={32}
        onScroll={e => setPage(Math.max(0, Math.min(cards.length - 1, Math.round(e.nativeEvent.contentOffset.x / (cardW + GAP)))))}>
        {cards.map((n, i) => (
          <View key={`${n.kind}${i}`} style={[styles.card, { width: cardW }, glowStyle(GLOW[n.kind], theme, '58% 46%')]}>
            <View accessible style={styles.body}>
              <View style={styles.top}>
                <Text numberOfLines={1} style={[styles.title, { color: theme.textPrimary }]}>{n.title}</Text>
                <View style={[styles.badge, { borderColor: theme.overlayLine, backgroundColor: theme.overlay }]}><Icon name={n.icon} size={18} color={theme.textPrimary} /></View>
              </View>
              <View>
                <Money size={36} rupee={!!n.rupee} unit={n.unit} theme={theme}>{Math.round(n.figure).toLocaleString('en-IN')}</Money>
                <Graphic item={n} theme={theme} />
                <Text style={[styles.text, { color: theme.textPrimary }]}>{n.text}</Text>
              </View>
            </View>
            {n.kind === 'sweep' ? <Button kind="text" label="Move it to a goal" onPress={() => onSweep(n.figure)} theme={theme} style={styles.action} /> : null}
            {n.sort && onSort ? <Button kind="text" label="Sort your payees" onPress={onSort} theme={theme} style={styles.action} /> : null}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 16, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14, paddingHorizontal: 2 },
  heading: { fontSize: TypeScale.lead, lineHeight: 26, fontFamily: Typography.fontFamilyMedium },
  cap: { fontSize: TypeScale.micro, lineHeight: 19 },
  bleed: { marginHorizontal: -GUTTER },
  track: { paddingHorizontal: GUTTER, gap: GAP },
  card: { minHeight: 226, borderRadius: RADIUS, borderCurve: 'continuous', padding: 18, overflow: 'hidden' },
  body: { flexGrow: 1, justifyContent: 'space-between', gap: 22 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontSize: TypeScale.label },
  badge: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  graphic: { marginTop: 10, gap: 5 },
  steps: { flexDirection: 'row' },
  step: { flex: 1, height: 8, borderRadius: 4 },
  bar: { height: 8, borderRadius: 4 },
  text: { fontSize: TypeScale.label, lineHeight: 21, marginTop: 12 },
  action: { alignSelf: 'flex-start' },
});
