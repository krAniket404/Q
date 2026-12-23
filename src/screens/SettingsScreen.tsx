import React from 'react';
import { onTabBarScroll } from '../components/FloatingTabBar';
import { View, StyleSheet, Pressable, ScrollView } from 'react-native';
import Panel from '../components/ui/Panel';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import ConfirmButton from '../components/ui/ConfirmButton';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Text from '../components/ui/Text';
import Segmented from '../components/ui/Segmented';
import Sheet from '../components/ui/Sheet';
import Toggle from '../components/ui/Toggle';
import IconBadge from '../components/ui/IconBadge';
import { GlowName } from '../theme/glows';
import CardPicker from '../components/home/CardPicker';
import { Appearance, LIGHT_THEMES, Theme, THEMES } from '../theme/themes';
import { TypeScale } from '../theme/tokens';
import NotificationSettingsScreen from '../notifications/NotificationSettingsScreen';
import AppBlockerScreen from './AppBlockerScreen';

interface Props {
  mode: 'strict' | 'liberal' | null;
  setMode: (mode: 'strict' | 'liberal') => void;
  resetAppData: () => void;
  userLabels: any[];
  pinnedFeatures: string[];
  togglePin: (id: string) => void;
  currentThemeId: string;
  setTheme: (id: string) => void;
  appearance?: Appearance;
  setAppearance?: (a: Appearance) => void;
  isBiometricEnabled: boolean;
  setIsBiometricEnabled: (v: boolean) => void;
  theme: Theme;
  accountEmail?: string | null;
  onLogout?: () => void;
  onDeleteAccount?: () => void;
}

