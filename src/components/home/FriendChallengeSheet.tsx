import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Share, StyleSheet, View } from 'react-native';
import Sheet from '../ui/Sheet';
import Field from '../ui/Field';
import Button from '../ui/Button';
import Text from '../ui/Text';
import Segmented from '../ui/Segmented';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';
import { Challenge, HOURS, REWARD, ResultRow, createChallenge, friendOutcome, inviteText, joinChallenge, loadChallenges, myOutcome, settleAll, timeLeft } from '../../lib/challenge';

interface Props { visible: boolean; onClose: () => void; me: string | null; transactions: any[]; emergencyIds: string[]; theme: Theme }

const WORDS: Record<string, string> = { waiting: 'Waiting for a friend', running: 'Still going', made: 'Made it', missed: 'Missed it' };

/** Dare a friend not to spend for a few hours. Each of you sees only whether the other made it. */
export default function FriendChallengeSheet({ visible, onClose, me, transactions, emergencyIds, theme }: Props) {
  const [list, setList] = useState<Challenge[]>([]);
  const [results, setResults] = useState<ResultRow[]>([]);
  const [balance, setBalance] = useState(0);
  const [name, setName] = useState('');
  const [hours, setHours] = useState(12);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!me) { return; }
    const earned = await settleAll(me, transactions, emergencyIds);
    const s = await loadChallenges();
    setList(s.challenges); setResults(s.results); setBalance(s.balance);
    if (s.error) { setNote(s.error); } else if (earned > 0) { setNote(`You both made it. +${earned} Qoins.`); }
  }, [me, transactions, emergencyIds]);
  useEffect(() => { if (visible) { setNote(null); refresh(); } }, [visible, refresh]);

  const start = async () => {
    if (!name.trim()) { setNote('Add the name your friend will see.'); return; }
    setBusy(true);
    const r = await createChallenge(name, hours);
    setBusy(false);
    if (r.error || !r.code) { setNote(r.error || 'Try again.'); return; }
    setNote(null); await refresh();
    Share.share({ message: inviteText(r.code, name.trim(), hours) }).catch(() => {});
  };
  const join = async () => {
    if (!name.trim()) { setNote('Add the name your friend will see.'); return; }
    if (code.trim().length < 6) { setNote('Enter the 6 letter code.'); return; }
    setBusy(true);
    const r = await joinChallenge(code, name);
    setBusy(false);
    if (r.error) { setNote(r.error); return; }
    setCode(''); setNote('You are in. The clock has started.'); await refresh();
  };
  const share = (c: Challenge) => Share.share({ message: inviteText(c.code, c.creator_name, c.window_hours) }).catch(() => {});

  if (!me) {
    return (
      <Sheet visible={visible} onClose={onClose} title="Friend challenge" theme={theme}>
        <Text style={[styles.hint, { color: theme.textSecondary }]}>Sign in to dare a friend.</Text>
      </Sheet>
    );
  }
  return (
    <Sheet visible={visible} onClose={onClose} title="Friend challenge" sub={`Both stay under the window and you each earn ${REWARD} Qoins. No money is at stake.`} theme={theme}>
      <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled">
        <Text style={[styles.balance, { color: theme.textPrimary }]}>{balance} Qoins</Text>
        {list.map(c => {
          const mine = myOutcome(c, transactions, emergencyIds);
          const theirs = friendOutcome(c, me, results);
          const other = c.creator === me ? c.friend_name : c.creator_name;
          return (
            <View key={c.id} style={[styles.card, { borderColor: theme.border }]}>
              <Text style={[styles.title, { color: theme.textPrimary }]}>{c.window_hours} hours{other ? ` with ${other}` : ''}</Text>
              {!c.friend ? (
                <View>
                  <Text style={[styles.hint, { color: theme.textSecondary }]}>Code {c.code}. Waiting for a friend to join.</Text>
                  <Button label="Share invite" kind="ghost" onPress={() => share(c)} theme={theme} style={styles.small} />
                </View>
              ) : (
                <Text style={[styles.hint, { color: theme.textSecondary }]}>
                  You: {WORDS[mine === 'made' && !results.some(r => r.challenge_id === c.id && r.user_id === me) ? 'running' : mine]}. {other}: {WORDS[theirs]}. {timeLeft(c)}
                </Text>
              )}
            </View>
          );
        })}

        <Text style={[styles.label, { color: theme.textSecondary }]}>Your name for friends</Text>
        <Field theme={theme} placeholder="Name" value={name} onChangeText={setName} maxLength={24} />
        <Text style={[styles.label, { color: theme.textSecondary }]}>Start a challenge</Text>
        <Segmented options={HOURS.map(h => ({ id: String(h), label: `${h} hours` }))} value={String(hours)} onChange={v => setHours(Number(v))} theme={theme} />
        <Button label="Dare a friend" onPress={start} loading={busy} theme={theme} style={styles.gap} />
        <Text style={[styles.label, { color: theme.textSecondary }]}>Got a code?</Text>
        <Field theme={theme} placeholder="6 letter code" value={code} onChangeText={t => setCode(t.toUpperCase())} autoCapitalize="characters" maxLength={6} />
        <Button label="Join" kind="ghost" onPress={join} loading={busy} theme={theme} />
        {note ? <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: theme.textPrimary }]}>{note}</Text> : null}
        <Text style={[styles.hint, { color: theme.textSecondary }]}>Your friend never sees amounts or shops, only whether you made it. Emergency purchases, bills and medical spending do not count against you. Qoins are earned only, up to 3 challenges a week.</Text>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  balance: { fontSize: 28, marginBottom: 12 },
  card: { borderWidth: 1, borderRadius: 20, padding: 14, marginBottom: 10 },
  title: { fontSize: TypeScale.body },
  label: { fontSize: TypeScale.label, marginTop: 14, marginBottom: 8 },
  hint: { fontSize: TypeScale.label, lineHeight: 21, marginVertical: 8 },
  gap: { marginTop: 12 },
  small: { minHeight: 40, marginTop: 4 },
});
