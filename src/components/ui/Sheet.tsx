import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import RoundButton from './RoundButton';
import Text from './Text';
import { Theme } from '../../theme/themes';
import { RADIUS, TypeScale } from '../../theme/tokens';
import { Typography } from '../../theme/typography';

interface Props { visible: boolean; onClose: () => void; title: string; sub?: string; theme: Theme; children?: React.ReactNode }

/** The one dialog shape in the app: a panel that rises from the bottom, with a title and a close button. */
export default function Sheet({ visible, onClose, title, sub, theme, children }: Props) {
  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessible={false} style={styles.shade} onPress={onClose} />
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
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shade: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)' },
  sheet: { maxHeight: '86%', marginTop: -RADIUS, borderTopLeftRadius: RADIUS, borderTopRightRadius: RADIUS, borderTopWidth: 1, padding: 20, paddingBottom: 32 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  title: { fontSize: 22, lineHeight: 28, fontFamily: Typography.fontFamilyMedium },
  sub: { fontSize: TypeScale.label, lineHeight: 21, marginTop: 2 },
});
