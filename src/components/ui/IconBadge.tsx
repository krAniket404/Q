import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { GlowName, glowFor } from '../../theme/glows';
import { Theme } from '../../theme/themes';

interface Props { icon: string; theme: Theme; glow?: GlowName; color?: string; size?: number; style?: StyleProp<ViewStyle> }

/** A small rounded tile in a glow's rim colour holding one white icon. It marks what a row is about; it is decoration, not a status. */
export default function IconBadge({ icon, theme, glow, color, size = 36, style }: Props) {
  const bg = color || (glow ? glowFor(glow, theme).edge : theme.glassStrong);
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={[styles.badge, { width: size, height: size, borderRadius: size * 0.36, backgroundColor: bg }, style]}>
      <Icon name={icon} size={Math.round(size * 0.52)} color={theme.textPrimary} />
    </View>
  );
}

const styles = StyleSheet.create({ badge: { alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' } });
