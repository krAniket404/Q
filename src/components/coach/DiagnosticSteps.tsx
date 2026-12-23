import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import QStatus from '../QStatus';
import Text from '../ui/Text';
import Reveal from '../Reveal';
import { Fact } from '../../lib/coachFacts';
import { Theme } from '../../theme/themes';
import { Typography } from '../../theme/typography';
import { TypeScale } from '../../theme/tokens';
import { useReduceMotion } from '../../hooks/useReduceMotion';

/** Shown while the Coach is answering: the real facts Q is looking at, one line at a time. */
export default function DiagnosticSteps({ facts, theme }: { facts: Fact[]; theme: Theme }) {
  const reduce = useReduceMotion();
  const [shown, setShown] = useState(1);
  useEffect(() => {
    if (reduce) { setShown(facts.length); return undefined; }
    setShown(1);
    const id = setInterval(() => setShown(s => Math.min(s + 1, facts.length)), 480);
    return () => clearInterval(id);
  }, [facts, reduce]);

  return (
    <View style={[styles.wrap, { backgroundColor: theme.glass }]} accessible accessibilityLiveRegion="polite" accessibilityLabel="Q is reading your data">
      <QStatus text="reading your data" tone="ai" theme={theme} />
      {facts.slice(0, shown).map((f, i) => (
        <Reveal key={f.label + i}>
          <View style={styles.row}>
            <Text style={[styles.line, { color: theme.textSecondary }]}>
              <Text style={{ color: theme.textPrimary, fontFamily: Typography.fontFamilyMedium }}>{f.label}</Text>
              {`  ${f.detail}`}
            </Text>
          </View>
        </Reveal>
      ))}
      {shown >= facts.length ? <Text style={[styles.writing, { color: theme.textSecondary }]}>Writing the answer…</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12, padding: 18, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 8 },
  line: { flex: 1, fontSize: TypeScale.label, lineHeight: 21, fontFamily: Typography.fontFamilyRegular },
  writing: { fontSize: TypeScale.label, marginTop: 10 },
});
