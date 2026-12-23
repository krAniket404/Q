import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Beams } from './Coin';
import { Orb } from './Orb';
import QCore from './QCore';
import { THEMES } from '../theme/themes';

/** The orb of light at the top of every sign-in page. While something is loading a thin light circles it. */
export default function AuthHero({ loading = false }: { loading?: boolean }) {
  return <View style={styles.box}>{loading ? <QCore state="analyzing" size={172} /> : <Orb size={150} reach={1.5} />}</View>;
}
export const AuthBeams = () => <Beams theme={THEMES.q} height={420} />;

const styles = StyleSheet.create({ box: { height: 250, alignItems: 'center', justifyContent: 'center', marginBottom: 32 } });
