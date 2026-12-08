import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import QStatus from '../components/QStatus';
import { Theme } from '../theme/themes';
import { Typography } from '../theme/typography';
import { TypeScale } from '../theme/tokens';
import { KIND_LABELS, NotificationKind, NotificationPrefs, Sensitivity, defaultPrefs } from '../ml/notificationPrefs';
import { PlannedNotification } from '../ml/notificationPlanner';
import { Status, getStatus, loadPlan, loadPrefs, replanNow, requestNotificationPermission, savePrefs, scheduleTestIn, sendTest } from './NotificationService';
import { getNative } from './native';

const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const when = (ms: number) => { const d = new Date(ms); const h = d.getHours(); return `${DAY[d.getDay()]} ${d.getDate()}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

function Stepper({ label, text, onMinus, onPlus, theme }: { label: string; text: string; onMinus: () => void; onPlus: () => void; theme: Theme }) {
  return (
    <View style={[s.row, { borderColor: theme.border }]}>
      <Text style={[s.rowLabel, { color: theme.textPrimary }]}>{label}</Text>
      <View style={s.stepper}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label}`} onPress={onMinus} style={[s.stepBtn, { borderColor: theme.border }]}><Text style={[s.stepTxt, { color: theme.textPrimary }]}>−</Text></Pressable>
        <Text style={[s.stepVal, { color: theme.textPrimary }]} accessibilityLiveRegion="polite">{text}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label}`} onPress={onPlus} style={[s.stepBtn, { borderColor: theme.border }]}><Text style={[s.stepTxt, { color: theme.textPrimary }]}>+</Text></Pressable>
      </View>
    </View>
  );
}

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

  if (!loaded) { return <View style={[s.wrap, { backgroundColor: theme.bg, justifyContent: 'center' }]}><ActivityIndicator color={theme.accent} /></View>; }
  const sens: { id: Sensitivity; label: string }[] = [{ id: 'low', label: 'Fewer' }, { id: 'normal', label: 'Balanced' }, { id: 'high', label: 'More' }];
  const snoozed = !!prefs.snoozeUntil && prefs.snoozeUntil > Date.now();

  return (
    <View style={[s.wrap, { backgroundColor: theme.bg }]}>
      <View style={s.head}>
        <Text style={[s.title, { color: theme.textPrimary }]}>Notifications</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close notification settings" onPress={onClose} style={s.close}><Text style={{ color: theme.textPrimary, fontSize: 26 }}>×</Text></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
        <QStatus text="tells you before your biggest spending hours" tone="ok" />

        <View style={[s.row, { borderColor: theme.border, marginTop: 18 }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[s.rowLabel, { color: theme.textPrimary }]}>Smart alerts</Text>
            <Text style={[s.hint, { color: theme.textSecondary }]}>Q looks at your own history and speaks up only when it sees a real pattern.</Text>
          </View>
          <Switch value={prefs.enabled} onValueChange={v => update({ enabled: v })} trackColor={{ true: theme.accent, false: theme.border }} accessibilityLabel="Smart alerts" />
        </View>

        {status && !status.available ? <Text style={[s.warn, { color: theme.warning }]}>Alerts need the updated Android app. Rebuild it and they will switch on.</Text> : null}
        {status?.available && status.permission === false ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Allow notifications" onPress={allow} style={[s.cta, { backgroundColor: theme.textPrimary }]}><Text style={[s.ctaTxt, { color: theme.bg }]}>Allow notifications</Text></Pressable>
        ) : null}
        {status?.available && status.exactAlarms === false ? (
          <View style={{ marginTop: 14 }}>
            <Text style={[s.hint, { color: theme.textSecondary }]}>For alerts to arrive at the exact minute, allow "Alarms and reminders". Without it they can be a few minutes late.</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Open alarm settings" onPress={() => getNative()?.openExactAlarmSettings()} style={[s.ghost, { borderColor: theme.border }]}><Text style={[s.ghostTxt, { color: theme.textPrimary }]}>Open alarm settings</Text></Pressable>
          </View>
        ) : null}

        <Text style={[s.section, { color: theme.textPrimary }]}>What Q can tell you</Text>
        {(Object.keys(KIND_LABELS) as NotificationKind[]).map(k => (
          <View key={k} style={[s.row, { borderColor: theme.border }]}>
            <Text style={[s.rowLabel, { color: theme.textPrimary, flex: 1, paddingRight: 12 }]}>{KIND_LABELS[k]}</Text>
            <Switch value={prefs.kinds[k]} onValueChange={() => toggleKind(k)} trackColor={{ true: theme.accent, false: theme.border }} accessibilityLabel={KIND_LABELS[k]} />
          </View>
        ))}

        <Text style={[s.section, { color: theme.textPrimary }]}>How often</Text>
        <Stepper theme={theme} label="Most per day" text={`${prefs.maxPerDay}`} onMinus={() => update({ maxPerDay: Math.max(1, prefs.maxPerDay - 1) })} onPlus={() => update({ maxPerDay: Math.min(6, prefs.maxPerDay + 1) })} />
        <Stepper theme={theme} label="At least apart" text={`${Math.round(prefs.minGapMinutes / 60)} h`} onMinus={() => update({ minGapMinutes: Math.max(60, prefs.minGapMinutes - 60) })} onPlus={() => update({ minGapMinutes: Math.min(720, prefs.minGapMinutes + 60) })} />
        <Stepper theme={theme} label="Heads-up arrives" text={`${prefs.leadMinutes} min before`} onMinus={() => update({ leadMinutes: Math.max(15, prefs.leadMinutes - 15) })} onPlus={() => update({ leadMinutes: Math.min(120, prefs.leadMinutes + 15) })} />
        <View style={s.seg} accessibilityRole="radiogroup">
          {sens.map(o => (
            <Pressable key={o.id} accessibilityRole="radio" accessibilityLabel={`${o.label} alerts`} accessibilityState={{ selected: prefs.sensitivity === o.id }} onPress={() => update({ sensitivity: o.id })}
              style={[s.segBtn, { borderColor: theme.border }, prefs.sensitivity === o.id && { backgroundColor: theme.textPrimary }]}>
              <Text style={[s.segTxt, { color: prefs.sensitivity === o.id ? theme.bg : theme.textPrimary }]}>{o.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[s.hint, { color: theme.textSecondary }]}>Fewer = Q waits until it is very sure. More = Q speaks up earlier.</Text>

        <Text style={[s.section, { color: theme.textPrimary }]}>Quiet hours</Text>
        <Stepper theme={theme} label="Starts" text={hourLabel(prefs.quiet.startHour)} onMinus={() => update({ quiet: { ...prefs.quiet, startHour: (prefs.quiet.startHour + 23) % 24 } })} onPlus={() => update({ quiet: { ...prefs.quiet, startHour: (prefs.quiet.startHour + 1) % 24 } })} />
        <Stepper theme={theme} label="Ends" text={hourLabel(prefs.quiet.endHour)} onMinus={() => update({ quiet: { ...prefs.quiet, endHour: (prefs.quiet.endHour + 23) % 24 } })} onPlus={() => update({ quiet: { ...prefs.quiet, endHour: (prefs.quiet.endHour + 1) % 24 } })} />

        <Text style={[s.section, { color: theme.textPrimary }]}>Need a break?</Text>
        {snoozed ? <Text style={[s.hint, { color: theme.warning }]}>Paused until {when(prefs.snoozeUntil as number)}.</Text> : null}
        <View style={s.seg}>
          <Pressable accessibilityRole="button" accessibilityLabel="Pause alerts for 1 day" onPress={() => snooze(1)} style={[s.segBtn, { borderColor: theme.border }]}><Text style={[s.segTxt, { color: theme.textPrimary }]}>1 day</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Pause alerts for 1 week" onPress={() => snooze(7)} style={[s.segBtn, { borderColor: theme.border }]}><Text style={[s.segTxt, { color: theme.textPrimary }]}>1 week</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Resume alerts" onPress={() => snooze(null)} style={[s.segBtn, { borderColor: theme.border }]}><Text style={[s.segTxt, { color: theme.textPrimary }]}>Resume</Text></Pressable>
        </View>

        <Text style={[s.section, { color: theme.textPrimary }]}>Coming up</Text>
        {plan.length === 0 ? (
          <Text style={[s.hint, { color: theme.textSecondary }]}>Nothing planned yet. Q needs about two weeks of spending to spot your busy hours.</Text>
        ) : plan.slice(0, 8).map(n => (
          <View key={n.id} style={[s.item, { borderColor: theme.border }]}>
            <Text style={[s.itemWhen, { color: theme.textSecondary }]}>{when(n.fireAt)}</Text>
            <Text style={[s.itemTitle, { color: theme.textPrimary }]}>{n.title}</Text>
            <Text style={[s.itemBody, { color: theme.textSecondary }]}>{n.body}</Text>
            <Text style={[s.itemWhy, { color: theme.textSecondary }]}>Why: {n.reason}</Text>
          </View>
        ))}

        <Text style={[s.section, { color: theme.textPrimary }]}>Try it</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Send test notification now" onPress={test} style={[s.ghost, { borderColor: theme.border }]}><Text style={[s.ghostTxt, { color: theme.textPrimary }]}>Send a test notification now</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Send test in 1 minute" onPress={testLater} style={[s.ghost, { borderColor: theme.border }]}><Text style={[s.ghostTxt, { color: theme.textPrimary }]}>Send a test in 1 minute</Text></Pressable>
        {note ? <Text style={[s.hint, { color: theme.textSecondary, marginTop: 10 }]} accessibilityLiveRegion="polite">{note}</Text> : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 22, paddingTop: 54 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  title: { fontSize: 34, letterSpacing: -1.2, fontFamily: Typography.fontFamilyBold },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  section: { fontSize: 22, letterSpacing: -0.5, marginTop: 32, marginBottom: 6, fontFamily: Typography.fontFamilyBold },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, borderBottomWidth: 1, paddingVertical: 10 },
  rowLabel: { fontSize: TypeScale.body, fontFamily: Typography.fontFamilyMedium },
  hint: { fontSize: TypeScale.micro + 2, lineHeight: 21, marginTop: 4, fontFamily: Typography.fontFamilyRegular },
  warn: { fontSize: TypeScale.micro + 2, lineHeight: 21, marginTop: 14, fontFamily: Typography.fontFamilyMedium },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { fontSize: 22, fontFamily: Typography.fontFamilyBold },
  stepVal: { minWidth: 104, textAlign: 'center', fontSize: TypeScale.body, fontFamily: Typography.fontFamilyBold },
  seg: { flexDirection: 'row', gap: 8, marginTop: 14 },
  segBtn: { flex: 1, minHeight: 46, borderRadius: 23, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  segTxt: { fontSize: TypeScale.label, fontFamily: Typography.fontFamilyBold },
  cta: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  ctaTxt: { fontSize: TypeScale.body, fontFamily: Typography.fontFamilyBold },
  ghost: { minHeight: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingHorizontal: 20 },
  ghostTxt: { fontSize: TypeScale.label, fontFamily: Typography.fontFamilyBold },
  item: { borderBottomWidth: 1, paddingVertical: 14 },
  itemWhen: { fontSize: TypeScale.micro + 1, fontFamily: Typography.fontFamilyMedium },
  itemTitle: { fontSize: TypeScale.body, marginTop: 3, fontFamily: Typography.fontFamilyBold },
  itemBody: { fontSize: TypeScale.micro + 2, lineHeight: 21, marginTop: 3, fontFamily: Typography.fontFamilyRegular },
  itemWhy: { fontSize: TypeScale.micro + 1, lineHeight: 19, marginTop: 6, fontFamily: Typography.fontFamilyRegular, fontStyle: 'italic' },
});
