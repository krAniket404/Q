import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Sheet from '../ui/Sheet';
import Field from '../ui/Field';
import Button from '../ui/Button';
import Text from '../ui/Text';
import Stepper from '../ui/Stepper';
import Segmented from '../ui/Segmented';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';
import { CATEGORIES, CustomStreak, GOALS, RuleKind, describeRule, newStreak, validateStreak } from '../../lib/streaks';

const KINDS: { id: RuleKind; label: string; hint: string }[] = [
  { id: 'merchant', label: 'A shop or app', hint: 'No orders from places you name.' },
  { id: 'category', label: 'A category', hint: 'No purchases in one kind of spending.' },
  { id: 'window', label: 'Late hours', hint: 'Nothing bought between two times.' },
  { id: 'cap', label: 'Daily limit', hint: 'Stay under an amount each day.' },
  { id: 'nospend', label: 'No spend day', hint: 'No spending at all. Bills and medical are fine.' },
];
const hour12 = (h: number) => `${(h % 12) || 12} ${h < 12 ? 'AM' : 'PM'}`;

interface Props { visible: boolean; onClose: () => void; onSave: (s: CustomStreak) => void; theme: Theme }

/** Make your own streak: pick a kind of rule, fill in one detail, choose a goal. */
export default function CustomStreakSheet({ visible, onClose, onSave, theme }: Props) {
  const [kind, setKind] = useState<RuleKind>('merchant');
  const [shops, setShops] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [startHour, setStartHour] = useState(22);
  const [endHour, setEndHour] = useState(6);
  const [cap, setCap] = useState('500');
  const [goal, setGoal] = useState<number | undefined>(7);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const draft = { kind, keywords: shops.split(/[,\n;]+/), category, startHour, endHour, cap: Number(cap.replace(/[^0-9.]/g, '')), goalDays: goal };
  const save = () => {
    const err = validateStreak(draft);
    if (err) { setProblem(err); return; }
    setProblem(null);
    onSave(newStreak({ ...draft, name }));
    setShops(''); setName('');
  };
  const preview = validateStreak(draft) ? null : describeRule(newStreak(draft));

  return (
    <Sheet visible={visible} onClose={onClose} title="Make your own streak" sub="Q checks it for you every day." theme={theme}>
      <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled">
        <Text style={[styles.label, { color: theme.textSecondary }]}>What is it about?</Text>
        <View style={styles.wrap}>
          {KINDS.map(k => <Button key={k.id} label={k.label} kind={k.id === kind ? 'primary' : 'ghost'} onPress={() => setKind(k.id)} theme={theme} style={styles.chip} />)}
        </View>
        <Text style={[styles.hint, { color: theme.textSecondary }]}>{KINDS.find(k => k.id === kind)?.hint}</Text>

        {kind === 'merchant' ? <Field theme={theme} placeholder="Swiggy, Zomato" value={shops} onChangeText={setShops} autoCapitalize="words" /> : null}
        {kind === 'category' ? (
          <View style={styles.wrap}>
            {CATEGORIES.map(c => <Button key={c} label={c} kind={c === category ? 'primary' : 'ghost'} onPress={() => setCategory(c)} theme={theme} style={styles.chip} />)}
          </View>
        ) : null}
        {kind === 'window' ? (
          <View>
            <Stepper label="From" text={hour12(startHour)} onMinus={() => setStartHour((startHour + 23) % 24)} onPlus={() => setStartHour((startHour + 1) % 24)} theme={theme} />
            <Stepper label="Until" text={hour12(endHour)} onMinus={() => setEndHour((endHour + 23) % 24)} onPlus={() => setEndHour((endHour + 1) % 24)} theme={theme} />
          </View>
        ) : null}
        {kind === 'cap' ? <Field theme={theme} placeholder="Daily limit in ₹" keyboardType="numeric" value={cap} onChangeText={setCap} /> : null}

        <Text style={[styles.label, { color: theme.textSecondary }]}>How long?</Text>
        <Segmented options={[...GOALS.map(g => ({ id: String(g), label: `${g} days` })), { id: 'open', label: 'No end' }]} value={goal ? String(goal) : 'open'} onChange={v => setGoal(v === 'open' ? undefined : Number(v))} theme={theme} />

        <Field theme={theme} placeholder="Name it (optional)" value={name} onChangeText={setName} maxLength={40} style={styles.gap} />
        {preview ? <Text style={[styles.hint, { color: theme.textSecondary }]}>{preview}. One free pass for a slip, and you earn another after every 7 clean days. Emergency purchases never count.</Text> : null}
        {problem ? <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: theme.textPrimary }]}>{problem}</Text> : null}
        <Button label="Start streak" onPress={save} theme={theme} style={styles.gap} />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: TypeScale.label, marginTop: 6, marginBottom: 8 },
  hint: { fontSize: TypeScale.label, lineHeight: 21, marginVertical: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { minHeight: 40, paddingHorizontal: 14 },
  gap: { marginTop: 12 },
});
