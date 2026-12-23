import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Panel from '../components/ui/Panel';
import { ActivityIndicator, AppState, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import DetailHeader from '../components/ui/DetailHeader';
import Field from '../components/ui/Field';
import Stepper from '../components/ui/Stepper';
import Text from '../components/ui/Text';
import Toggle from '../components/ui/Toggle';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { Theme } from '../theme/themes';
import { Typography } from '../theme/typography';
import { GUTTER, TypeScale } from '../theme/tokens';
import {
  BlockApp, BlockRule, BlockerConfig, DAY_NAMES, PRESETS, activeRules, defaultBlockerConfig, fmtMin, isLocked, looksLikePayment, ruleSummary, summariseLog,
} from '../lib/blocker';
import { BlockerStatus, getBlocker, getBlockerStatus, listApps, loadBlockLog, loadBlockerConfig, saveBlockerConfig } from '../lib/blockerNative';

function AppPicker({ theme, chosen, onDone, onClose }: { theme: Theme; chosen: BlockApp[]; onDone: (apps: BlockApp[]) => void; onClose: () => void }) {
  const [all, setAll] = useState<BlockApp[] | null>(null);
  const [picked, setPicked] = useState<BlockApp[]>(chosen);
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);
  useEffect(() => { listApps().then(a => setAll(a)); }, []);
  const payment = useMemo(() => (all || []).filter(a => looksLikePayment(a.label, a.pkg)), [all]);
  const rows = useMemo(() => {
    const base = showAll || q.trim() ? (all || []) : payment;
    const list = base.filter(a => a.label.toLowerCase().includes(q.trim().toLowerCase()));
    return [...list].sort((a, b) => Number(looksLikePayment(b.label, b.pkg)) - Number(looksLikePayment(a.label, a.pkg)));
  }, [all, payment, q, showAll]);
  const has = (pkg: string) => picked.some(p => p.pkg === pkg);
  const toggle = (a: BlockApp) => setPicked(p => (p.some(x => x.pkg === a.pkg) ? p.filter(x => x.pkg !== a.pkg) : [...p, a]));
  const addAllPayment = () => setPicked(p => [...p, ...payment.filter(a => !p.some(x => x.pkg === a.pkg))]);
  return (
    <View style={[s.wrap, { backgroundColor: theme.bg }]}>
      <DetailHeader title="Payment apps" backLabel="Close without saving" onBack={onClose} theme={theme} />
      <Text style={[s.hint, { color: theme.textSecondary }]}>
        Pick the apps you pay with. When a shopping app asks to pay by UPI it opens one of these, so pausing them stops the payment from any app. Card payments are not covered.
      </Text>
      {all !== null ? (
        payment.length > 0
          ? <Button kind="ghost" label={`Add all ${payment.length} payment ${payment.length === 1 ? 'app' : 'apps'} found`} accessibilityLabel="Add all payment apps found" onPress={addAllPayment} theme={theme} style={s.action} />
          : <Text style={[s.warn, { color: theme.warning }]}>No payment apps found on this phone. Search for yours below.</Text>
      ) : null}
      <Field theme={theme} value={q} onChangeText={setQ} placeholder="Search apps" style={s.search} />
      {all === null ? <ActivityIndicator color={theme.textSecondary} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={rows}
          keyExtractor={a => a.pkg}
          contentContainerStyle={{ paddingBottom: 120 }}
          ListEmptyComponent={<Text style={[s.hint, { color: theme.textSecondary, marginTop: 20 }]}>No apps found.</Text>}
          ListFooterComponent={!showAll && !q.trim() ? (
            <Button kind="ghost" label="Can't see your payment app? Show all apps" accessibilityLabel="Show all apps" onPress={() => setShowAll(true)} theme={theme} style={s.action} />
          ) : null}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: has(item.pkg) }} accessibilityLabel={item.label} onPress={() => toggle(item)} style={s.row}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[s.rowLabel, { color: theme.textPrimary }]}>{item.label}</Text>
                {looksLikePayment(item.label, item.pkg) ? <Text style={[s.tag, { color: theme.textSecondary }]}>Payment app</Text> : null}
              </View>
              <View style={[s.box, { borderColor: has(item.pkg) ? theme.on : theme.textSecondary, backgroundColor: has(item.pkg) ? theme.on : 'transparent' }]}>{has(item.pkg) ? <Icon name="check" size={18} color={theme.bg} /> : null}</View>
            </Pressable>
          )}
        />
      )}
      <Button label={`Save ${picked.length} ${picked.length === 1 ? 'app' : 'apps'}`} accessibilityLabel={`Save ${picked.length} apps`} onPress={() => onDone(picked)} theme={theme} style={s.floating} />
    </View>
  );
}

