import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { move } from '../../theme/motion';
import { useReduceMotion } from '../../hooks/useReduceMotion';

export type PanelMode = 'sheet' | 'screen' | 'fade';
interface Props { visible: boolean; onClose: () => void; mode?: PanelMode; children?: React.ReactNode }

const INSTANT = process.env.NODE_ENV === 'test';

/**
 * The one way anything covers the screen. Native modals each pick their own animation, so this draws it instead,
 * on the same curve and length as everything else:
 *  - sheet:  the dimmer fades and the panel rises from the bottom
 *  - screen: a full screen rises from the bottom
 *  - fade:   the content fades in place
 * It stays mounted until its exit has finished, so closing is as smooth as opening.
 */
export default function Panel({ visible, onClose, mode = 'sheet', children }: Props) {
  const reduce = useReduceMotion();
  const instant = reduce || INSTANT;
  const [shown, setShown] = useState(visible);
  const p = useRef(new Animated.Value(visible ? 1 : 0)).current;

  useEffect(() => {
    if (visible) {
      setShown(true);
      if (instant) { p.setValue(1); return undefined; }
      const run = move(p, 1); run.start();
      return () => run.stop();
    }
    if (instant) { p.setValue(0); setShown(false); return undefined; }
    const run = move(p, 0);
    run.start(({ finished }) => { if (finished) setShown(false); });
    return () => run.stop();
  }, [visible, instant, p]);

  const H = Dimensions.get('window').height;
  const rise = p.interpolate({ inputRange: [0, 1], outputRange: [H, 0] });
  const fill = StyleSheet.absoluteFill;

  return (
    <Modal visible={shown} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      {mode === 'sheet' ? (
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Animated.View style={[fill, styles.shade, { opacity: p }]}>
            <Pressable accessible={false} style={styles.fill} onPress={onClose} />
          </Animated.View>
          <View style={styles.bottom} pointerEvents="box-none">
            <Animated.View style={{ transform: [{ translateY: rise }] }}>{children}</Animated.View>
          </View>
        </KeyboardAvoidingView>
      ) : mode === 'screen' ? (
        <Animated.View style={[styles.fill, { transform: [{ translateY: rise }] }]}>{children}</Animated.View>
      ) : (
        <Animated.View style={[styles.fill, { opacity: p }]}>{children}</Animated.View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shade: { backgroundColor: 'rgba(0,0,0,0.72)' },
  bottom: { flex: 1, justifyContent: 'flex-end' },
});
