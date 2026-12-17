import React from 'react';
import { onTabBarScroll } from '../components/FloatingTabBar';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, Switch, Modal } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { Theme, THEMES } from '../theme/themes';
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
  isBiometricEnabled: boolean;
  setIsBiometricEnabled: (v: boolean) => void;
  theme: Theme;
  accountEmail?: string | null;
  onLogout?: () => void;
}

export default function SettingsScreen({
  mode, setMode, resetAppData, userLabels, pinnedFeatures, togglePin,
  currentThemeId, setTheme, isBiometricEnabled, setIsBiometricEnabled, theme, accountEmail, onLogout
}: Props) {
  const [showNotifications, setShowNotifications] = React.useState(false);
  const [showBlocker, setShowBlocker] = React.useState(false);
  const C = theme;

  const handleClearData = () => {
    Alert.alert(
      "Clear App Data",
      "Are you sure you want to wipe your local ML model and settings? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Clear", style: "destructive", onPress: () => resetAppData() }
      ]
    );
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: C.bg }]} contentContainerStyle={{ paddingBottom: 150 }} onScroll={onTabBarScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false}>
      <Text style={[styles.headerTitle, { color: C.textPrimary }]}>Settings</Text>

      {/* Prestige Themes Card */}
      <View style={[styles.glassCard, { padding: 20, marginBottom: 16, borderColor: C.border }]}>
        <Text style={[styles.cardHeaderTitle, { color: C.textSecondary }]}>PRESTIGE THEMES</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
          {Object.values(THEMES).map(t => (
            <TouchableOpacity
                key={t.id}
                onPress={() => setTheme(t.id)}
                style={[
                    styles.themeChip,
                    { borderColor: currentThemeId === t.id ? t.accent : t.border },
                    currentThemeId === t.id && { borderWidth: 2, backgroundColor: 'rgba(255,255,255,0.1)' }
                ]}
            >
              <View style={[styles.themeDot, { backgroundColor: t.accent }]} />
              <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '700' }}>{t.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Security Card */}
      <View style={[styles.glassCard, { padding: 20, marginBottom: 16, borderColor: C.border }]}>
        <Text style={[styles.cardHeaderTitle, { color: C.textSecondary }]}>ELITE SECURITY</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
            <View style={{ flex: 1, marginRight: 16 }}>
                <Text style={{ color: C.textPrimary, fontSize: 15, fontWeight: '700' }}>Biometric Privacy Lock</Text>
                <Text style={{ color: C.textSecondary, fontSize: 12, marginTop: 4 }}>Require Fingerprint/FaceID to unlock app</Text>
            </View>
            <Switch
                value={isBiometricEnabled}
                onValueChange={setIsBiometricEnabled}
                trackColor={{ false: '#333', true: C.accent }}
                thumbColor={isBiometricEnabled ? '#FFF' : '#AAA'}
            />
        </View>
      </View>

      {/* Profile Card */}
      <View style={[styles.glassCard, { padding: 20, marginBottom: 16, borderColor: C.border }]}>
        <Text style={[styles.cardHeaderTitle, { color: C.textSecondary }]}>PROFILE</Text>
        <View style={styles.profileRow}>
          <View style={[styles.avatarBox, { borderColor: C.accent, backgroundColor: `${C.accent}18` }]}>
            <Text style={[styles.avatarText, { color: C.accent }]}>Q</Text>
          </View>
          <View>
            <Text style={[styles.profileName, { color: C.textPrimary }]}>Q User</Text>
            <Text style={[styles.profileMeta, { color: C.textSecondary }]}>{userLabels.length} ML decisions logged</Text>
          </View>
        </View>
      </View>

      {/* Account */}
      {accountEmail && onLogout ? (
        <View style={[styles.glassCard, { padding: 20, marginBottom: 16, borderColor: C.border }]}>
          <Text style={{ color: C.textSecondary, fontSize: 13, marginBottom: 4 }}>Signed in as</Text>
          <Text style={{ color: C.textPrimary, fontSize: 17, fontWeight: '700' }} accessibilityLabel={`Signed in as ${accountEmail}`}>{accountEmail}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Log out"
            activeOpacity={0.7}
            onPress={() => Alert.alert(
              'Log out?',
              'This phone will forget your data and stop sending alerts. Your transactions and labels stay in your account and come back when you log in again. Settings kept only on this phone, such as streak habits, are cleared.',
              [{ text: 'Cancel', style: 'cancel' }, { text: 'Log out', style: 'destructive', onPress: onLogout }]
            )}
            style={{ minHeight: 48, borderRadius: 24, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center', marginTop: 16 }}>
            <Text style={{ color: C.textPrimary, fontSize: 15, fontWeight: '700' }}>Log out</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Notifications */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Notification settings"
        activeOpacity={0.7}
        onPress={() => setShowNotifications(true)}
        style={[styles.glassCard, { padding: 20, marginBottom: 16, borderColor: C.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: C.textPrimary, fontSize: 17, fontWeight: '700' }}>Notifications</Text>
          <Text style={{ color: C.textSecondary, fontSize: 14, marginTop: 4 }}>Heads-ups before your biggest spending hours, bills and budgets.</Text>
        </View>
        <Icon name="chevron-right" size={24} color={C.textSecondary} />
      </TouchableOpacity>
      <Modal visible={showNotifications} animationType="slide" onRequestClose={() => setShowNotifications(false)}>
        <NotificationSettingsScreen theme={C} onClose={() => setShowNotifications(false)} />
      </Modal>

      {/* App blocker */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Payment lock"
        activeOpacity={0.7}
        onPress={() => setShowBlocker(true)}
        style={[styles.glassCard, { padding: 20, marginBottom: 16, borderColor: C.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: C.textPrimary, fontSize: 17, fontWeight: '700' }}>Payment lock</Text>
          <Text style={{ color: C.textSecondary, fontSize: 14, marginTop: 4 }}>Pause GPay, PhonePe and other payment apps in the hours you choose.</Text>
        </View>
        <Icon name="chevron-right" size={24} color={C.textSecondary} />
      </TouchableOpacity>
      <Modal visible={showBlocker} animationType="slide" onRequestClose={() => setShowBlocker(false)}>
        <AppBlockerScreen theme={C} onClose={() => setShowBlocker(false)} />
      </Modal>

      {/* Scoring Mode Card */}
      <View style={[styles.glassCard, { padding: 20, marginBottom: 16, borderColor: C.border }]}>
        <Text style={[styles.cardHeaderTitle, { color: C.textSecondary }]}>SCORING MODE</Text>
        <Text style={[styles.subtext, { color: C.textSecondary }]}>Switch between judgmental and forgiving behavioral analysis.</Text>

        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[styles.modeButton, mode === 'strict' && { backgroundColor: C.accent }]}
            onPress={() => setMode('strict')}
          >
            <Icon name="scale-balance" size={16} color={mode === 'strict' ? '#FFFFFF' : C.textSecondary} style={{ marginRight: 6 }} />
            <Text style={[styles.modeButtonText, { color: mode === 'strict' ? '#FFFFFF' : C.textSecondary }]}>Strict</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeButton, mode === 'liberal' && { backgroundColor: C.accent }]}
            onPress={() => setMode('liberal')}
          >
            <Icon name="heart-outline" size={16} color={mode === 'liberal' ? '#FFFFFF' : C.textSecondary} style={{ marginRight: 6 }} />
            <Text style={[styles.modeButtonText, { color: mode === 'liberal' ? '#FFFFFF' : C.textSecondary }]}>Liberal</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Customize Dashboard Card */}
      <View style={[styles.glassCard, { padding: 20, marginBottom: 16, borderColor: C.border }]}>
        <Text style={[styles.cardHeaderTitle, { color: C.textSecondary }]}>CUSTOMIZE DASHBOARD</Text>
        <Text style={[styles.subtext, { color: C.textSecondary }]}>Pin or unpin features to keep your focus sharp.</Text>

        <View style={{ gap: 10 }}>
          {[
            { id: 'wellness', name: 'Wellness Score' },
            { id: 'persona', name: 'Financial Persona' },
            { id: 'streaks', name: 'Discipline Streaks' },
            { id: 'vault', name: '24-Hour Rule' },
            { id: 'heatmap', name: 'Behavior Map' },
            { id: 'subs', name: 'Subscription Audit' },
            { id: 'repetitive', name: 'Repetitive Payments' },
            { id: 'feed', name: 'AI Behavior Feed' },
            { id: 'forecast', name: 'Spend Forecast' },
            { id: 'goals', name: 'Savings Vault' },
            { id: 'chart', name: 'Weekly Chart' }
          ].map(feature => (
            <TouchableOpacity
              key={feature.id}
              style={styles.pinRow}
              onPress={() => togglePin(feature.id)}
            >
              <Text style={{ color: pinnedFeatures.includes(feature.id) ? C.textPrimary : C.textSecondary, fontSize: 13, fontWeight: '600' }}>
                {feature.name}
              </Text>
              <Icon
                name={pinnedFeatures.includes(feature.id) ? "pin" : "pin-off-outline"}
                size={18}
                color={pinnedFeatures.includes(feature.id) ? C.accent : C.textSecondary}
              />
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Data Management Card */}
      <View style={[styles.glassCard, { padding: 20, borderColor: C.border }]}>
        <Text style={[styles.cardHeaderTitle, { color: C.textSecondary }]}>DATA & PRIVACY</Text>
        <Text style={[styles.subtext, { color: C.textSecondary }]}>Your SMS data is parsed locally on your device. Cloud sync only stores parsed amounts and merchants.</Text>

        <TouchableOpacity style={styles.dangerButton} onPress={handleClearData}>
          <Icon name="trash-can-outline" size={16} color={C.danger} style={{ marginRight: 8 }} />
          <Text style={[styles.dangerButtonText, { color: C.danger }]}>Clear Local App Data</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerTitle: { fontSize: 28, fontWeight: '800', marginBottom: 24, letterSpacing: -0.5, marginTop: 20 },
  glassCard: {
    backgroundColor: "rgba(255,255,255,0.03)",
    borderWidth: 1,
    borderRadius: 24,
  },
  cardHeaderTitle: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 16, textTransform: 'uppercase' },
  subtext: { fontSize: 12, marginBottom: 16, lineHeight: 18 },
  profileRow: { flexDirection: 'row', alignItems: 'center' },
  avatarBox: { width: 44, height: 44, borderRadius: 12, borderWidth: 1.5, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { fontSize: 18, fontWeight: 'bold' },
  profileName: { fontSize: 16, fontWeight: '600' },
  profileMeta: { fontSize: 12, marginTop: 2 },
  modeRow: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, padding: 4 },
  modeButton: { flex: 1, flexDirection: 'row', paddingVertical: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  modeButtonText: { fontSize: 13, fontWeight: '700' },
  pinRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  dangerButton: { backgroundColor: 'rgba(239,68,68,0.1)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)', paddingVertical: 12, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  dangerButtonText: { fontSize: 14, fontWeight: 'bold' },
  themeChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, marginRight: 10, backgroundColor: 'rgba(255,255,255,0.05)' },
  themeDot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 }
});
