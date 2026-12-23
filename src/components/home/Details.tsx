import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ForecastChart from './ForecastChart';
import ConfirmButton from '../ui/ConfirmButton';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Money from '../ui/Money';
import RoundButton from '../ui/RoundButton';
import ShareBar from '../ui/ShareBar';
import Text from '../ui/Text';
import { MonthForecast } from '../../lib/forecast';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';

// What opens when you tap a Home tile. These only lay out what App.tsx has already worked out; the sheet around them carries the title.

const rupees = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;
interface Base { theme: Theme }

function Row({ title, sub, value, right, theme, onPress, last, note }: { title: string; sub?: string; value?: string; right?: React.ReactNode; theme: Theme; onPress?: () => void; last?: boolean; note?: string }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: theme.border }]}>
      <View style={styles.main}>
        <Text numberOfLines={1} style={[styles.body, { color: theme.textPrimary }]}>{title}</Text>
        {sub ? <Text style={[styles.small, { color: theme.textSecondary }]}>{sub}</Text> : null}
        {note ? <Text style={[styles.small, { color: theme.warning }]}>{note}</Text> : null}
      </View>
      {value ? <Text style={[styles.body, { color: theme.textPrimary }]}>{value}</Text> : null}
      {right}
    </Pressable>
  );
}

const Empty = ({ children, theme }: { children: string; theme: Theme }) => <Text style={[styles.para, { color: theme.textSecondary }]}>{children}</Text>;

export const HABITS: { id: string; name: string; rule: string }[] = [
  { id: 'late_night', name: 'Late night spending', rule: 'Nothing from 10 PM to 6 AM' },
  { id: 'weekend', name: 'Weekend splurging', rule: 'No large purchases on Sat or Sun' },
  { id: 'dining_discipline', name: 'Dining and delivery', rule: 'No Swiggy, Zomato or similar' },
  { id: 'online_shopping', name: 'Online shopping', rule: 'No Amazon or Flipkart' },
  { id: 'ride_hailing', name: 'Ride hailing', rule: 'No Uber, Ola or Rapido' },
  { id: 'coffee', name: 'Coffee', rule: 'No cafes' },
];

export interface CustomRow { id: string; name: string; rule: string; days: number; goalDays?: number; passes: number; onRemove: () => void }

export interface CheckinView { streak: number; best: number; line: string; checkedToday: boolean; canCheckIn: boolean; next: number; onCheckIn: () => void }

export function StreaksDetail({ active, days, onManage, onCreate, onFriend, custom = [], checkin, theme }: Base & { active: Record<string, number>; days: Record<string, number>; onManage: () => void; onCreate?: () => void; onFriend?: () => void; custom?: CustomRow[]; checkin?: CheckinView }) {
  const shown = HABITS.filter(h => active[h.id]);
  const none = shown.length === 0 && custom.length === 0;
  return (
    <View>
      {checkin ? (
        <View>
          <Row title="Daily check-in" sub={checkin.line} theme={theme} last={false}
            right={<Text style={[styles.small, { color: theme.textSecondary }]}><Money size={26} rupee={false} theme={theme}>{checkin.streak}</Money> {checkin.streak === 1 ? 'day' : 'days'}</Text>} />
          {!checkin.checkedToday ? <Button label="Check in" accessibilityLabel="Check in for today" onPress={checkin.onCheckIn} disabled={!checkin.canCheckIn} theme={theme} style={styles.action} /> : null}
          <Text style={[styles.small, { color: theme.textSecondary, marginVertical: 8 }]}>Best {checkin.best} · next goal {checkin.next} days</Text>
        </View>
      ) : null}
      {none ? <Empty theme={theme}>Choose a habit to break, or make your own streak, and Q counts the days.</Empty> : null}
      {custom.map((c, i) => (
        <View key={c.id}>
          <Row title={c.name} theme={theme} last={false}
            sub={`${c.rule}${c.goalDays ? ` · goal ${c.goalDays} days` : ''}${c.passes ? ' · 1 free pass' : ''}`}
            right={<Text style={[styles.small, { color: theme.textSecondary }]}><Money size={26} rupee={false} theme={theme}>{c.days}</Money> {c.days === 1 ? 'day' : 'days'}</Text>} />
          <ConfirmButton label="Remove" accessibilityLabel={`Remove ${c.name}`} confirmLabel="Tap again to remove" kind="text" onConfirm={c.onRemove} theme={theme} color={theme.textSecondary} style={{ alignSelf: 'flex-start' }} />
        </View>
      ))}
      {shown.map((h, i) => (
        <Row key={h.id} title={h.name} sub={h.rule} theme={theme} last={i === shown.length - 1}
          right={<Text style={[styles.small, { color: theme.textSecondary }]}><Money size={26} rupee={false} theme={theme}>{days[h.id] || 0}</Money> {days[h.id] === 1 ? 'day' : 'days'}</Text>} />
      ))}
      {onFriend ? <Button label="Friend challenge" accessibilityLabel="Friend challenge" onPress={onFriend} theme={theme} style={styles.action} /> : null}
      {onCreate ? <Button label="Make your own" accessibilityLabel="Make your own streak" onPress={onCreate} theme={theme} style={styles.action} /> : null}
      <Button label="Choose habits" accessibilityLabel="Manage streaks" kind={onCreate || onFriend ? 'ghost' : 'primary'} onPress={onManage} theme={theme} style={styles.action} />
    </View>
  );
}

