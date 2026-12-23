import React, { useState, useEffect, useRef } from 'react';
import { View, Modal, StyleSheet, Share, Dimensions, Animated, Pressable } from 'react-native';
import { Orb } from './Orb';
import RoundButton from './ui/RoundButton';
import Button from './ui/Button';
import Money from './ui/Money';
import Text from './ui/Text';
import { GlowName, glowStyle } from '../theme/glows';
import { Theme } from '../theme/themes';
import { TypeScale } from '../theme/tokens';

const { width } = Dimensions.get('window');

interface Props {
  visible: boolean;
  onClose: () => void;
  scores: { wellness: number; discipline: number; impulse: number; volatility: number };
  wrapData: { totalSpend: number; topCat: string; biggestImpulse: any; persona: { name: string; icon: string; color: string; desc: string } };
  theme: Theme;
}

export default function MonthlyWrapModal({ visible, onClose, scores, wrapData, theme }: Props) {
  const [activeSlide, setActiveSlide] = useState(0);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const C = theme;

  const rupees = (v: number) => Math.round(v || 0).toLocaleString('en-IN');
  const impulse = wrapData.biggestImpulse;
  const share = () => Share.share({
    message: `My month with Q\n\nWellness score: ${scores.wellness}/100\nPersona: ${wrapData.persona.name}\nSpent: ₹${rupees(wrapData.totalSpend)}\nMost on: ${wrapData.topCat}`,
  });

  // One fact per slide: a caption, a value, and at most one sentence.
  const SLIDES: { label: string; value?: React.ReactNode; words?: string; sub?: string; end?: boolean; glow: GlowName }[] = [
    { glow: 'slate', label: 'Your month', words: 'A look back, one thing at a time.' },
    { glow: 'sage', label: 'Wellness score', value: <Money size={96} rupee={false} theme={C}>{scores.wellness}</Money>, sub: 'of 100' },
    { glow: 'dusk', label: 'Persona', words: wrapData.persona.name, sub: wrapData.persona.desc },
    { glow: 'cobalt', label: 'Spent', value: <Money size={60} theme={C}>{rupees(wrapData.totalSpend)}</Money>, sub: `most of it on ${wrapData.topCat}` },
    impulse
      ? { glow: 'ember', label: 'Biggest impulse', value: <Money size={60} theme={C}>{rupees(impulse.amount)}</Money>, sub: `at ${impulse.merchant}`, end: true }
      : { glow: 'ember', label: 'Biggest impulse', words: 'None this month.', end: true },
  ];

  useEffect(() => {
    if (visible) {
      startProgress();
    } else {
      setActiveSlide(0);
      progressAnim.setValue(0);
    }
  }, [visible, activeSlide]);

  const startProgress = () => {
    progressAnim.setValue(0);
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 5000,
      useNativeDriver: false
    }).start(({ finished }) => {
      if (finished) {
        nextSlide();
      }
    });
  };

  const nextSlide = () => {
    if (activeSlide < SLIDES.length - 1) {
      setActiveSlide(activeSlide + 1);
    } else {
      onClose();
    }
  };

  const prevSlide = () => {
    if (activeSlide > 0) {
      setActiveSlide(activeSlide - 1);
    }
  };

  const handlePress = (evt: any) => {
    const x = evt.nativeEvent.locationX;
    if (x < width / 3) {
      prevSlide();
    } else {
      nextSlide();
    }
  };

  if (!visible) return null;

  const slide = SLIDES[activeSlide];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.container, glowStyle(slide.glow, C, '50% 52%', '70% 58%')]} onPress={handlePress}>
        <View style={styles.progress} pointerEvents="none">
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.bar, { backgroundColor: C.unlit }]}>
              <Animated.View style={{ height: '100%', backgroundColor: C.textPrimary, width: i < activeSlide ? '100%' : i === activeSlide ? progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) : '0%' }} />
            </View>
          ))}
        </View>
        <RoundButton icon="close" label="Close monthly wrap" onPress={onClose} theme={C} size={44} onGlow style={styles.close} />

        <View style={styles.slide} pointerEvents="box-none">
          <View pointerEvents="none">
            {activeSlide === 0 ? <Orb size={150} theme={C} style={styles.core} /> : null}
            <Text style={[styles.label, { color: C.textPrimary }]}>{slide.label}</Text>
            {slide.value}
            {slide.words ? <Text style={[styles.words, { color: C.textPrimary }]}>{slide.words}</Text> : null}
            {slide.sub ? <Text style={[styles.sub, { color: C.textPrimary }]}>{slide.sub}</Text> : null}
          </View>
          {slide.end ? <Button kind="ghost" label="Share" onPress={share} theme={C} style={styles.share} /> : null}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 22, paddingTop: 56 },
  progress: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  close: { alignSelf: 'flex-end', marginTop: 14 },
  slide: { flex: 1, justifyContent: 'center', paddingBottom: 110 },
  core: { marginBottom: 36 },
  label: { fontSize: TypeScale.label, marginBottom: 10 },
  words: { fontSize: 34, lineHeight: 43 },
  sub: { fontSize: TypeScale.body, lineHeight: 25, marginTop: 8 },
  share: { alignSelf: 'flex-start', marginTop: 36 },
});