/** Pick apps and hours; Q pauses those apps during those hours. */
export default function AppBlockerScreen({ theme, onClose }: { theme: Theme; onClose: () => void }) {
  const [cfg, setCfg] = useState<BlockerConfig>(defaultBlockerConfig());
  const [status, setStatus] = useState<BlockerStatus | null>(null);
  const [running, setRunning] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [picker, setPicker] = useState(false);
  const [note, setNote] = useState('');
  const [now, setNow] = useState(new Date());
  const [week, setWeek] = useState({ blocks: 0, passes: 0, wentHome: 0 });

  const refresh = useCallback(async () => { setStatus(await getBlockerStatus()); setWeek(summariseLog(await loadBlockLog(), Date.now())); }, []);
  useEffect(() => { (async () => { setCfg(await loadBlockerConfig()); await refresh(); setLoaded(true); })(); }, [refresh]);
  useEffect(() => { const sub = AppState.addEventListener('change', st => { if (st === 'active') { refresh(); } }); return () => sub.remove(); }, [refresh]);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);

  const locked = isLocked(cfg, now);
  const ready = !!status && status.available && status.usage && status.overlay;

  const apply = async (next: BlockerConfig) => {
    setCfg(next);
    const ok = await saveBlockerConfig(next);
    setRunning(ok);
    setNote(next.enabled && !ok ? 'Saved. The blocker starts as soon as both permissions above are allowed.' : '');
    await refresh();
  };
  const update = async (patch: Partial<BlockerConfig>) => {
    if (locked) { setNote('Locked while a block is running. You set it up for moments like this, and it opens again when the block ends.'); return; }
    await apply({ ...cfg, ...patch });
  };
  const setRule = (id: string, patch: Partial<BlockRule>) => update({ rules: cfg.rules.map(r => (r.id === id ? { ...r, ...patch } : r)) });
  const addRule = (p: { name: string; days: number[]; startMin: number; endMin: number }) => update({ rules: [...cfg.rules, { id: `r${Date.now()}`, ...p }].slice(0, 20) });
  const toggleDay = (r: BlockRule, d: number) => { const days = r.days.includes(d) ? r.days.filter(x => x !== d) : [...r.days, d].sort(); if (days.length > 0) { setRule(r.id, { days }); } };
  const shift = (m: number, by: number) => (m + by + 1440) % 1440;
  const stepEnd = (m: number, by: number) => { const n = m + by; return n < 30 ? 1440 : n > 1440 ? 30 : n; };

  if (!loaded) { return <View style={[s.wrap, { backgroundColor: theme.bg, justifyContent: 'center' }]}><ActivityIndicator color={theme.textSecondary} /></View>; }
  const nowActive = activeRules(cfg, now);

  return (
    <View style={[s.wrap, { backgroundColor: theme.bg }]}>
      <DetailHeader title="Payment lock" backLabel="Close payment lock" onBack={onClose} theme={theme} />
      <ScrollView contentContainerStyle={{ paddingBottom: 70 }} showsVerticalScrollIndicator={false}>
        <Card theme={theme}>
        {status && !status.available ? <Text style={[s.warn, { color: theme.warning }]}>The blocker needs the updated Android app. Rebuild it with run-android and this screen will switch on.</Text> : null}

        <View style={[s.row, { opacity: locked ? 0.6 : 1 }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[s.rowLabel, { color: theme.textPrimary }]}>Pause payment apps in my chosen hours</Text>
            <Text style={[s.hint, { color: theme.textSecondary }]}>{cfg.enabled ? (nowActive.length ? 'A block is running right now.' : 'Waiting for your next block.') : 'Off'}</Text>
          </View>
          <Toggle label="Pause payment apps in my chosen hours" value={cfg.enabled} onChange={v => update({ enabled: v })} disabled={locked} theme={theme} />
        </View>
        {locked ? <Text style={[s.warn, { color: theme.warning }]}>Strict mode: settings are locked until this block ends.</Text> : null}
        {note ? <Text style={[s.hint, { color: theme.warning, marginTop: 10 }]} accessibilityLiveRegion="polite">{note}</Text> : null}

        {status?.available && !status.usage ? (
          <View style={{ marginTop: 16 }}>
            <Text style={[s.hint, { color: theme.textSecondary }]}>Step 1. Allow "Usage access" so Q can tell which app is open. Find Q in the list and switch it on.</Text>
            <Button label="Allow usage access" accessibilityLabel="Open usage access settings" onPress={() => getBlocker()?.openUsageAccessSettings()} theme={theme} style={s.action} />
          </View>
        ) : null}
        {status?.available && !status.overlay ? (
          <View style={{ marginTop: 16 }}>
            <Text style={[s.hint, { color: theme.textSecondary }]}>Step 2. Allow "Display over other apps" so Q can show its pause screen on top of the app.</Text>
            <Button label="Allow display over apps" accessibilityLabel="Open display over other apps settings" onPress={() => getBlocker()?.openOverlaySettings()} theme={theme} style={s.action} />
          </View>
        ) : null}
        {ready && cfg.enabled && cfg.apps.length > 0 && !running ? <Text style={[s.hint, { color: theme.textSecondary, marginTop: 12 }]}>Permissions are on. Switch the blocker off and on once to start it.</Text> : null}

        </Card>
        <Card title="Which payment apps" theme={theme}>
        <Text style={[s.hint, { color: theme.textSecondary }]}>{cfg.apps.length === 0 ? 'None chosen yet. Opening one of these, or paying from another app that hands over to one, is paused during your hours.' : cfg.apps.map(a => a.label).join(', ')}</Text>
        <Button kind="ghost" label={cfg.apps.length === 0 ? 'Choose payment apps' : 'Change apps'} accessibilityLabel="Choose payment apps" onPress={() => setPicker(true)} disabled={locked} theme={theme} style={s.action} />

        </Card>
        <Card title="Which hours" theme={theme}>
        {cfg.rules.length === 0 ? <Text style={[s.hint, { color: theme.textSecondary }]}>Add a block below. Hours that pass midnight count for the day they start.</Text> : null}
        {cfg.rules.map(r => (
          <View key={r.id} style={[s.rule, { borderTopColor: theme.border, opacity: locked ? 0.6 : 1 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={[s.rowLabel, { color: theme.textPrimary, flex: 1 }]}>{r.name}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${r.name}`} disabled={locked} onPress={() => update({ rules: cfg.rules.filter(x => x.id !== r.id) })} style={s.remove}><Text style={{ color: theme.textSecondary, fontSize: TypeScale.label, fontFamily: Typography.fontFamilyMedium }}>Remove</Text></Pressable>
            </View>
            <Text style={[s.hint, { color: theme.textSecondary }]}>{ruleSummary(r)}</Text>
            <View style={s.days}>
              {DAY_NAMES.map((n, d) => (
                <Pressable key={n} accessibilityRole="checkbox" accessibilityLabel={n} accessibilityState={{ checked: r.days.includes(d) }} disabled={locked} onPress={() => toggleDay(r, d)}
                  style={[s.day, { borderColor: theme.borderStrong }, r.days.includes(d) && { backgroundColor: theme.glassHighlight, borderColor: theme.textPrimary }]}>
                  <Text style={[s.dayTxt, { color: r.days.includes(d) ? theme.textPrimary : theme.textSecondary }]}>{n[0]}</Text>
                </Pressable>
              ))}
            </View>
            <Stepper theme={theme} disabled={locked} label="From" text={fmtMin(r.startMin)} onMinus={() => setRule(r.id, { startMin: shift(r.startMin, -30) })} onPlus={() => setRule(r.id, { startMin: shift(r.startMin, 30) })} />
            <Stepper theme={theme} disabled={locked} label="Until" text={fmtMin(r.endMin)} onMinus={() => setRule(r.id, { endMin: stepEnd(r.endMin, -30) })} onPlus={() => setRule(r.id, { endMin: stepEnd(r.endMin, 30) })} />
          </View>
        ))}
        <Text style={[s.hint, { color: theme.textSecondary, marginTop: 14 }]}>Add a block</Text>
        <View style={s.chips}>
          {PRESETS.map(p => (
            <Pressable key={p.name} accessibilityRole="button" accessibilityLabel={`Add ${p.name}`} disabled={locked} onPress={() => addRule(p)} style={[s.chip, { backgroundColor: theme.glassStrong, opacity: locked ? 0.5 : 1 }]}><Text style={[s.segTxt, { color: theme.textPrimary }]}>{p.name}</Text></Pressable>
          ))}
        </View>

        </Card>
        <Card theme={theme}>
        <View style={[s.row, { opacity: locked ? 0.6 : 1 }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[s.rowLabel, { color: theme.textPrimary }]}>Also block my risky hours</Text>
            <Text style={[s.hint, { color: theme.textSecondary }]}>Uses the busy spending hours Q has learned about you. They update by themselves.</Text>
          </View>
          <Toggle label="Also block my risky hours" value={cfg.useRiskWindows} onChange={v => update({ useRiskWindows: v })} disabled={locked} theme={theme} />
        </View>

        </Card>
        <Card title="When you really need an app" theme={theme}>
        <Text style={[s.hint, { color: theme.textSecondary }]}>A short wait and a few breaks a day keep it from being a trap. Set breaks to 0 for a hard block.</Text>
        <Stepper theme={theme} disabled={locked} label="Breaks per day" text={`${cfg.maxPasses}`} onMinus={() => update({ maxPasses: Math.max(0, cfg.maxPasses - 1) })} onPlus={() => update({ maxPasses: Math.min(5, cfg.maxPasses + 1) })} />
        <Stepper theme={theme} disabled={locked} label="Wait first" text={`${cfg.waitSeconds} sec`} onMinus={() => update({ waitSeconds: Math.max(0, cfg.waitSeconds - 15) })} onPlus={() => update({ waitSeconds: Math.min(300, cfg.waitSeconds + 15) })} />
        <Stepper theme={theme} disabled={locked} label="Each break" text={`${cfg.passMinutes} min`} onMinus={() => update({ passMinutes: Math.max(1, cfg.passMinutes - 5) })} onPlus={() => update({ passMinutes: Math.min(60, cfg.passMinutes + 5) })} />

        </Card>
        <Card theme={theme}>
        <View style={[s.row, { opacity: locked ? 0.6 : 1 }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[s.rowLabel, { color: theme.textPrimary }]}>Strict mode</Text>
            <Text style={[s.hint, { color: theme.textSecondary }]}>While a block is running, this screen is locked, so a weak moment cannot switch it off. You can change everything again when the block ends.</Text>
          </View>
          <Toggle label="Strict mode" value={cfg.strict} onChange={v => update({ strict: v })} disabled={locked} theme={theme} />
        </View>

        </Card>
        <Card title="This week" theme={theme}>
        <Text style={[s.hint, { color: theme.textSecondary }]}>
          {week.blocks === 0 ? 'No paused openings yet.' : `Q paused an app ${week.blocks} ${week.blocks === 1 ? 'time' : 'times'}. You went home ${week.wentHome} ${week.wentHome === 1 ? 'time' : 'times'} and used ${week.passes} ${week.passes === 1 ? 'break' : 'breaks'}.`}
        </Text>
        </Card>
        <Text style={[s.hint, { color: theme.textSecondary, paddingHorizontal: 18, marginTop: 6 }]}>
          Everything stays on this phone. Q only checks which app is in front while a block is on; it never reads what is inside the app. Some phone makers stop background apps: if blocking stops after a while, allow Q to run in the background in the phone's battery settings. Uninstalling Q removes the lock. Card payments, and payments made fully inside one app, are not covered.
        </Text>
      </ScrollView>

      <Panel mode="screen" visible={picker} onClose={() => setPicker(false)}>
        <AppPicker theme={theme} chosen={cfg.apps} onClose={() => setPicker(false)} onDone={apps => { setPicker(false); update({ apps }); }} />
      </Panel>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: GUTTER, paddingTop: 50 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 54, paddingVertical: 4 },
  rowLabel: { fontSize: TypeScale.label, lineHeight: 21 },
  hint: { fontSize: TypeScale.micro, lineHeight: 20, marginTop: 4, fontFamily: Typography.fontFamilyRegular },
  warn: { fontSize: TypeScale.micro, lineHeight: 20, marginTop: 4, marginBottom: 8, fontFamily: Typography.fontFamilyMedium },
  tag: { fontSize: TypeScale.micro, marginTop: 2, fontFamily: Typography.fontFamilyMedium },
  segTxt: { fontSize: TypeScale.label, fontFamily: Typography.fontFamilyMedium },
  floating: { position: 'absolute', left: GUTTER, right: GUTTER, bottom: 24 },
  search: { marginTop: 14 },
  action: { marginTop: 12 },
  rule: { borderTopWidth: 1, paddingTop: 6, marginTop: 12 },
  remove: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  days: { flexDirection: 'row', gap: 6, marginVertical: 10 },
  day: { flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dayTxt: { fontSize: TypeScale.label, fontFamily: Typography.fontFamilyMedium },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
