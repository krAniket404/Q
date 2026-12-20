import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Text from '../ui/Text';
import { Theme } from '../../theme/themes';
import { RADIUS, TypeScale } from '../../theme/tokens';

/** A quiet prompt row with one clear action. */
export default function SmartTrackingBanner({ onPress, theme }: { onPress: () => void; theme: Theme }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Enable Smart Tracking" onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: theme.glass, opacity: pressed ? 0.65 : 1 }]}>
      <View style={styles.main}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Turn on Smart Tracking</Text>
        <Text style={[styles.sub, { color: theme.textSecondary }]}>Capture transactions from GPay, PhonePe and more.</Text>
      </View>
      <Icon name="chevron-right" size={22} color={theme.textPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 18, borderRadius: RADIUS, marginBottom: 12, minHeight: 64 },
  main: { flex: 1 },
  title: { fontSize: TypeScale.label },
  sub: { fontSize: TypeScale.micro, lineHeight: 19, marginTop: 2 },
});
