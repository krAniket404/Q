import React from 'react';
import { Image, StyleSheet } from 'react-native';

/** Warm light from the upper left, behind everything. Dim enough that off-white text stays readable on it. */
export default function GlowBackdrop() {
  return <Image source={require('../assets/glow.png')} resizeMode="stretch" style={styles.glow} accessible={false} />;
}

const styles = StyleSheet.create({ glow: { position: 'absolute', top: 0, left: 0, width: '100%', height: 460 } });