export interface Pending { id: string; name: string; amount: number; unlockTime: number }
export function WaitDetail({ items, onAdd, onResolve, theme }: Base & { items: Pending[]; onAdd: () => void; onResolve: (id: string, bought: boolean) => void }) {
  return (
    <View>
      {items.length === 0 ? <Empty theme={theme}>Want to buy something? Park it here for a day first.</Empty> : items.map((p, i) => {
        const left = p.unlockTime - Date.now();
        return (
          <View key={p.id}>
            <Row title={p.name} sub={left > 0 ? `${Math.ceil(left / 3600000)}h left to decide` : 'Time is up. Did you buy it?'} value={p.amount ? rupees(p.amount) : undefined} theme={theme} last={i === items.length - 1 || left <= 0} />
            {left <= 0 ? (
              <View style={styles.pair}>
                <Button kind="ghost" label="Bought" onPress={() => onResolve(p.id, true)} theme={theme} style={styles.main} />
                <Button kind="ghost" label="Resisted" onPress={() => onResolve(p.id, false)} theme={theme} style={styles.main} />
              </View>
            ) : null}
          </View>
        );
      })}
      <Button label="Add a purchase" accessibilityLabel="Add a purchase to wait on" onPress={onAdd} theme={theme} style={styles.action} />
    </View>
  );
}

export function SubscriptionsDetail({ items, total, theme }: Base & { items: any[]; total: number }) {
  const cycle = (l: any) => (l.billingCycle === 'monthly' ? 'Monthly' : l.billingCycle === 'yearly' ? 'Yearly' : `Charged ${l.count} times`);
  return (
    <View>
      {items.length === 0 ? <Empty theme={theme}>None found.</Empty> : (
        <>
          <Money size={40} theme={theme}>{Math.round(total).toLocaleString('en-IN')}</Money>
          <Text style={[styles.small, styles.gapBelow, { color: theme.textSecondary }]}>a month</Text>
          {items.map((l, i) => (
            <Row key={i} title={l.merchant} value={rupees(l.amount)} theme={theme} last={i === items.length - 1} note={l.hasPriceIncrease ? 'Price went up' : undefined}
              sub={`${cycle(l)}${l.nextExpectedDate ? ` · next ${new Date(l.nextExpectedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}`} />
          ))}
        </>
      )}
    </View>
  );
}

export function RepeatsDetail({ items, total, theme }: Base & { items: any[]; total: number }) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const shown = all ? items : items.slice(0, 3);
  return (
    <View>
      <Money size={40} theme={theme}>{Math.round(total).toLocaleString('en-IN')}</Money>
      <Text style={[styles.small, styles.gapBelow, { color: theme.textSecondary }]}>across {items.length} places</Text>
      {shown.map((l, i) => {
        const key = `${l.merchant}-${l.amount}`;
        return (
          <View key={key}>
            <Row title={l.merchant} sub={`${l.count} times`} value={rupees(l.amount)} theme={theme} last={i === shown.length - 1} onPress={() => setOpen(open === key ? null : key)} />
            {open === key ? l.transactions.map((t: any, n: number) => (
              <Text key={n} style={[styles.small, styles.date, { color: theme.textSecondary }]}>{new Date(t.date).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
            )) : null}
          </View>
        );
      })}
      {items.length > 3 ? <Button kind="text" label={all ? 'Show less' : `Show ${items.length - 3} more`} onPress={() => setAll(!all)} theme={theme} color={theme.textSecondary} style={styles.more} /> : null}
    </View>
  );
}

export function ForecastDetail({ forecast, risk, level, color, theme }: Base & { forecast: MonthForecast; risk: number; level: string; color: string }) {
  if (forecast.spent === 0 && forecast.last.length === 0) { return <Empty theme={theme}>No spending yet this month.</Empty>; }
  return (
    <View>
      <ForecastChart forecast={forecast} theme={theme} />
      <View style={[styles.between, styles.gapBelow]}>
        <Text style={[styles.small, { color: theme.textSecondary }]}>Overspend risk</Text>
        <Text style={[styles.small, { color }]}>{level} · {risk}%</Text>
      </View>
      <ShareBar share={risk / 100} color={color} theme={theme} />
    </View>
  );
}

export function GoalsDetail({ goals, onNew, onDeposit, theme }: Base & { goals: any[]; onNew: () => void; onDeposit: (id: string) => void }) {
  return (
    <View>
      {goals.length === 0 ? <Empty theme={theme}>No goals yet. Start with something small.</Empty> : goals.map((g, i) => {
        const share = g.target > 0 ? Math.min(g.current / g.target, 1) : 0;
        return (
          <View key={g.id} style={i > 0 && styles.goal}>
            <View style={styles.goalHead}>
              <Text style={[styles.body, styles.main, { color: theme.textPrimary }]}>{g.name}</Text>
              <RoundButton icon="plus" label={`Add money to ${g.name}`} onPress={() => onDeposit(g.id)} theme={theme} size={40} />
            </View>
            <ShareBar share={share} theme={theme} />
            <View style={styles.between}>
              <Text style={[styles.small, { color: theme.textSecondary }]}>{rupees(g.current)} of {rupees(g.target)}</Text>
              <Text style={[styles.small, { color: theme.textSecondary }]}>{Math.round(share * 100)}%</Text>
            </View>
          </View>
        );
      })}
      <Button label="New goal" accessibilityLabel="New goal" onPress={onNew} theme={theme} style={styles.action} />
    </View>
  );
}

const styles = StyleSheet.create({
  main: { flex: 1 },
  body: { fontSize: TypeScale.body },
  small: { fontSize: TypeScale.micro, lineHeight: 19 },
  para: { fontSize: TypeScale.label, lineHeight: 21 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10 },
  gapBelow: { marginBottom: 12 },
  pair: { flexDirection: 'row', gap: 10, marginTop: 4, marginBottom: 12 },
  date: { paddingVertical: 3 },
  more: { marginTop: 4 },
  between: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  goal: { marginTop: 24 },
  goalHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  action: { marginTop: 20 },
});