export default function SettingsScreen({
  mode, setMode, resetAppData, userLabels, pinnedFeatures, togglePin,
  currentThemeId, setTheme, appearance = 'dark', setAppearance, isBiometricEnabled, setIsBiometricEnabled, theme, accountEmail, onLogout, onDeleteAccount
}: Props) {
  const [showNotifications, setShowNotifications] = React.useState(false);
  const [showBlocker, setShowBlocker] = React.useState(false);
  const [showCards, setShowCards] = React.useState(false);
  const [showThemes, setShowThemes] = React.useState(false);

  const line = (first?: boolean) => [styles.row, !first && { borderTopWidth: 1, borderTopColor: theme.border }];
  const badge = (b?: [string, GlowName]) => (b ? <IconBadge icon={b[0]} glow={b[1]} theme={theme} /> : null);
  const words = (title: string, sub?: string) => (
    <View style={styles.words}>
      <Text style={[styles.body, { color: theme.textPrimary }]}>{title}</Text>
      {sub ? <Text style={[styles.small, { color: theme.textSecondary }]}>{sub}</Text> : null}
    </View>
  );
  const link = (title: string, sub: string, label: string, onPress: () => void, first?: boolean, b?: [string, GlowName]) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={line(first)}>
      {badge(b)}
      {words(title, sub)}
      <Icon name="chevron-right" size={22} color={theme.textSecondary} />
    </Pressable>
  );
  const choice = (title: string, on: boolean, onPress: () => void, first?: boolean, sub?: string, swatch?: string[]) => (
    <Pressable key={title} accessibilityRole="radio" accessibilityLabel={title} accessibilityState={{ selected: on }} onPress={onPress} style={line(first)}>
      {swatch ? <View style={[styles.swatch, { backgroundColor: swatch[0], borderColor: swatch[1] }]} /> : null}
      {words(title, sub)}
      {on ? <Icon name="check" size={20} color={theme.textPrimary} /> : null}
    </Pressable>
  );

  return (
    <ScrollView contentContainerStyle={styles.scroll} onScroll={onTabBarScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>Settings</Text>

      <Card title="Protection" theme={theme}>
        {link('Notifications', 'Heads-ups before your biggest spending hours, bills and budgets.', 'Notification settings', () => setShowNotifications(true), true, ['bell-outline', 'amber'])}
        {link('Payment lock', 'Pause GPay, PhonePe and other payment apps in the hours you choose.', 'Payment lock', () => setShowBlocker(true), false, ['lock-clock', 'plum'])}
        <View style={line()}>
          {badge(['fingerprint', 'sage'])}
          {words('Privacy lock', 'Ask for your fingerprint, face or PIN to open Q.')}
          <Toggle label="Privacy lock" value={isBiometricEnabled} onChange={setIsBiometricEnabled} theme={theme} />
        </View>
      </Card>

      <Card title="Look" theme={theme}>
        {link('Home cards', `${pinnedFeatures.length} showing`, 'Choose Home cards', () => setShowCards(true), true, ['view-dashboard-outline', 'dusk'])}
        {link('Appearance', theme.name, 'Choose a theme', () => setShowThemes(true), false, ['palette-outline', 'orchid'])}
      </Card>

      <Card title="Scoring" sub={mode === 'strict' ? 'Every purchase counts towards your impulse score.' : 'Purchases you mark "Worth it" are left out.'} theme={theme}>
        <Segmented role="radio" options={[{ id: 'strict', label: 'Strict' }, { id: 'liberal', label: 'Liberal' }]} value={mode} onChange={setMode} theme={theme} />
      </Card>

      <Card title="Account and data" theme={theme}>
        {accountEmail && onLogout ? (
          <View style={styles.block}>
            <Text style={[styles.small, { color: theme.textSecondary }]}>Signed in as</Text>
            <Text style={[styles.body, { color: theme.textPrimary }]} accessibilityLabel={`Signed in as ${accountEmail}`}>{accountEmail}</Text>
          </View>
        ) : null}
        <Text style={[styles.small, { color: theme.textSecondary }]}>Your SMS are read on this phone. Cloud sync stores only amounts and merchants. {userLabels.length} decisions logged.</Text>
        {accountEmail && onLogout ? <ConfirmButton kind="ghost" label="Log out" confirmLabel="Tap again to log out" onConfirm={onLogout} theme={theme} style={styles.button} /> : null}
        {accountEmail && onLogout ? <Text style={[styles.small, { color: theme.textSecondary, textAlign: 'center', marginTop: 8 }]}>Logging out makes this phone forget your data and stop alerts. Your transactions and labels stay in your account and come back when you log in.</Text> : null}
        {accountEmail && onDeleteAccount ? (
          <>
            <ConfirmButton kind="text" label="Delete my account" confirmLabel="Tap again to delete everything" onConfirm={onDeleteAccount} theme={theme} color={theme.danger} style={styles.clear} />
            <Text style={[styles.small, { color: theme.textSecondary, textAlign: 'center' }]}>Deletes your account and everything stored for it in the cloud. This cannot be undone.</Text>
          </>
        ) : null}
        <ConfirmButton kind="text" label="Clear data on this phone" confirmLabel="Tap again to erase this phone's data" onConfirm={resetAppData} theme={theme} color={theme.danger} style={styles.clear} />
      </Card>

      <Panel mode="screen" visible={showNotifications} onClose={() => setShowNotifications(false)}>
        <NotificationSettingsScreen theme={theme} onClose={() => setShowNotifications(false)} />
      </Panel>
      <Panel mode="screen" visible={showBlocker} onClose={() => setShowBlocker(false)}>
        <AppBlockerScreen theme={theme} onClose={() => setShowBlocker(false)} />
      </Panel>
      <CardPicker visible={showCards} onClose={() => setShowCards(false)} pinned={pinnedFeatures} onToggle={togglePin} theme={theme} />
      <Sheet visible={showThemes} onClose={() => setShowThemes(false)} title="Theme" theme={theme}>
        {setAppearance ? (
          <View style={{ marginBottom: 8 }}>
            <Segmented role="radio" options={[{ id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }, { id: 'system', label: 'Match phone', name: 'Match phone setting' }]} value={appearance} onChange={setAppearance} theme={theme} />
          </View>
        ) : null}
        {Object.values(THEMES).map((t, i) => {
          const shown = (theme.mode === 'light' ? LIGHT_THEMES : THEMES)[t.id];
          return choice(t.name, currentThemeId === t.id, () => setTheme(t.id), i === 0, undefined, [shown.accent, shown.borderStrong]);
        })}
      </Sheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: 12, paddingBottom: 150 },
  title: { fontSize: TypeScale.title, lineHeight: 42, marginBottom: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingVertical: 10 },
  words: { flex: 1 },
  body: { fontSize: TypeScale.body },
  small: { fontSize: TypeScale.micro, lineHeight: 20, marginTop: 2 },
  block: { marginBottom: 14 },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 2 },
  button: { marginTop: 18 },
  clear: { marginTop: 8, marginBottom: -8 },
});
