import React from 'react';
import { StyleSheet } from 'react-native';
import Card from '../ui/Card';
import Text from '../ui/Text';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';

interface Props { persona: { name: string; desc: string }; theme: Theme }

/** Persona as an identity, not a category: the name is the headline. */
export default function PersonaCard({ persona, theme }: Props) {
  return (
    <Card glow="dusk" theme={theme} style={styles.card}>
      <Text style={[styles.name, { color: theme.textPrimary }]}>{persona.name}</Text>
      <Text style={[styles.desc, { color: theme.textPrimary }]}>{persona.desc}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 180, justifyContent: 'flex-end', marginBottom: 0 },
  name: { fontSize: TypeScale.value, lineHeight: 37 },
  desc: { fontSize: TypeScale.label, lineHeight: 22, marginTop: 8 },
});
