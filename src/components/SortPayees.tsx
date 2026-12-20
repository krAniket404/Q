import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Sheet from './ui/Sheet';
import Text from './ui/Text';
import { CATEGORIES, Payee } from '../lib/categorizer';
import { Theme } from '../theme/themes';
import { TypeScale } from '../theme/tokens';

/** Sort payees one tap each: the biggest is open, picking a category files it and opens the next. */
export default function SortPayees({ visible, onClose, payees, onPick, theme }: { visible: boolean; onClose: () => void; payees: Payee[]; onPick: (merchant: string, category: string) => void; theme: Theme }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const open = payees.some(p => p.merchant === chosen) ? chosen : payees[0]?.merchant;
  return (
    <Sheet visible={visible} onClose={onClose} title="Sort your payees" sub={payees.length > 0 ? `${payees.length} left, biggest first. Q remembers each one.` : undefined} theme={theme}>
      {payees.length === 0 ? <Text style={[styles.body, { color: theme.textSecondary }]}>All sorted. Your charts and budgets are up to date.</Text> : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {payees.slice(0, 40).map((p, i) => (
            <View key={p.merchant} style={i > 0 && { borderTopWidth: 1, borderTopColor: theme.border }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Sort ${p.merchant}`} accessibilityState={{ expanded: p.merchant === open }} onPress={() => setChosen(p.merchant)} style={styles.row}>
                <View style={styles.main}>
                  <Text numberOfLines={1} style={[styles.body, { color: theme.textPrimary }]}>{p.merchant}</Text>
                  <Text style={[styles.small, { color: theme.textSecondary }]}>{p.count} {p.count === 1 ? 'payment' : 'payments'}</Text>
                </View>
                <Text style={[styles.body, { color: theme.textPrimary }]}>₹{Math.round(p.total).toLocaleString('en-IN')}</Text>
              </Pressable>
              {p.merchant === open ? (
                <View style={styles.chips}>
                  {CATEGORIES.map(c => (
                    <Pressable key={c} accessibilityRole="button" accessibilityLabel={`${p.merchant} is ${c}`} onPress={() => onPick(p.merchant, c)}
                      style={({ pressed }) => [styles.chip, { backgroundColor: pressed ? theme.glassHighlight : theme.glassStrong }]}>
                      <Text style={[styles.small, { color: theme.textPrimary }]}>{c}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          ))}
        </ScrollView>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  main: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  body: { fontSize: TypeScale.body, lineHeight: 23 },
  small: { fontSize: TypeScale.micro, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 16 },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
});
