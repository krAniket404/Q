import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Sheet from '../ui/Sheet';
import Text from '../ui/Text';
import Toggle from '../ui/Toggle';
import { HOME_CARDS } from '../../lib/homeCards';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';

interface Props { visible: boolean; onClose: () => void; pinned: string[]; onToggle: (id: string) => void; theme: Theme }

/** What Home shows. Opened from Home itself and from Settings. */
export default function CardPicker({ visible, onClose, pinned, onToggle, theme }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title="What shows on Home" theme={theme}>
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {HOME_CARDS.map((c, i) => (
          <View key={c.id} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.name, { color: theme.textPrimary }]}>{c.name}</Text>
            <Toggle label={`Show ${c.name} on Home`} value={pinned.includes(c.id)} onChange={() => onToggle(c.id)} theme={theme} />
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 54 },
  name: { flex: 1, fontSize: TypeScale.body },
});
