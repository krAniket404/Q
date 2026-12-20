import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Text from './Text';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';

interface Props<T extends string> { options: { id: T; label: string; name?: string }[]; value: T | null; onChange: (id: T) => void; theme: Theme; role?: 'tab' | 'radio'; style?: StyleProp<ViewStyle> }

/** One glass track, one lit pill. `name` is what a screen reader says when it should differ from the label. */
export default function Segmented<T extends string>({ options, value, onChange, theme, role = 'tab', style }: Props<T>) {
  return (
    <View accessibilityRole={role === 'tab' ? 'tablist' : 'radiogroup'} style={[styles.track, { backgroundColor: theme.glassStrong }, style]}>
      {options.map(o => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} accessibilityRole={role} accessibilityLabel={o.name || o.label} accessibilityState={{ selected: on }} onPress={() => onChange(o.id)}
            style={({ pressed }) => [styles.item, on && { backgroundColor: theme.glassHighlight, borderColor: theme.borderStrong }, { opacity: pressed ? 0.7 : 1 }]}>
            <Text numberOfLines={1} style={[styles.label, { color: theme.textPrimary }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 25 },
  item: { flex: 1, minHeight: 50, borderRadius: 25, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  label: { fontSize: TypeScale.label },
});
