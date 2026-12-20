import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import DetailHeader from '../components/ui/DetailHeader';
import Segmented from '../components/ui/Segmented';
import Stepper from '../components/ui/Stepper';
import Text from '../components/ui/Text';
import Toggle from '../components/ui/Toggle';
import { Theme } from '../theme/themes';
import { Typography } from '../theme/typography';
import { GUTTER, TypeScale } from '../theme/tokens';
import { KIND_LABELS, NotificationKind, NotificationPrefs, Sensitivity, defaultPrefs } from '../ml/notificationPrefs';
import { PlannedNotification } from '../ml/notificationPlanner';
import { Status, getStatus, loadPlan, loadPrefs, replanNow, requestNotificationPermission, savePrefs, scheduleTestIn, sendTest } from './NotificationService';
import { getNative } from './native';

const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const when = (ms: number) => { const d = new Date(ms); const h = d.getHours(); return `${DAY[d.getDay()]} ${d.getDate()}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

/** Everything the user can control about Q's alerts, plus a preview of what is coming and why. */
export default function NotificationSettingsScreen({ theme, onClose }: { theme: Theme; onClose: () => void }) {
  const [prefs, setPrefs] = useState<NotificationPrefs>(defaultPrefs());
  const [plan, setPlan] = useState<PlannedNotification[]>([]);
  const [status, setStatus] = useState<Status | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState('');

  const refresh = useCallback(async () => { setPlan(await loadPlan()); setStatus(await getStatus()); }, []);
  useEffect(() => { (async () => { setPrefs(await loadPrefs()); await refresh(); setLoaded(true); })(); }, [refresh]);

  const update = async (patch: Partial<NotificationPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    await savePrefs(next);
    setPlan(await replanNow());
  };
  const toggleKind = (k: NotificationKind) => update({ kinds: { ...prefs.kinds, [k]: !prefs.kinds[k] } });
  const snooze = (days: number | null) => update({ snoozeUntil: days ? Date.now() + days * 86400000 : null });
  const allow = async () => { await requestNotificationPermission(); await refresh(); };
  const test = async () => { setNote((await sendTest()) ? 'Sent. Check your notifications.' : 'Not available yet. Rebuild the app with the new Android code.'); };
  const testLater = async () => { setNote((await scheduleTestIn(1)) ? 'Scheduled for 1 minute from now. Close the app and wait: this checks the alarm, the notification and its buttons.' : 'Not available yet. Rebuild the app with the new Android code.'); };

  if (!loaded) { return <View style={[s.wrap, { backgroundColor: theme.bg, justifyContent: 'center' }]}><ActivityIndicator color={theme.textSecondary} /></View>; }
  const sens: { id: Sensitivity; label: string }[] = [{ id: 'low', label: 'Fewer' }, { id: 'normal', label: 'Balanced' }, { id: 'high', label: 'More' }];
  const snoozed = !!prefs.snoozeUntil && prefs.snoozeUntil > Date.now();

  return (
    <View style={[s.wrap, { backgroundColor: theme.bg }]}>
      <DetailHeader title="Notifications" backLabel="Close notification settings" onBack={onClose} theme={theme} />
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
        <Card theme={theme}>
        <View style={s.row}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[s.rowLabel, { color: theme.textPrimary }]}>Smart alerts</Text>
            <Text style={[s.hint, { color: theme.textSecondary }]}>Q looks at your own history and speaks up only when it sees a real pattern.</Text>
          </View>
          <Toggle label="Smart alerts" value={prefs.enabled} onChange={v => update({ enabled: v })} theme={theme} />
        </View>

        {status && !status.available ? <Text style={[s.warn, { color: theme.warning }]}>Alerts need the updated Android app. Rebuild it and they will switch on.</Text> : null}
        {status?.available && status.permission === false ? (
          <Button label="Allow notifications" accessibilityLabel="Allow notifications" onPress={allow} theme={theme} style={s.action} />
        ) : null}
        {status?.available && status.exactAlarms === false ? (
          <View style={{ marginTop: 14 }}>
            <Text style={[s.hint, { color: theme.textSecondary }]}>For alerts to arrive at the exact minute, allow "Alarms and reminders". Without it they can be a few minutes late.</Text>
            <Button kind="ghost" label="Open alarm settings" accessibilityLabel="Open alarm settings" onPress={() => getNative()?.openExactAlarmSettings()} theme={theme} style={s.action} />
          </View>
        ) : null}

        </Card>
        <Card title="What Q can tell you" theme={theme}>
        {(Object.keys(KIND_LABELS) as NotificationKind[]).map(k => (
          <View key={k} style={s.row}>
            <Text style={[s.rowLabel, { color: theme.textPrimary, flex: 1, paddingRight: 12 }]}>{KIND_LABELS[k]}</Text>
            <Toggle label={KIND_LABELS[k]} value={prefs.kinds[k]} onChange={() => toggleKind(k)} theme={theme} />
          </View>
        ))}

        </Card>
        <Card title="How often" theme={theme}>
        <Stepper theme={theme} label="Most per day" text={`${prefs.maxPerDay}`} onMinus={() => update({ maxPerDay: Math.max(1, prefs.maxPerDay - 1) })} onPlus={() => update({ maxPerDay: Math.min(6, prefs.maxPerDay + 1) })} />
        <Stepper theme={theme} label="At least apart" text={`${Math.round(prefs.minGapMinutes / 60)} h`} onMinus={() => update({ minGapMinutes: Math.max(60, prefs.minGapMinutes - 60) })} onPlus={() => update({ minGapMinutes: Math.min(720, prefs.minGapMinutes + 60) })} />
        <Stepper theme={theme} label="Lead time" text={`${prefs.leadMinutes} min`} onMinus={() => update({ leadMinutes: Math.max(15, prefs.leadMinutes - 15) })} onPlus={() => update({ leadMinutes: Math.min(120, prefs.leadMinutes + 15) })} />
        <Segmented role="radio" options={sens.map(o => ({ ...o, name: `${o.label} alerts` }))} value={prefs.sensitivity} onChange={sensitivity => update({ sensitivity })} theme={theme} style={s.seg} />
        <Text style={[s.hint, { color: theme.textSecondary }]}>Fewer = Q waits until it is very sure. More = Q speaks up earlier.</Text>

        </Card>
        <Card title="Quiet hours" theme={theme}>
        <Stepper theme={theme} label="Starts" text={hourLabel(prefs.quiet.startHour)} onMinus={() => update({ quiet: { ...prefs.quiet, startHour: (prefs.quiet.startHour + 23) % 24 } })} onPlus={() => update({ quiet: { ...prefs.quiet, startHour: (prefs.quiet.startHour + 1) % 24 } })} />
        <Stepper theme={theme} label="Ends" text={hourLabel(prefs.quiet.endHour)} onMinus={() => update({ quiet: { ...prefs.quiet, endHour: (prefs.quiet.endHour + 23) % 24 } })} onPlus={() => update({ quiet: { ...prefs.quiet, endHour: (prefs.quiet.endHour + 1) % 24 } })} />

        </Card>
        <Card title="Need a break?" theme={theme}>
        {snoozed ? <Text style={[s.hint, { color: theme.warning }]}>Paused until {when(prefs.snoozeUntil as number)}.</Text> : null}
        <View style={s.thirds}>
          <Button kind="ghost" label="1 day" accessibilityLabel="Pause alerts for 1 day" onPress={() => snooze(1)} theme={theme} style={s.third} />
          <Button kind="ghost" label="1 week" accessibilityLabel="Pause alerts for 1 week" onPress={() => snooze(7)} theme={theme} style={s.third} />
          <Button kind="ghost" label="Resume" accessibilityLabel="Resume alerts" onPress={() => snooze(null)} theme={theme} style={s.third} />
        </View>

        </Card>
        <Card title="Coming up" theme={theme}>
        {plan.length === 0 ? (
          <Text style={[s.hint, { color: theme.textSecondary }]}>Nothing planned yet. Q needs about two weeks of spending to spot your busy hours.</Text>
        ) : plan.slice(0, 8).map(n => (
          <View key={n.id} style={s.item}>
            <Text style={[s.itemWhen, { color: theme.textSecondary }]}>{when(n.fireAt)}</Text>
            <Text style={[s.itemTitle, { color: theme.textPrimary }]}>{n.title}</Text>
            <Text style={[s.itemBody, { color: theme.textSecondary }]}>{n.body}</Text>
            <Text style={[s.itemWhy, { color: theme.textSecondary }]}>Why: {n.reason}</Text>
          </View>
        ))}

        </Card>
        <Card title="Try it" theme={theme}>
        <Button kind="ghost" label="Send a test notification now" accessibilityLabel="Send test notification now" onPress={test} theme={theme} style={s.action} />
        <Button kind="ghost" label="Send a test in 1 minute" accessibilityLabel="Send test in 1 minute" onPress={testLater} theme={theme} style={s.action} />
        {note ? <Text style={[s.hint, { color: theme.textSecondary, marginTop: 10 }]} accessibilityLiveRegion="polite">{note}</Text> : null}
        </Card>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: GUTTER, paddingTop: 50 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 54, paddingVertical: 4 },
  rowLabel: { fontSize: TypeScale.label, lineHeight: 21 },
  hint: { fontSize: TypeScale.micro, lineHeight: 20, marginTop: 4, fontFamily: Typography.fontFamilyRegular },
  warn: { fontSize: TypeScale.micro, lineHeight: 21, marginTop: 14, fontFamily: Typography.fontFamilyMedium },
  seg: { marginTop: 8, marginBottom: 6 },
  thirds: { flexDirection: 'row', gap: 8 },
  third: { flex: 1, paddingHorizontal: 6 },
  action: { marginTop: 10 },
  item: { paddingVertical: 10 },
  itemWhen: { fontSize: TypeScale.micro, fontFamily: Typography.fontFamilyMedium },
  itemTitle: { fontSize: TypeScale.body, marginTop: 3, fontFamily: Typography.fontFamilyMedium },
  itemBody: { fontSize: TypeScale.micro, lineHeight: 21, marginTop: 3, fontFamily: Typography.fontFamilyRegular },
  itemWhy: { fontSize: TypeScale.micro, lineHeight: 19, marginTop: 6, fontFamily: Typography.fontFamilyRegular },
});
