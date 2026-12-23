import React from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import Panel from './Panel';
import RoundButton from './RoundButton';
import Text from './Text';
import { Theme } from '../../theme/themes';
import { RADIUS, TypeScale } from '../../theme/tokens';
import { Typography } from '../../theme/typography';

interface Props { visible: boolean; onClose: () => void; title: string; sub?: string; theme: Theme; children?: React.ReactNode }

/** The one dialog shape in the app: a panel that rises from the bottom, with a title and a close button. */
export default function Sheet({ visible, onClose, title, sub, theme, children }: Props) {
  return (
    <Panel mode="sheet" visible={visible} onClose={onClose}>
        <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.border }]}>
          <View style={styles.head}>
            <View style={styles.fill}>
              <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
              {sub ? <Text style={[styles.sub, { color: theme.textSecondary }]}>{sub}</Text> : null}
            </View>
            <RoundButton icon="close" label="Close" onPress={onClose} theme={theme} size={40} />
          </View>
          {children}
        </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sheet: { maxHeight: Dimensions.get('window').height * 0.86, borderTopLeftRadius: RADIUS, borderTopRightRadius: RADIUS, borderTopWidth: 1, padding: 20, paddingBottom: 32 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  title: { fontSize: 22, lineHeight: 28, fontFamily: Typography.fontFamilyMedium },
  sub: { fontSize: TypeScale.label, lineHeight: 21, marginTop: 2 },
});
