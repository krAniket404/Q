import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Beams, Coin } from './Coin';
import QCore from './QCore';
import { THEMES } from '../theme/themes';

/** The lit coin at the top of every sign-in page. While something is loading a thin light circles it. */
export default function AuthHero({ loading = false }: { loading?: boolean }) {
  return <View style={styles.box}>{loading ? <QCore state="analyzing" size={172} /> : <Coin size={172} />}</View>;
}
export const AuthBeams = () => <Beams theme={THEMES.q} height={420} />;

const styles = StyleSheet.create({ box: { height: 172, alignItems: 'center', marginBottom: 32 } });
