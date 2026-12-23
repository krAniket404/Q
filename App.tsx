import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import FloatingTabBar, { TAB_BAR_CLEARANCE, TabId, onTabBarScroll } from './src/components/FloatingTabBar';
import { runCycle, replanNow, maybeLiveNudge, ensurePermissionOnce, clearNotificationState } from './src/notifications/NotificationService';
import { signOutEverywhere } from './src/lib/auth';
import { Beams } from './src/components/Coin';
import { Orb } from './src/components/Orb';
import QCore from './src/components/QCore';
import Reveal from './src/components/Reveal';
import Button from './src/components/ui/Button';
import Field from './src/components/ui/Field';
import Sheet from './src/components/ui/Sheet';
import Text from './src/components/ui/Text';
import ThemeVeil, { veil } from './src/components/ui/ThemeVeil';
import { Entitlement, entitlementFrom, loadEntitlement } from './src/lib/entitlement';
import PaywallScreen from './src/screens/PaywallScreen';
import Panel from './src/components/ui/Panel';
import { resilient } from './src/lib/net';
import { Flags, FlagKey, cachedFlags, flagMessage, flagOn, loadFlags } from './src/lib/flags';
import { deleteAccount } from './src/lib/account';
import { keptSummary } from './src/lib/kept';
import HomeHeader from './src/components/home/HomeHeader';
import SmartTrackingBanner from './src/components/home/SmartTrackingBanner';
import QNoticed from './src/components/home/QNoticed';
import PersonaCard from './src/components/home/PersonaCard';
import { forecastMonth } from './src/lib/forecast';
import WeekCard from './src/components/home/WeekCard';
import MonthMapCard from './src/components/home/MonthMapCard';
import HomeTiles, { TileData } from './src/components/home/HomeTiles';
import CardPicker from './src/components/home/CardPicker';
import SortPayees from './src/components/SortPayees';
import { categoryFor, isNamed, unsortedPayees } from './src/lib/categorizer';
import InsightCards, { Insight } from './src/components/home/InsightCards';
import { settleLayout } from './src/theme/motion';
import StatusStrip, { showStatus } from './src/components/ui/StatusStrip';
import FriendChallengeSheet from './src/components/home/FriendChallengeSheet';
import CustomStreakSheet from './src/components/home/CustomStreakSheet';
import { addCheckin, checkinLine, evaluateCheckins, pendingToday, sanitizeCheckins } from './src/lib/checkin';
import { CustomStreak, MAX_CUSTOM, describeRule, evaluateStreak, sanitizeStreaks } from './src/lib/streaks';
import { ForecastDetail, GoalsDetail, HABITS, RepeatsDetail, StreaksDetail, SubscriptionsDetail, WaitDetail } from './src/components/home/Details';
import { DEFAULT_PINS, HOME_CARDS, LAYOUT_VERSION, pinsFromSaved } from './src/lib/homeCards';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  StyleSheet, View, PermissionsAndroid, NativeModules, StatusBar, useColorScheme, AppState, ActivityIndicator, ScrollView,
  RefreshControl, Vibration, UIManager, Platform, DeviceEventEmitter, Linking
} from 'react-native';
import { parseBankSMS, ParsedTransaction } from './src/lib/smsParser';
import { calculateDisciplineScore, calculateImpulseIndex, calculateWellnessScore, calculateVolatilityScore, detectSubscriptionLeaks } from './src/lib/behavioralEngine';
import { backfillHistory } from './src/lib/historicalSync';
import { UserBehaviorModel, UserLabel } from './src/lib/personalization';
import BudgetsScreen from './src/screens/BudgetsScreen';
import TransactionsScreen from './src/screens/TransactionsScreen';
import AICoachScreen from './src/screens/AICoachScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AuthScreen from './src/screens/AuthScreen';
import { MONEY_QUOTES } from './src/lib/quotes';
import { isLateNight } from './src/lib/rhythm';
import Toggle from './src/components/ui/Toggle';
import { GUTTER, TypeScale } from './src/theme/tokens';
import { Typography } from './src/theme/typography';
import WowModal from './src/components/WowModal';
import WellnessCard from './src/components/WellnessCard';
import MonthlyWrapModal from './src/components/MonthlyWrapModal';
import { supabase } from './src/lib/supabase';
import ConsentScreen from './src/screens/ConsentScreen';
import NewPasswordScreen from './src/screens/NewPasswordScreen';
import { handleAuthUrl } from './src/lib/authLink';
import { CONSENT_KEY, consentIsCurrent, consentRecord } from './src/lib/legal';
import { Appearance, themeFor } from './src/theme/themes';

const { SmsModule } = NativeModules;
const STORAGE_KEY = 'centiq_state_v1';

// Layout changes animate on Android too
if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}

// Haptic Feedback Helper
const triggerHaptic = (ms: number = 15) => {
  Vibration.vibrate(ms);
};

export default function App() {
  // --- STATE ---
  const [goals, setGoals] = useState<any[]>([]);
  const [showAddGoalModal, setShowAddGoalModal] = useState(false);
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [newGoalCurrent, setNewGoalCurrent] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showMonthlyWrap, setShowMonthlyWrap] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [depositGoalId, setDepositGoalId] = useState<string | null>(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [pendingPurchases, setPendingPurchases] = useState<any[]>([]);
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [pauseName, setPauseName] = useState('');
  const [pauseAmount, setPauseAmount] = useState('');
  const [activeStreaks, setActiveStreaks] = useState<Record<string, number>>({});
  const [showStreakModal, setShowStreakModal] = useState(false);
  const [checkins, setCheckins] = useState<string[]>([]);
  const [customStreaks, setCustomStreaks] = useState<CustomStreak[]>([]);
  const [showFriend, setShowFriend] = useState(false);
  const [showCustomStreak, setShowCustomStreak] = useState(false);
  const [openTile, setOpenTile] = useState<string | null>(null);   // the Home tile whose details are open
  const [showCardPicker, setShowCardPicker] = useState(false);
  const [morningQuote, setMorningQuote] = useState<string | null>(null);
  const [showWowModal, setShowWowModal] = useState(false);
  const [manualCategories, setManualCategories] = useState<{[key: string]: string}>({});
  const [emergencyTxnIds, setEmergencyTxnIds] = useState<string[]>([]);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [emergencyTxnId, setEmergencyTxnId] = useState<string | null>(null);
  const [emergencyReason, setEmergencyReason] = useState('');
  const [pinnedFeatures, setPinnedFeatures] = useState<string[]>(DEFAULT_PINS);
  const [merchantMap, setMerchantMap] = useState<{[key: string]: string}>({});
  const [currentThemeId, setCurrentThemeId] = useState('q');
  const [appearance, setAppearance] = useState<Appearance>('dark');
  const systemIsDark = useColorScheme() !== 'light';
  const [isBiometricEnabled, setIsBiometricEnabled] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const theme = themeFor(currentThemeId, appearance, systemIsDark);
  const C = theme; // Backward compatibility for existing UI

  const [morningBriefing, setMorningBriefing] = useState<string | null>(null);
  const [showBriefing, setShowBriefing] = useState(false);
  const [isFetchingBriefing, setIsFetchingBriefing] = useState(false);
  const [notifAccessEnabled, setNotifAccessEnabled] = useState<boolean>(true);
  // The first frame of Home is drawn only once this is known, so the banner is never inserted above content already on screen.
  const [notifReady, setNotifReady] = useState(false);
  const notifChecked = useRef(false);

  // PASTE YOUR GEMINI API KEY HERE
  const API_KEY = 'YOUR_GEMINI_API_KEY';

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);   // null = not checked yet
  const [authChecked, setAuthChecked] = useState(false);
  const [showSort, setShowSort] = useState(false);
  const [recovering, setRecovering] = useState<boolean>(false);   // true while someone from a reset-password email chooses a new password
  const [permissionDenied, setPermissionDenied] = useState<boolean>(false);
  const [consentGiven, setConsentGiven] = useState<boolean | null>(null);   // null = still checking
  const [transactions, setTransactions] = useState<ParsedTransaction[]>([]);
  const [scores, setScores] = useState({ discipline: 0, impulse: 0, volatility: 0, wellness: 0, savingsRate: 0 });

  const [mode, setMode] = useState<'strict' | 'liberal' | null>(null);
  const [worthItTxnIds, setWorthItTxnIds] = useState<string[]>([]);
  const [entitlement, setEntitlement] = useState<Entitlement>(entitlementFrom(null));
  const [showPaywall, setShowPaywall] = useState(false);
  const [flags, setFlags] = useState<Flags>({});
  const [activeTab, setActiveTab] = useState<'dashboard' | 'transactions' | 'budgets' | 'coach' | 'settings'>('dashboard');

  const [model] = useState(new UserBehaviorModel());
  const [userLabels, setUserLabels] = useState<UserLabel[]>([]);
  const [labeledTxnIds, setLabeledTxnIds] = useState<string[]>([]);

  const phoneReadRef = useRef(false);
  const [session, setSession] = useState<{ uid: string; email?: string | null } | null>(null);

  // --- EFFECTS ---

  // Links in confirmation and reset-password emails open the app at centiq://login-callback.
  useEffect(() => {
    const onUrl = async (url: string | null) => {
      const r = await handleAuthUrl(url, kind => { if (kind === 'recovery') { setRecovering(true); } });
      if (r.kind === 'error') { showStatus(r.message); }
      else if (r.kind === 'signed-in' && r.type === 'signup') { showStatus('Email confirmed. Welcome to Q.'); }
    };
    Linking.getInitialURL().then(onUrl).catch(() => {});
    const sub = Linking.addEventListener('url', e => { onUrl(e.url); });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    (async () => { try { setConsentGiven(consentIsCurrent(await SmsModule.loadData(CONSENT_KEY))); } catch { setConsentGiven(false); } })();
  }, []);

  const handleAgree = async () => {
    try { await SmsModule.saveData(CONSENT_KEY, consentRecord()); } catch {}
    setConsentGiven(true);
  };

  useEffect(() => {
    // Show nothing but the waiting screen until we know who is signed in. If that takes very long (no network), offer sign-in.
    const timer = setTimeout(() => setAuthChecked(true), 10000);

    const initApp = async () => {
      await loadSavedData();
      setIsLoaded(true);      // saving is allowed from here on, so never set this before the saved data is in
      try {
        const { data } = await supabase.auth.getSession();
        const u = data?.session?.user;
        if (u) {
          setSession({ uid: u.id, email: u.email });
          pullFromCloud(u.id);
          fetchMLFromSupabase(u.id);
        }
      } catch (e) {}
      setAuthChecked(true);
      clearTimeout(timer);
    };

    initApp();

    // Auth listener
    const { data: supaAuthListener } = supabase.auth.onAuthStateChange((event, supaSession) => {
      const u = supaSession?.user;
      if (u) {
        setSession({ uid: u.id, email: u.email });
        // Supabase must not be called from inside this callback: it can block its own sign-in check.
        if (event === 'SIGNED_IN') { setTimeout(() => { pullFromCloud(u.id); fetchMLFromSupabase(u.id); }, 0); }
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
      }
      if (u || event === 'SIGNED_OUT') { setAuthChecked(true); }
    });

    return () => {
      supaAuthListener?.subscription?.unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (isBiometricEnabled && isLoaded) {
      setIsLocked(true);
      handleBiometricUnlock();
    }
  }, [isBiometricEnabled, isLoaded]);

  const handleBiometricUnlock = async () => {
    try {
      const success = await SmsModule.authenticateUser();
      if (success) {
        setIsLocked(false);
      }
    } catch (e: any) {
      console.log("Biometric Auth Error:", e);
      const errorMsg = e.message || e.toString();

      if (errorMsg.includes("not enrolled") || errorMsg.includes("no biometric")) {
        setIsLocked(false);
        setIsBiometricEnabled(false);
        saveState({ isBiometricEnabled: false });
        showStatus('Set up a fingerprint or screen lock in your phone settings to use Privacy lock.');
      }
      // If user cancelled, we just stay on the lock screen with the "Unlock Now" button
    }
  };

  useEffect(() => {
    const checkNotifAccess = async () => {
      try {
        const enabled = await SmsModule.isNotificationServiceEnabled();
        if (notifChecked.current) settleLayout();   // after the first look, a change slides in on the one curve
        setNotifAccessEnabled(enabled);
      } catch (e) {}
      notifChecked.current = true;
      setNotifReady(true);
    };
    checkNotifAccess();
    const giveUp = setTimeout(() => setNotifReady(true), 1500);   // never hold the first screen for a slow answer

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkNotifAccess();
    });
    return () => { sub.remove(); clearTimeout(giveUp); };
  }, []);

  // Check for notification button clicks when app opens
  useEffect(() => {
    const checkPendingNotif = async () => {
      try {
        const result = await SmsModule.getPendingNotifLabel();
        if (result.status === 'found' && transactions.length > 0) {
          const recentTxn = transactions.find(t => t.type === 'debit');
          if (recentTxn) {
            const isImpulsive = result.isImpulsive;
            handleLabelTransaction(recentTxn, isImpulsive);
            showStatus(`Your latest purchase is now marked ${isImpulsive ? 'Impulsive' : 'Worth it'}.`);
          }
        }
      } catch (e) {
        console.warn("Failed to check pending notif", e);
      }
    };

    checkPendingNotif();

    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        checkPendingNotif();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [transactions]);

  useEffect(() => {
    const checkDailyBriefing = async () => {
      try {
        const lastShownDate = await SmsModule.loadData('last_briefing_date');
        const today = new Date().toDateString();

        if (lastShownDate !== today && transactions.length > 0) {
          setIsFetchingBriefing(true);
          setShowBriefing(true);
          await fetchMorningBriefing();
          await SmsModule.saveData('last_briefing_date', today);
        }
      } catch (e) {
        console.warn("Briefing check failed", e);
      }
    };

    if (hasPermission && mode) {
      checkDailyBriefing();
    }
  }, [hasPermission, mode, transactions]);

  // --- MEMOS ---

  const dailyQuote = useMemo(() => {
    if (!MONEY_QUOTES || MONEY_QUOTES.length === 0) return null;
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 0);
    const diff = now.getTime() - startOfYear.getTime();
    const oneDay = 1000 * 60 * 60 * 24;
    const dayOfYear = Math.floor(diff / oneDay);
    const quoteIndex = dayOfYear % MONEY_QUOTES.length;
    return MONEY_QUOTES[quoteIndex];
  }, []);

  const avgAmount = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return 0;
    const debitTxns = transactions.filter(t => t.type === 'debit');
    return debitTxns.length > 0 ? debitTxns.reduce((sum, t) => sum + t.amount, 0) / debitTxns.length : 0;
  }, [transactions]);

  const monthForecast = useMemo(() => forecastMonth(Array.isArray(transactions) ? transactions : []), [transactions]);
  const monthlyForecast = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return { projectedSpend: 0, overspendRisk: 0, riskLevel: 'Low', riskColor: C.success };
    const now = new Date();
    const { projected: projectedSpend } = monthForecast;
    const monthlyIncome = transactions.filter(t => t.type === 'credit' && t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear()).reduce((a, b) => a + b.amount, 0);

    const riskRatio = monthlyIncome > 0 ? (projectedSpend / monthlyIncome) : 0;
    const overspendRisk = Math.max(0, Math.min(100, Math.round(riskRatio * 100)));
    let riskLevel = 'Low';
    let riskColor = C.success;
    if (overspendRisk > 85) { riskLevel = 'High'; riskColor = C.danger; }
    else if (overspendRisk > 65) { riskLevel = 'Moderate'; riskColor = C.warning; }
    return { projectedSpend: Math.round(projectedSpend), overspendRisk, riskLevel, riskColor };
  }, [transactions, monthForecast]);

  const wowInsights = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return null;
    const debitTxns = transactions.filter(t => t.type === 'debit');
    if (debitTxns.length === 0) return null;
    const totalSpend = debitTxns.reduce((a, b) => a + b.amount, 0);

    const lateNightTxns = debitTxns.filter(t => t.date.getHours() >= 21 || t.date.getHours() <= 4);
    const dayTxns = debitTxns.filter(t => t.date.getHours() > 4 && t.date.getHours() < 21);
    const avgLate = lateNightTxns.length > 0 ? lateNightTxns.reduce((a, b) => a + b.amount, 0) / lateNightTxns.length : 0;
    const avgDay = dayTxns.length > 0 ? dayTxns.reduce((a, b) => a + b.amount, 0) / dayTxns.length : 0;
    const lateNightPct = avgDay > 0 ? Math.round(((avgLate - avgDay) / avgDay) * 100) : 0;

    const dayTotals: { [key: string]: number } = {};
    debitTxns.forEach(t => { const d = t.date.getDay(); dayTotals[d] = (dayTotals[d] || 0) + t.amount; });
    const maxDayIndex = Object.keys(dayTotals).sort((a, b) => dayTotals[b] - dayTotals[a])[0];
    const dayNames = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
    const maxDayName = dayNames[maxDayIndex as any];
    const maxDayPct = totalSpend > 0 ? Math.round((dayTotals[maxDayIndex] / totalSpend) * 100) : 0;

    const overspendAmount = (monthlyForecast?.projectedSpend || 0) - (transactions.filter(t => t.type === 'credit' && t.date.getMonth() === new Date().getMonth()).reduce((a, b) => a + b.amount, 0));

    return { lateNightPct, maxDayName, maxDayPct, overspendAmount };
  }, [transactions, monthlyForecast]);

  const monthlyWeeklyData = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return [];
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const getMonday = (date: Date) => {
      const d = new Date(date);
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1);
      d.setDate(diff);
      d.setHours(0, 0, 0, 0);
      return d;
    };

    const weeksMap: { [key: string]: { day: string; amount: number }[] } = {};

    transactions.forEach(t => {
      const txnDate = new Date(t.date);
      if (t.type === 'debit' && txnDate.getMonth() === currentMonth && txnDate.getFullYear() === currentYear) {
        const monday = getMonday(txnDate);
        const weekKey = monday.toISOString();

        if (!weeksMap[weekKey]) {
          weeksMap[weekKey] = [
            { day: 'Mon', amount: 0 }, { day: 'Tue', amount: 0 }, { day: 'Wed', amount: 0 },
            { day: 'Thu', amount: 0 }, { day: 'Fri', amount: 0 }, { day: 'Sat', amount: 0 }, { day: 'Sun', amount: 0 }
          ];
        }
        const mapIndex = (txnDate.getDay() + 6) % 7;
        weeksMap[weekKey][mapIndex].amount += Math.round(t.amount * 100) / 100;
      }
    });

    const sortedWeekKeys = Object.keys(weeksMap).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    const currentMonday = getMonday(now);

    return sortedWeekKeys
      .filter(weekKey => new Date(weekKey) <= currentMonday)
      .map((weekKey, index) => ({
        weekNum: index + 1,
        data: weeksMap[weekKey]
      }));
  }, [transactions]);

  const globalMaxSpend = useMemo(() => {
    let max = 0;
    if (Array.isArray(monthlyWeeklyData)) {
      monthlyWeeklyData.forEach(week => {
        week.data.forEach(day => {
          if (day.amount > max) max = day.amount;
        });
      });
    }
    return max > 0 ? max : 1;
  }, [monthlyWeeklyData]);

  const recurringCharges = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return { knownSubscriptions: [], repetitivePayments: [], leaks: [], totalSubsCost: 0, totalRepetitiveCost: 0 };
    const result = detectSubscriptionLeaks(transactions, worthItTxnIds) || { knownSubscriptions: [], repetitivePayments: [], leaks: [] };
    const knownSubs = result.knownSubscriptions || [];
    const repetitivePays = result.repetitivePayments || [];
    const leaks = result.leaks || [];
    const totalSubsCost = knownSubs.reduce((sum: number, l: any) => sum + l.amount, 0);
    const totalRepetitiveCost = repetitivePays.reduce((sum: number, l: any) => sum + l.amount, 0);
    return { knownSubscriptions: knownSubs, repetitivePayments: repetitivePays, leaks, totalSubsCost, totalRepetitiveCost };
  }, [transactions, worthItTxnIds]);

  // Smart alerts: learn from taps, re-plan the next 7 days, and (once) ask for permission when there is something to send.
  useEffect(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return;
    runCycle({
      transactions,
      labeledTxnIds,
      worthItTxnIds,
      recurring: [...((recurringCharges as any).knownSubscriptions || []), ...((recurringCharges as any).repetitivePayments || [])],
    }).then(plan => ensurePermissionOnce(plan)).catch(() => {});
  }, [transactions, labeledTxnIds, worthItTxnIds, recurringCharges]);

  // Taps on notification buttons happen while the app is closed; pick them up when it comes back.
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { if (state === 'active') replanNow().catch(() => {}); });
    return () => sub.remove();
  }, []);

  const behavioralProfile = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) {
      return { persona: { name: 'The Balanced Spender', desc: 'You have a healthy mix of discipline and spontaneity.', icon: 'scale-balance', color: C.accent }, heatmap: [] };
    }
    const debitTxns = transactions.filter(t => t.type === 'debit');
    const catTotals: { [key: string]: number } = {};
    debitTxns.forEach(t => { catTotals[t.category || 'Other'] = (catTotals[t.category || 'Other'] || 0) + t.amount; });
    const topCat = Object.keys(catTotals).sort((a, b) => catTotals[b] - catTotals[a])[0];

    let persona = { name: 'The Balanced Spender', desc: 'You have a healthy mix of discipline and spontaneity.', icon: 'scale-balance', color: C.accent };
    if (scores.impulse > 60 && scores.volatility > 60) {
      persona = { name: 'The Midnight Impulser', desc: 'High volatility and late-night triggers. You act fast and feel it later.', icon: 'flash-alert', color: C.danger };
    } else if (scores.discipline > 70 && scores.savingsRate > 50) {
      persona = { name: 'The Stealth Saver', desc: 'Highly disciplined. You crush your savings goals without thinking twice.', icon: 'shield-check', color: C.success };
    } else if (recurringCharges.knownSubscriptions.length >= 4) {
      persona = { name: 'The Subscription Hoarder', desc: 'You have 4+ active recurring subscriptions. Time to audit and cancel the unused ones!', icon: 'package-variant-closed', color: C.purple };
    } else if (topCat === 'Dining & Delivery' && scores.impulse > 50) {
      persona = { name: 'The Foodie Impulser', desc: 'Dining & Delivery is your top category, and your impulse score is high. Those late-night deliveries add up!', icon: 'food-apple-outline', color: C.warning };
    } else if (scores.impulse > 40 && scores.discipline < 50) {
      persona = { name: 'The Weekend Warrior', desc: 'You stay disciplined during the week, but cut loose on the weekends.', icon: 'party-popper', color: C.warning };
    }

    const days: { date: Date; amount: number; late: number; isImpulsive: boolean }[] = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const dayTxns = transactions.filter(t => new Date(t.date).toDateString() === date.toDateString() && t.type === 'debit');
      const amount = dayTxns.reduce((a, b) => a + b.amount, 0);
      const isImpulsive = dayTxns.some(t => t.date.getHours() >= 22 || t.date.getHours() <= 4 || t.amount > avgAmount * 1.5);
      const late = dayTxns.filter(t => isLateNight(t.date.getHours())).reduce((a, b) => a + b.amount, 0);
      days.push({ date, amount, late, isImpulsive });
    }
    return { persona, heatmap: days };
  }, [scores, transactions, avgAmount, recurringCharges]);

  // The pull cord. It sets an explicit Dark or Light (so Match phone is switched off) and the room changes from behind a veil, with no flash.
  const toggleMode = () => {
    const next = theme.mode === 'dark' ? 'light' : 'dark';
    veil(theme.bg);
    triggerHaptic(15);
    setAppearance(next);
    saveState({ appearance: next });
  };
  const keptNow = useMemo(() => keptSummary(transactions, new Date()), [transactions]);
  const monthlySpendTotal = useMemo(() => {
    const now = new Date();
    return transactions
      .filter(t => t.type === 'debit' && t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear())
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const todaySpend = useMemo(() => {
    const today = new Date().toDateString();
    return transactions.filter(t => t.type === 'debit' && t.date.toDateString() === today).reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const unsorted = useMemo(() => unsortedPayees(transactions, merchantMap), [transactions, merchantMap]);

  const behaviorFeed = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return [];
    const insights: Insight[] = [];
    const debitTxns = transactions.filter(t => t.type === 'debit');
    const weekendTxns = debitTxns.filter(t => t.date.getDay() === 0 || t.date.getDay() === 6);
    const weekendSpend = weekendTxns.reduce((a, b) => a + b.amount, 0);
    const totalSpend = debitTxns.reduce((a, b) => a + b.amount, 0);
    if (totalSpend > 0 && weekendSpend / totalSpend > 0.4) {
      insights.push({ kind: 'weekend', icon: 'calendar-weekend-outline', title: 'Weekends', figure: (weekendSpend / totalSpend) * 100, unit: '%', share: weekendSpend / totalSpend, text: 'Of your money goes out on Saturdays and Sundays.' });
    }
    const lateNightTxns = debitTxns.filter(t => t.date.getHours() >= 22 || t.date.getHours() <= 4);
    if (lateNightTxns.length > 2) {
      insights.push({ kind: 'late', icon: 'weather-night', title: 'Late nights', figure: lateNightTxns.length, unit: 'purchases', share: lateNightTxns.length / debitTxns.length, text: `${Math.round((lateNightTxns.length / debitTxns.length) * 100)}% of your purchases, made between 10 PM and 4 AM. Highly likely to be impulsive.` });
    }
    const catTotals: { [key: string]: number } = {};
    debitTxns.forEach(t => { catTotals[t.category || 'Other'] = (catTotals[t.category || 'Other'] || 0) + t.amount; });
    const topCat = Object.keys(catTotals).sort((a, b) => catTotals[b] - catTotals[a])[0];
    if (topCat && catTotals[topCat] > 0) {
      insights.push({ kind: 'top', icon: 'tag-outline', title: 'Top category', figure: catTotals[topCat], rupee: true, share: catTotals[topCat] / totalSpend, ...(topCat === 'Other' && unsorted.length > 0
        ? { sort: true, text: `${Math.round((catTotals[topCat] / totalSpend) * 100)}% of your spending is not in a category yet.` }
        : { text: `${topCat} is ${Math.round((catTotals[topCat] / totalSpend) * 100)}% of your spending. Consider setting a budget for it.` }) });
    }
    const highValueTxns = debitTxns.filter(t => t.amount > avgAmount * 3);
    if (highValueTxns.length > 0) {
      insights.push({ kind: 'unusual', icon: 'chart-bell-curve', title: 'Unusual spending', figure: highValueTxns.length, unit: highValueTxns.length === 1 ? 'purchase' : 'purchases', share: highValueTxns.length / debitTxns.length, text: `${Math.max(1, Math.round((highValueTxns.length / debitTxns.length) * 100))}% of your purchases, each over three times your average of ₹${Math.round(avgAmount).toLocaleString('en-IN')}.` });
    }

    // Subscription Leak Insights
    recurringCharges.leaks.forEach(leak => {
      insights.unshift(leak.type === 'duplicate'
        ? { kind: 'duplicate', icon: 'content-copy', title: 'Duplicate charge', figure: leak.amount, rupee: true, text: `${leak.merchant}: ${leak.reason}.` }
        : { kind: 'hike', icon: 'trending-up', title: 'Subscription went up', figure: leak.amount, rupee: true, unit: leak.previousAmount ? `was ₹${Math.round(leak.previousAmount).toLocaleString('en-IN')}` : undefined, from: leak.previousAmount, text: leak.merchant });
    });

    // Vault Automation: Surplus Detection (Fix #3)
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const isEndOfMonth = now.getDate() >= daysInMonth - 5;
    const surplus = (monthlyForecast?.projectedSpend || 0) < (transactions.filter(t => t.type === 'credit' && t.date.getMonth() === now.getMonth()).reduce((a, b) => a + b.amount, 0)) * 0.8;

    if (isEndOfMonth && monthlySpendTotal < (monthlyForecast?.projectedSpend || 0) * 0.9) {
        const remaining = Math.round((monthlyForecast?.projectedSpend || 0) - monthlySpendTotal);
        if (remaining > 1000) {
            insights.unshift({
                kind: 'sweep',
                icon: 'piggy-bank-outline',
                title: 'Money left over',
                figure: remaining,
                rupee: true,
                text: 'Still unspent compared with your forecast for this month.',
            });
        }
    }

    return insights;
  }, [transactions, avgAmount, theme, monthlyForecast, monthlySpendTotal]);

  const unlockedStreaks = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return ['late_night', 'weekend'];
    const unlocked = ['late_night', 'weekend'];
    const debitTxns = transactions.filter(t => t.type === 'debit');
    const hasMerchant = (keywords: string[]) => {
      return debitTxns.some(t => {
        const m = (t.merchant || '').toUpperCase();
        return keywords.some(k => m.includes(k));
      });
    };
    if (hasMerchant(['AMAZON', 'FLIPKART', 'MYNTRA', 'AJIO', 'NYKAA'])) unlocked.push('online_shopping');
    if (hasMerchant(['SWIGGY', 'ZOMATO', 'DOMINOS', 'EATS', 'PIZZA', 'MCDONALD', 'KFC', 'BURGER', 'SUBWAY', 'WENDYS'])) unlocked.push('dining_discipline');
    if (hasMerchant(['UBER', 'OLA', 'RAPIDO', 'LYFT'])) unlocked.push('ride_hailing');
    if (hasMerchant(['STARBUCKS', 'CCD', 'CAFE', 'COFFEE', 'COSTA'])) unlocked.push('coffee');
    return Array.from(new Set(unlocked));
  }, [transactions]);

  const streakData = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return {};
    const debitTxns = transactions.filter(t => t.type === 'debit');
    if (debitTxns.length === 0) return {};

    const totalSpend = debitTxns.reduce((a, b) => a + b.amount, 0);
    const avgAmt = totalSpend / debitTxns.length;
    const results: { [key: string]: number } = {};

    Object.entries(activeStreaks || {}).forEach(([streakId, activationTime]) => {
      let streakCount = 0;
      let checkDate = new Date();
      checkDate.setHours(0, 0, 0, 0);
      const activationDate = new Date(activationTime);
      activationDate.setHours(0, 0, 0, 0);

      // We only count forward from activationDate
      // If today is Sept 10 and we set it Sept 10, streak is 0 until Sept 11
      // Actually, user wants it to start from the date they set it.
      // Usually, a streak of "1 day" means 1 full day of discipline.

      while (checkDate >= activationDate) {
        const dateStr = checkDate.toDateString();
        const dayTxns = debitTxns.filter(t => t.date.toDateString() === dateStr);

        let broken = false;
        if (dayTxns.length > 0) {
          if (streakId === 'late_night') {
            broken = dayTxns.some(t => {
              const h = t.date.getHours();
              return h >= 22 || h <= 6;
            });
          } else if (streakId === 'weekend') {
            const day = checkDate.getDay();
            if (day === 0 || day === 6) {
              broken = dayTxns.some(t => t.amount > avgAmt * 1.5);
            }
          } else if (streakId === 'dining_discipline') {
            broken = dayTxns.some(t => {
              const m = (t.merchant || '').toUpperCase();
              return m.includes('SWIGGY') || m.includes('ZOMATO') || m.includes('DOMINOS') || m.includes('EATS') || m.includes('PIZZA') ||
                     m.includes('MCDONALD') || m.includes('KFC') || m.includes('BURGER') || m.includes('SUBWAY') || m.includes('WENDYS');
            });
          } else if (streakId === 'online_shopping') {
            broken = dayTxns.some(t => {
              const m = (t.merchant || '').toUpperCase();
              return m.includes('AMAZON') || m.includes('FLIPKART') || m.includes('MYNTRA') || m.includes('AJIO') || m.includes('NYKAA');
            });
          } else if (streakId === 'ride_hailing') {
            broken = dayTxns.some(t => {
              const m = (t.merchant || '').toUpperCase();
              return m.includes('UBER') || m.includes('OLA') || m.includes('RAPIDO') || m.includes('LYFT');
            });
          } else if (streakId === 'coffee') {
            broken = dayTxns.some(t => {
              const m = (t.merchant || '').toUpperCase();
              return m.includes('STARBUCKS') || m.includes('CCD') || m.includes('CAFE') || m.includes('COFFEE') || m.includes('COSTA');
            });
          }
        }

        if (broken) {
          break;
        } else {
          streakCount++;
          checkDate.setDate(checkDate.getDate() - 1);
          if (streakCount > 365) break;
        }
      }
      results[streakId] = Math.max(0, streakCount - 1);
    });
    return results;
  }, [transactions, activeStreaks]);

  const monthlyWrapData = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0 || !behavioralProfile) {
      return { totalSpend: 0, topCat: 'N/A', biggestImpulse: undefined, persona: { name: 'Loading...', desc: '', icon: 'progress-clock', color: C.accent } };
    }
    const now = new Date();
    const debitTxns = transactions.filter(t => t.type === 'debit' && t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear());
    const totalSpend = debitTxns.reduce((a, b) => a + b.amount, 0);

    const catTotals: { [key: string]: number } = {};
    debitTxns.forEach(t => { catTotals[t.category || 'Other'] = (catTotals[t.category || 'Other'] || 0) + t.amount; });
    const topCat = Object.keys(catTotals).sort((a, b) => catTotals[b] - catTotals[a])[0] || 'N/A';

    const liberalTxns = debitTxns.filter(t => !worthItTxnIds.includes(t.id!) && !emergencyTxnIds.includes(t.id!));
    const liberalTotalSpend = liberalTxns.reduce((a, b) => a + b.amount, 0);
    const avgLiberalAmt = liberalTxns.length > 0 ? liberalTotalSpend / liberalTxns.length : 0;

    const impulseTxns = liberalTxns.filter(t => t.date.getHours() >= 22 || t.date.getHours() <= 4 || t.amount > avgLiberalAmt * 1.5);
    const biggestImpulse = impulseTxns.sort((a, b) => b.amount - a.amount)[0];

    return { totalSpend, topCat, biggestImpulse, persona: behavioralProfile.persona };
  }, [transactions, behavioralProfile, worthItTxnIds, emergencyTxnIds]);

  // --- HANDLERS ---

  const loadSavedData = async () => {
    try {
      const raw = await SmsModule.loadData(STORAGE_KEY);
      if (!raw) {
        setMode('liberal');
        await saveState({ mode: 'liberal' });
        return null;
      }
      const parsed = JSON.parse(raw);
      if (!parsed.mode) {
        parsed.mode = 'liberal';
        setMode('liberal');
        await saveState({ mode: 'liberal' });
      } else {
        setMode(parsed.mode);
      }
      if (parsed.userLabels) setUserLabels(parsed.userLabels);
      if (parsed.labeledTxnIds) setLabeledTxnIds(parsed.labeledTxnIds);
      if (parsed.worthItTxnIds) setWorthItTxnIds(parsed.worthItTxnIds);
      if (parsed.goals) setGoals(parsed.goals);
      if (parsed.activeStreaks) {
        if (Array.isArray(parsed.activeStreaks)) {
            // Migration: Convert array to object with current time as activation
            const migrated: Record<string, number> = {};
            parsed.activeStreaks.forEach((id: string) => { migrated[id] = Date.now(); });
            setActiveStreaks(migrated);
            saveState({ activeStreaks: migrated });
        } else {
            setActiveStreaks(parsed.activeStreaks);
        }
      }
      if (parsed.checkins) setCheckins(sanitizeCheckins(parsed.checkins));
      if (parsed.customStreaks) setCustomStreaks(sanitizeStreaks(parsed.customStreaks));
      if (parsed.manualCategories) setManualCategories(parsed.manualCategories);
      if (parsed.emergencyTxnIds) setEmergencyTxnIds(parsed.emergencyTxnIds);
      setPinnedFeatures(pinsFromSaved(parsed));
      if (parsed.merchantMap) setMerchantMap(parsed.merchantMap);
      if (parsed.currentThemeId) setCurrentThemeId(parsed.currentThemeId);
      if (parsed.appearance === 'dark' || parsed.appearance === 'light' || parsed.appearance === 'system') setAppearance(parsed.appearance);
      if (parsed.isBiometricEnabled) setIsBiometricEnabled(parsed.isBiometricEnabled);

      if (Array.isArray(parsed.transactions)) {
        const hydratedTxns = parsed.transactions.map((t: any) => ({
          ...t,
          date: new Date(t.date)
        }));
        setTransactions(hydratedTxns);
      }

      if (parsed.scores) setScores(parsed.scores);
      return parsed;
    } catch (e) {
      console.warn("Failed to load saved data", e);
      return null;
    }
  };

  const saveState = async (overrides: any = {}) => {
    if (!isLoaded) return; // Prevent overwriting with empty state

    const payload = {
      mode: overrides.mode ?? mode,
      userLabels: overrides.userLabels ?? userLabels,
      labeledTxnIds: overrides.labeledTxnIds ?? labeledTxnIds,
      worthItTxnIds: overrides.worthItTxnIds ?? worthItTxnIds,
      goals: overrides.goals ?? goals,
      transactions: overrides.transactions ?? transactions,
      scores: overrides.scores ?? scores,
      activeStreaks: overrides.activeStreaks ?? activeStreaks,
      checkins: overrides.checkins ?? checkins,
      customStreaks: overrides.customStreaks ?? customStreaks,
      manualCategories: overrides.manualCategories ?? manualCategories,
      emergencyTxnIds: overrides.emergencyTxnIds ?? emergencyTxnIds,
      pinnedFeatures: overrides.pinnedFeatures ?? pinnedFeatures,
      layoutVersion: LAYOUT_VERSION,
      merchantMap: overrides.merchantMap ?? merchantMap,
      currentThemeId: overrides.currentThemeId ?? currentThemeId,
      appearance: overrides.appearance ?? appearance,
      isBiometricEnabled: overrides.isBiometricEnabled ?? isBiometricEnabled,
    };
    try { await SmsModule.saveData(STORAGE_KEY, JSON.stringify(payload)); } catch (e) {}
  };

  const resetAppData = async () => {
    try {
      await SmsModule.saveData(STORAGE_KEY, JSON.stringify({}));
      phoneReadRef.current = false;
      setMode(null); setHasPermission(null); setTransactions([]); setMerchantMap({}); setManualCategories({}); setUserLabels([]);
      setLabeledTxnIds([]); setWorthItTxnIds([]); setCheckins([]); setCustomStreaks([]);
      setScores({ discipline: 0, impulse: 0, volatility: 0, wellness: 0, savingsRate: 0 });
    } catch (e) {}
  };

  // Log out: leave both account systems, clear this phone's data so the next person never sees it, stop alerts.
  const handleLogout = async () => {
    await signOutEverywhere();
    await clearNotificationState().catch(() => {});
    await resetAppData();
    setSession(null);
  };

  // Who has Pro comes from the server. While the paywall is switched off (see src/lib/entitlement.ts) everybody has it.
  useEffect(() => { if (session?.uid) loadEntitlement(session.uid).then(setEntitlement); }, [session?.uid]);
  // Remote switches: the last answer first (so a feature you turned off stays off offline), then the fresh one.
  useEffect(() => {
    let alive = true;
    cachedFlags().then(f => alive && setFlags(f));
    const refresh = () => loadFlags().then(f => alive && setFlags(f));
    refresh();
    const sub = AppState.addEventListener('change', s => { if (s === 'active') refresh(); });
    return () => { alive = false; sub.remove(); };
  }, []);
  const featureOn = (key: FlagKey): boolean => { if (flagOn(flags, key)) return true; showStatus(flagMessage(flags, key)); return false; };
  const requirePro = (): boolean => { if (entitlement.pro) return true; setShowPaywall(true); return false; };

  // Deletes the account on the server first. Only when that worked is this phone cleared, so a failure never leaves a half-deleted account.
  const handleDeleteAccount = async () => {
    showStatus('Deleting your account…');
    const r = await deleteAccount();
    if (!r.ok) { showStatus(r.message || 'Could not delete the account.'); return; }
    await handleLogout();
    showStatus('Your account is deleted.');
  };

  // Once signed in and agreed, see whether SMS access is already allowed, and read the latest messages if it is.
  useEffect(() => {
    if (!isLoaded || !session || !consentGiven || hasPermission !== null) { return; }
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS).catch(() => false).then(granted => {
      if (granted) { if (!mode) { setMode('liberal'); } fetchSMS(); }
      setHasPermission(granted);
    });
  }, [isLoaded, session, consentGiven, hasPermission]);

  const requestPermission = async () => {
    try {
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.READ_SMS,
        PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      ]);

      if (
        granted[PermissionsAndroid.PERMISSIONS.READ_SMS] === PermissionsAndroid.RESULTS.GRANTED &&
        granted[PermissionsAndroid.PERMISSIONS.RECEIVE_SMS] === PermissionsAndroid.RESULTS.GRANTED
      ) {
        setHasPermission(true); setPermissionDenied(false);
        if (!mode) {
          setMode('liberal');
          await saveState({ mode: 'liberal' });
        }
        fetchSMS();
      } else {
        setPermissionDenied(true);   // never close the app on someone: explain, and let them try again
      }
    } catch (err) {}
  };

  const requestNotificationAccess = async () => {
    NativeModules.SmsModule.openNotificationSettings();
  };

  const fetchMorningBriefing = async () => {
    try {
      const now = new Date();
      const last24Hours = transactions.filter(t => {
        const diff = now.getTime() - t.date.getTime();
        return diff < (24 * 60 * 60 * 1000);
      });

      const txnsSummary = last24Hours.map(t =>
        `${t.type === 'credit' ? 'Income' : 'Spent'} ₹${t.amount} at ${t.merchant || t.bank} (${t.category || 'Other'})`
      ).join(', ');

      const prompt = `
        You are a Gen-Z behavioral finance coach. Generate a 2-sentence proactive morning briefing.
        Sentence 1: A brief, encouraging good morning greeting acknowledging their financial wellness score (${scores.wellness}/100).
        Sentence 2: One actionable insight based on their last 24 hours of spending (Transactions: ${txnsSummary || 'No spending in the last 24 hours.'}).
        Keep it under 40 words. Do not use markdown or hashtags.
      `;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 100 }
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
          setMorningBriefing(data.candidates[0].content.parts[0].text);
        } else {
          setMorningBriefing("Good morning! Ready to make some smart financial moves today?");
        }
      } else {
        setMorningBriefing("Good morning! Ready to make some smart financial moves today?");
      }
      const randomQuote = MONEY_QUOTES[Math.floor(Math.random() * MONEY_QUOTES.length)];
      setMorningQuote(randomQuote);

    } catch (e) {
      setMorningBriefing("Good morning! Ready to make some smart financial moves today?");
    } finally {
      setIsFetchingBriefing(false);
    }
  };

  const checkBudgetAlerts = async (txns: ParsedTransaction[]) => {
    try {
      const rawBudgets = await SmsModule.loadData('budgets:v1');
      if (!rawBudgets) return;
      const budgets = JSON.parse(rawBudgets);

      const now = new Date();
      const spentByCategory: { [key: string]: number } = {};
      txns.filter(t => t.type === 'debit' && t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear())
          .forEach(t => {
            const cat = t.category || 'Other';
            spentByCategory[cat] = (spentByCategory[cat] || 0) + t.amount;
          });

      for (const [cat, limit] of Object.entries(budgets)) {
        const spent = spentByCategory[cat] || 0;
        const pct = (spent / (limit as number)) * 100;

        // Alert thresholds
        const lastAlertKey = `last_alert_${cat}_${now.getMonth()}`;
        const lastAlertRaw = await SmsModule.loadData(lastAlertKey);
        const lastAlertPct = lastAlertRaw ? parseFloat(lastAlertRaw) : 0;

        let title = "";
        let msg = "";

        if (pct >= 100 && lastAlertPct < 100) {
            title = `⚠️ Budget Blown: ${cat}`;
            msg = `You've spent ₹${Math.round(spent)} against your ₹${limit} budget. Pause and breathe!`;
        } else if (pct >= 90 && lastAlertPct < 90) {
            title = `🔴 Critical: ${cat} Budget`;
            msg = `You are at 90% of your budget (₹${Math.round(spent)}/₹${limit}). Consider stopping for the month.`;
        } else if (pct >= 70 && lastAlertPct < 70) {
            title = `🟡 Warning: ${cat} Budget`;
            msg = `You've used 70% of your budget. Slow down!`;
        }

        // Special logic for "Other" (Fix #3)
        if (cat === 'Other' && pct >= 50 && lastAlertPct < 50) {
             title = `📦 Organize your 'Other' Spend`;
             msg = `Your 'Other' category is getting big (₹${Math.round(spent)}). Categorize items to see where your money is actually going!`;
        }

        if (title) {
            await SmsModule.saveData(lastAlertKey, pct.toString());
            await SmsModule.showNotification(title, msg);
        }
      }
    } catch (e) {
      console.warn("Budget alert check failed", e);
    }
  };

  const fetchSMS = async () => {
    try {
      const rawSmsList = await SmsModule.readBankSMS();
      const parsedTxns = backfillHistory(rawSmsList);

      // Use Merchant Map for auto-categorization (Fix #4)
      parsedTxns.forEach((txn) => {
        txn.id = `${txn.date.getTime()}_${txn.amount}_${txn.merchant}_${txn.type}`;
        txn.category = categoryFor(txn, merchantMap, manualCategories);
      });

      settleLayout();
      if (parsedTxns.length > 0) {
        phoneReadRef.current = true;   // the phone's own messages win over the cloud copy
        setTransactions(parsedTxns);
      }
      syncToCloud(parsedTxns);

      // Check budget alerts on refresh
      checkBudgetAlerts(parsedTxns);

      const debitTxns = parsedTxns.filter(t => t.type === 'debit');
      if (debitTxns.length === 0) return;

      const worthIt = worthItTxnIds;
      const emergencies = emergencyTxnIds;
      const liberalTxns = debitTxns.filter(t => !worthIt.includes(t.id!) && !emergencies.includes(t.id!));

      const now = new Date();
      const monthlyDebit = debitTxns.filter(t => t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear()).reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
      const monthlyCredit = parsedTxns.filter(t => t.type === 'credit' && t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear()).reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

      const discipline = calculateDisciplineScore(debitTxns, emergencies);
      const impulse = calculateImpulseIndex(liberalTxns, monthlyCredit, emergencies);
      const volatility = calculateVolatilityScore(debitTxns, emergencies);
      const savingsRate = monthlyCredit > 0 ? Math.max(0, Math.min(100, ((monthlyCredit - monthlyDebit) / monthlyCredit) * 100)) : 0;

      const wellness = calculateWellnessScore(discipline, impulse, volatility);
      setScores({ discipline, impulse, volatility, wellness, savingsRate });

      const existingLabels = userLabels;
      if (existingLabels && existingLabels.length > 0) {
        model.train(existingLabels);
        setUserLabels(existingLabels);
        if (session) syncMLToSupabase(session.uid);
      } else {
        const totalSpend = debitTxns.reduce((sum, t) => sum + t.amount, 0);
        const avgAmt = totalSpend / debitTxns.length;
        const pseudoLabels: UserLabel[] = debitTxns.map(t => {
          const features = model.extractFeatures(t, avgAmt);
          const hour = t.date.getHours();
          const isImpulsive = (hour >= 22 || hour <= 6) || t.amount > avgAmt ? 1 : 0;
          return { txnFeatures: features, isImpulsive };
        });
        model.train(pseudoLabels);
        setUserLabels(pseudoLabels);
        saveState({ userLabels: pseudoLabels });
        if (session) syncMLToSupabase(session.uid);
      }

      saveState({
        transactions: parsedTxns,
        scores: { discipline, impulse, volatility, wellness, savingsRate }
      });

    } catch (e) {
      console.error("Failed to read SMS", e);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchSMS();
    setIsRefreshing(false);
  };

  const handleLabelTransaction = (txn: ParsedTransaction, isImpulsive: boolean) => {
    const features = model.extractFeatures(txn, avgAmount);
    const newLabel: UserLabel = { txnFeatures: features, isImpulsive: isImpulsive ? 1 : 0 };
    const updatedLabels = [...userLabels, newLabel];
    const updatedLabeledIds = [...labeledTxnIds, txn.id!];
    const updatedWorthIt = isImpulsive ? worthItTxnIds.filter(id => id !== txn.id!) : [...worthItTxnIds, txn.id!];

    settleLayout();

    setUserLabels(updatedLabels);
    setLabeledTxnIds(updatedLabeledIds);
    setWorthItTxnIds(updatedWorthIt);
    model.train(updatedLabels);

    if (session) {
      syncMLToSupabase(session.uid);
      // Save label to Supabase ml_labels table
      try {
        supabase.from('ml_labels').insert({
          user_id: session.uid,
          txn_features: features,
          is_impulsive: isImpulsive
        }).then(() => {}, () => {});
      } catch (e) {}
    }

    const debitTxns = transactions.filter(t => t.type === 'debit');
    const liberalTxns = debitTxns.filter(t => !updatedWorthIt.includes(t.id!) && !emergencyTxnIds.includes(t.id!));
    const newImpulse = calculateImpulseIndex(liberalTxns, 0, emergencyTxnIds);
    const newWellness = calculateWellnessScore(scores.discipline, newImpulse, scores.volatility);
    setScores({ ...scores, impulse: newImpulse, wellness: newWellness });
    saveState({ userLabels: updatedLabels, labeledTxnIds: updatedLabeledIds, worthItTxnIds: updatedWorthIt });
  };

  const handleSetCategory = (txnId: string, newCategory: string) => {
    const targetTxn = transactions.find(t => t.id === txnId);
    if (!targetTxn) return;
    if (isNamed(targetTxn.merchant)) { setPayeeCategory(targetTxn.merchant, newCategory); return; }
    // "Unknown" covers many different payees, so a choice there is only about this one payment.
    const updated = { ...manualCategories, [txnId]: newCategory };
    setManualCategories(updated);
    applyCategories(merchantMap, updated);
  };

  const setPayeeCategory = (merchant: string, category: string) => {
    const updated = { ...merchantMap, [merchant]: category };
    setMerchantMap(updated);
    applyCategories(updated, manualCategories);
  };

  const applyCategories = (byMerchant: { [key: string]: string }, byTxn: { [key: string]: string }) => {
    const updatedTransactions = transactions.map(t => {
      const picked = (t.id && byTxn[t.id]) || (isNamed(t.merchant) && byMerchant[t.merchant]);
      return picked ? { ...t, category: categoryFor(t, byMerchant, byTxn) } : t;
    });
    setTransactions(updatedTransactions);
    saveState({ merchantMap: byMerchant, manualCategories: byTxn, transactions: updatedTransactions });

    // Recalculate scores and check alerts
    const debitTxns = updatedTransactions.filter(t => t.type === 'debit');
    const worthIt = worthItTxnIds;
    const emergencies = emergencyTxnIds;
    const liberalTxns = debitTxns.filter(t => !worthIt.includes(t.id!) && !emergencies.includes(t.id!));

    const discipline = calculateDisciplineScore(debitTxns, emergencies);
    const impulse = calculateImpulseIndex(liberalTxns, 0, emergencies);
    const volatility = calculateVolatilityScore(debitTxns, emergencies);
    const wellness = calculateWellnessScore(discipline, impulse, volatility);

    setScores(prev => ({ ...prev, discipline, impulse, volatility, wellness }));

    // Check budget alerts after update
    checkBudgetAlerts(updatedTransactions);
  };

  const syncToCloud = async (txns: ParsedTransaction[]) => {
    if (!session || !isLoaded || !flagOn(flags, 'cloud_sync')) return;
    const userId = session.uid;
    console.log(`[Backend] Syncing ${txns.length} transactions to cloud for user ${userId}...`);

    // Cloud sync (Syncs to Supabase transactions & profiles tables)
    try {
      if (txns.length > 0) {
        const supaPayload = txns.slice(0, 100).map(t => ({
          user_id: userId,
          amount: t.amount || 0,
          merchant: t.merchant || 'Unknown',
          category: t.category || 'Other',
          txn_date: t.date ? t.date.toISOString() : new Date().toISOString(),
          type: t.type || 'debit'
        }));

        await resilient(() => supabase.from('transactions').upsert(supaPayload, { ignoreDuplicates: true }));
      }

      await resilient(() => supabase.from('profiles').upsert({
        id: userId,
        mode: mode || 'liberal'
      }, { onConflict: 'id' }));

      console.log(`[Backend] Supabase Cloud sync complete ✅`);
    } catch (e) {
      console.warn('[Backend] Supabase Cloud sync warning', e);
    }
  };

  const pullFromCloud = async (userId: string) => {
    try {
      console.log("[Backend] Pulling transaction history from cloud...");

      // 2. Try Supabase Transactions
      try {
        const { data: supaTxns, error } = await supabase
          .from('transactions')
          .select('*')
          .eq('user_id', userId)
          .limit(200);

        if (supaTxns && supaTxns.length > 0 && !error) {
          const cloudTxns: ParsedTransaction[] = supaTxns.map(t => ({
            id: t.id,
            amount: t.amount || 0,
            merchant: t.merchant || 'Unknown',
            category: t.category === 'Food' ? 'Dining & Delivery' : t.category && t.category !== 'Other' ? t.category : categoryFor({ merchant: t.merchant || 'Unknown' }),
            date: new Date(t.txn_date || Date.now()),
            type: t.type || 'debit',
            bank: 'Supabase Sync',
            raw: '[Cloud Restore]'
          }));

          setTransactions(prev => {
            if (phoneReadRef.current) { return prev; }
            const merged = [...prev];
            cloudTxns.forEach(ct => {
              if (!merged.some(pt => pt.amount === ct.amount && pt.merchant === ct.merchant && pt.date.getTime() === ct.date.getTime())) {
                merged.push(ct);
              }
            });
            return merged.sort((a, b) => b.date.getTime() - a.date.getTime());
          });
        }
      } catch (e) {}

    } catch (e) {
      console.error("[Backend] Pull from cloud failed ❌", e);
    }
  };

  const syncMLToSupabase = async (userId: string) => {
    if (!model) return;
    const modelData = model.getModel();
    try {
      const { error } = await supabase
        .from('user_models')
        .upsert({
          user_id: userId,
          weights: modelData.weights,
          bias: modelData.bias,
          label_count: modelData.labelCount,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });

      if (error) throw error;
      console.log("ML weights synced to Supabase");
    } catch (e) {
      console.warn("Supabase ML sync failed", e);
    }
  };

  const fetchMLFromSupabase = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_models')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (data && !error) {
        console.log("Restoring ML weights from Supabase");
        model.loadModel({
          weights: data.weights,
          bias: data.bias,
          labelCount: data.label_count
        });
      }
    } catch (e) {
      console.warn("Supabase ML fetch failed", e);
    }
  };

  const handleDepositFunds = () => {
    if (!depositAmount || !depositGoalId) return;
    const updatedGoals = goals.map(g =>
      g.id === depositGoalId
        ? { ...g, current: g.current + parseFloat(depositAmount) }
        : g
    );
    setGoals(updatedGoals);
    saveState({ goals: updatedGoals });
    setDepositGoalId(null);
    setDepositAmount('');
    triggerHaptic(30);
  };

  useEffect(() => {
    const loadPending = async () => {
      const raw = await SmsModule.loadData('pending_purchases');
      if (raw) setPendingPurchases(JSON.parse(raw));
    };
    loadPending();
  }, []);

  const addPendingPurchase = async () => {
    if (!pauseName) return;
    const newPurchase = {
      id: Date.now().toString(),
      name: pauseName,
      amount: parseFloat(pauseAmount) || 0,
      unlockTime: Date.now() + (24 * 60 * 60 * 1000)
    };
    const updated = [newPurchase, ...pendingPurchases];
    setPendingPurchases(updated);
    await SmsModule.saveData('pending_purchases', JSON.stringify(updated));

    try {
        await SmsModule.scheduleRepeatingNotification(
            `vault_${newPurchase.id}`,
            6.0,
            "Cooling Off Check-in ❄️",
            `Do you still want to buy ${newPurchase.name}? Tap to decide.`
        );
    } catch (e) {}

    setPauseName('');
    setPauseAmount('');
    setShowPauseModal(false);
  };

  const resolvePurchase = async (id: string, bought: boolean) => {
    const purchase = pendingPurchases.find(p => p.id === id);
    if (bought) {
      showStatus(`You waited 24 hours. Go ahead and buy ${purchase?.name}.`);
    } else {
      showStatus(`Well done. You saved ₹${purchase?.amount}.`);
    }
    const updated = pendingPurchases.filter(p => p.id !== id);
    setPendingPurchases(updated);
    await SmsModule.saveData('pending_purchases', JSON.stringify(updated));

    try {
        await SmsModule.cancelNotification(`vault_${id}`);
    } catch (e) {}
  };

  const handleToggleEmergency = (txnId: string) => {
    const isEmergency = emergencyTxnIds.includes(txnId);
    let updated;
    if (isEmergency) {
      updated = emergencyTxnIds.filter(id => id !== txnId);
    } else {
      updated = [...emergencyTxnIds, txnId];
    }
    setEmergencyTxnIds(updated);
    saveState({ emergencyTxnIds: updated });

    const debitTxns = transactions.filter(t => t.type === 'debit');
    const worthIt = worthItTxnIds;
    const liberalTxns = debitTxns.filter(t => !worthIt.includes(t.id!) && !updated.includes(t.id!));

    const discipline = calculateDisciplineScore(debitTxns, updated);
    const impulse = calculateImpulseIndex(liberalTxns, 0, updated);
    const volatility = calculateVolatilityScore(debitTxns, updated);
    const wellness = calculateWellnessScore(discipline, impulse, volatility);

    setScores({ ...scores, discipline, impulse, volatility, wellness });
    Vibration.vibrate(20);
  };

  const handleAddGoal = () => {
    if (!newGoalName || !newGoalTarget) {
      showStatus('Add a goal name and a target amount.');
      return;
    }
    const colors = [C.accent, C.success, C.warning, C.purple, C.danger];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    const newGoal = {
      id: Date.now().toString(),
      name: newGoalName,
      target: parseFloat(newGoalTarget),
      current: parseFloat(newGoalCurrent) || 0,
      color: randomColor,
      deadline: 'No deadline'
    };
    const updatedGoals = [...goals, newGoal];
    setGoals(updatedGoals);
    saveState({ goals: updatedGoals });
    setNewGoalName('');
    setNewGoalTarget('');
    setNewGoalCurrent('');
    setShowAddGoalModal(false);
    triggerHaptic(30);
  };

  const togglePin = (featureId: string) => {
    settleLayout();
    const isPinned = pinnedFeatures.includes(featureId);
    let updated;
    if (isPinned) {
      updated = pinnedFeatures.filter(id => id !== featureId);
    } else {
      updated = [...pinnedFeatures, featureId];
    }
    setPinnedFeatures(updated);
    saveState({ pinnedFeatures: updated });
    triggerHaptic(10);
  };

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener('transaction_notification', (notificationText: string) => {
      const parsedTxn = parseBankSMS(notificationText, Date.now());
      if (parsedTxn && parsedTxn.amount > 0) {
        setTransactions(prev => {
          const isDuplicate = prev.some(t =>
            Math.abs(t.amount - parsedTxn.amount) < 0.01 &&
            (t.merchant === parsedTxn.merchant || parsedTxn.raw.includes(t.merchant)) &&
            (Math.abs(new Date(t.date).getTime() - Date.now()) < 300000)
          );
          if (!isDuplicate) {
            const newTxn: ParsedTransaction = {
              ...parsedTxn,
              id: `${Date.now()}_${parsedTxn.amount}_${parsedTxn.merchant}_${parsedTxn.type}`,
              category: categoryFor(parsedTxn, merchantMap),
              date: new Date()
            };
            const updated = [newTxn, ...prev];
            if (newTxn.type === 'debit') {
              const lbl: { [id: string]: 'impulse' | 'worth_it' } = {};
              labeledTxnIds.forEach(id => { lbl[id] = worthItTxnIds.includes(id) ? 'worth_it' : 'impulse'; });
              maybeLiveNudge(updated, lbl).catch(() => undefined);
            }
            const debitTxns = updated.filter(t => t.type === 'debit');
            const monthlyCredit = updated.filter(t => t.type === 'credit' && t.date.getMonth() === new Date().getMonth()).reduce((a, b) => a + b.amount, 0);
            const worthIt = worthItTxnIds;
            const emergencies = emergencyTxnIds;
            const liberalTxns = debitTxns.filter(t => !worthIt.includes(t.id!) && !emergencies.includes(t.id!));
            const discipline = calculateDisciplineScore(debitTxns, emergencies);
            const impulse = calculateImpulseIndex(liberalTxns, monthlyCredit, emergencies);
            const volatility = calculateVolatilityScore(debitTxns, emergencies);
            const wellness = calculateWellnessScore(discipline, impulse, volatility);
            setScores(prevScores => ({ ...prevScores, discipline, impulse, volatility, wellness }));
            saveState({
                transactions: updated,
                scores: { discipline, impulse, volatility, wellness, savingsRate: scores.savingsRate }
            });
            syncToCloud([newTxn]);
            return updated;
          }
          return prev;
        });
      }
    });
    return () => subscription.remove();
  });   // every render, because it saves the whole state and must never save an old copy

  useEffect(() => {
    // Initial check handled by onAuthStateChanged
  }, []);

  const sweepIntoGoal = (amount: number) => {
    const tripGoal = goals.find(g => g.name.toLowerCase().includes('trip') || g.name.toLowerCase().includes('iceland'));
    if (!tripGoal) { showStatus("Make a goal with 'Trip' in its name to move money into it."); return; }
    const updated = goals.map(g => g.id === tripGoal.id ? { ...g, current: g.current + amount } : g);
    setGoals(updated);
    saveState({ goals: updated });
    triggerHaptic(50);
    showStatus(`Moved ₹${amount.toLocaleString('en-IN')} into ${tripGoal.name}.`);
  };

  const toggleHabit = (id: string) => {
    const updated = { ...activeStreaks };
    if (updated[id]) { delete updated[id]; } else { updated[id] = Date.now(); }
    setActiveStreaks(updated);
    saveState({ activeStreaks: updated });
  };

  const customStatus = useMemo(() => customStreaks.map(s => ({ s, st: evaluateStreak(s, transactions, { emergencyIds: emergencyTxnIds }) })), [customStreaks, transactions, emergencyTxnIds]);
  const checkinStatus = useMemo(() => evaluateCheckins(checkins), [checkins]);
  const pendingNow = pendingToday(transactions, labeledTxnIds);
  const doCheckIn = () => {
    if (pendingToday(transactions, labeledTxnIds) > 0) { return; }
    const updated = addCheckin(checkins);
    setCheckins(updated); saveState({ checkins: updated }); triggerHaptic(50);
  };
  const addCustomStreak = (s: CustomStreak) => {
    if (customStreaks.length >= MAX_CUSTOM) { showStatus(`You can run ${MAX_CUSTOM} streaks at once. Remove one to add another.`); return; }
    const updated = [...customStreaks, s];
    setCustomStreaks(updated); saveState({ customStreaks: updated }); setShowCustomStreak(false); triggerHaptic(50);
  };
  const removeCustomStreak = (id: string) => { const updated = customStreaks.filter(c => c.id !== id); setCustomStreaks(updated); saveState({ customStreaks: updated }); };

  const turnOffLock = () => { setIsLocked(false); setIsBiometricEnabled(false); saveState({ isBiometricEnabled: false }); };

  // The wait is one steady light on the app's own background: no words to appear and vanish, so nothing moves when the app is ready.
  const waiting = (_title?: string, _sub?: string) => (
    <View style={[styles.screen, styles.centered, { backgroundColor: theme.bg }]} accessibilityLabel="Loading Q" accessibilityRole="progressbar">
      <Orb size={150} theme={theme} />
    </View>
  );

  if (!isLoaded || !notifReady || (!session && !authChecked)) { return waiting('Waking up Q', 'Getting your numbers ready'); }

  if (recovering && session) {
    return <NewPasswordScreen onDone={() => setRecovering(false)} onCancel={() => { setRecovering(false); handleLogout(); }} />;
  }

  if (!session) {
    return <><AuthScreen /><StatusStrip theme={theme} /></>;
  }

  if (consentGiven === null || (consentGiven && hasPermission === null)) { return waiting('Waking up Q', 'Getting your numbers ready'); }
  if (!consentGiven) {
    return <ConsentScreen theme={theme} onAgree={handleAgree} />;
  }

  if (!hasPermission) {
    return (
      <View style={[styles.screen, { backgroundColor: theme.bg }]}>
        <StatusBar barStyle={theme.mode === 'light' ? 'dark-content' : 'light-content'} backgroundColor={theme.bg} />
        <StatusStrip theme={theme} />
        <ThemeVeil />
        <View style={styles.bleed}><Beams theme={theme} /></View>
        <View style={styles.onboarding}>
          <Orb size={170} theme={theme} style={styles.onboardingCoin} />
          <Text style={[styles.headline, styles.headlineLight, { color: theme.textPrimary }]}>Understand your</Text>
          <Text style={[styles.headline, { color: theme.textPrimary }]}>money habits</Text>
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 8 }]}>Not just where you spend, but why. Connect your bank messages to begin.</Text>
          {permissionDenied ? (
            <View accessibilityRole="alert" style={{ marginTop: 20 }}>
              <Text style={[styles.body, { color: theme.textPrimary }]}>Q needs permission to read bank messages to work. If Android no longer shows the question, open Settings, choose Permissions, and allow SMS.</Text>
              <Button kind="text" label="Open app settings" onPress={() => Linking.openSettings().catch(() => {})} theme={theme} style={{ alignSelf: 'flex-start' }} />
            </View>
          ) : null}
        </View>
        <Button label="Connect SMS" onPress={requestPermission} theme={theme} style={{ marginBottom: 28 }} />
      </View>
    );
  }

  if (!mode) { return waiting(); }

  const money = (v: number) => Math.round(v).toLocaleString('en-IN');
  const habitDays = [...(checkinStatus.streak > 0 ? [checkinStatus.streak] : []), ...Object.keys(activeStreaks).map(id => streakData[id] || 0), ...customStatus.map(c => c.st.days)];
  const bestStreak = Math.max(0, ...habitDays);
  const saved = goals.reduce((sum, g) => sum + (Number(g.current) || 0), 0);
  // Each metric keeps its own glow everywhere. `value` is the one number on the tile.
  const tiles: Record<string, Omit<TileData, 'id'>> = {
    wellness: { label: 'Wellness', glow: 'sage', value: `${scores.wellness}`, unit: 'of 100' },
    subs: { label: 'Subscriptions', glow: 'orchid', value: money(recurringCharges.totalSubsCost), rupee: true, unit: '/mo' },
    forecast: { label: 'Month forecast', glow: 'cobalt', value: money(monthlyForecast.projectedSpend), rupee: true },
    goals: goals.length > 0 ? { label: 'Savings', glow: 'ember', value: money(saved), rupee: true } : { label: 'Savings', glow: 'ember', value: 'Set a goal', words: true },
    streaks: habitDays.length > 0 ? { label: 'Best streak', glow: 'amber', value: `${bestStreak}`, unit: bestStreak === 1 ? 'day' : 'days' } : { label: 'Streaks', glow: 'amber', value: 'Pick a habit', words: true },
    vault: pendingPurchases.length > 0 ? { label: '24-hour rule', glow: 'plum', value: `${pendingPurchases.length}`, unit: 'waiting' } : { label: '24-hour rule', glow: 'plum', value: 'Wait a day', words: true },
    repetitive: { label: 'Repeat payments', glow: 'slate', value: money(recurringCharges.totalRepetitiveCost), rupee: true },
    persona: { label: 'Persona', glow: 'dusk', value: behavioralProfile.persona.name, words: true },
  };
  // One sheet at a time: close the details first, then open the next one.
  const leaveTileFor = (open: () => void) => () => { setOpenTile(null); setTimeout(open, 300); };
  const details: Record<string, () => React.ReactNode> = {
    wellness: () => <WellnessCard scores={scores} theme={theme} />,
    subs: () => <SubscriptionsDetail items={recurringCharges.knownSubscriptions} total={recurringCharges.totalSubsCost} theme={theme} />,
    forecast: () => <ForecastDetail forecast={monthForecast} risk={monthlyForecast.overspendRisk} level={monthlyForecast.riskLevel} color={monthlyForecast.riskColor} theme={theme} />,
    goals: () => <GoalsDetail goals={goals} onNew={leaveTileFor(() => setShowAddGoalModal(true))} onDeposit={id => leaveTileFor(() => setDepositGoalId(id))()} theme={theme} />,
    streaks: () => <StreaksDetail active={activeStreaks} days={streakData} onManage={leaveTileFor(() => setShowStreakModal(true))} onCreate={leaveTileFor(() => setShowCustomStreak(true))} onFriend={leaveTileFor(() => { if (featureOn('friend_challenge')) setShowFriend(true); })}
      checkin={{ streak: checkinStatus.streak, best: checkinStatus.best, line: checkinLine(checkinStatus, pendingNow), checkedToday: checkinStatus.checkedToday, canCheckIn: pendingNow === 0, next: checkinStatus.next, onCheckIn: doCheckIn }}
      custom={customStatus.map(({ s, st }) => ({ id: s.id, name: s.name, rule: describeRule(s), days: st.days, goalDays: s.goalDays, passes: st.passes, onRemove: () => removeCustomStreak(s.id) }))} theme={theme} />,
    vault: () => <WaitDetail items={pendingPurchases} onAdd={leaveTileFor(() => setShowPauseModal(true))} onResolve={resolvePurchase} theme={theme} />,
    repetitive: () => <RepeatsDetail items={recurringCharges.repetitivePayments} total={recurringCharges.totalRepetitiveCost} theme={theme} />,
    persona: () => <PersonaCard persona={behavioralProfile.persona} theme={theme} />,
  };
  const wideCards: Record<string, () => React.ReactNode> = {
    chart: () => <WeekCard weeks={monthlyWeeklyData} maxValue={globalMaxSpend} theme={theme} />,
    heatmap: () => <MonthMapCard days={behavioralProfile.heatmap} theme={theme} />,
    feed: () => <InsightCards items={behaviorFeed} onSweep={sweepIntoGoal} onSort={() => setShowSort(true)} theme={theme} />,
  };
  const shownCards = HOME_CARDS.filter(c => pinnedFeatures.includes(c.id)
    && !(c.id === 'repetitive' && recurringCharges.repetitivePayments.length === 0)
    && !(c.id === 'feed' && behaviorFeed.length === 0));
  const shownTiles: TileData[] = shownCards.filter(c => c.tile).map(c => ({ id: c.id, ...tiles[c.id] }));

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <StatusBar barStyle={theme.mode === 'light' ? 'dark-content' : 'light-content'} backgroundColor={theme.bg} />
        <StatusStrip theme={theme} />
        <ThemeVeil />
      {activeTab === 'dashboard' ? <View style={styles.bleed} pointerEvents="none"><Beams theme={theme} /></View> : null}

      {isLocked && (
        <View style={[StyleSheet.absoluteFill, styles.lock, { backgroundColor: theme.bg }]}>
          <QCore size={120} theme={theme}><Icon name="fingerprint" size={46} color={theme.textPrimary} /></QCore>
          <Text style={[styles.lead, { color: theme.textPrimary, marginTop: 28 }]}>Q is locked</Text>
          <Text style={[styles.body, { color: theme.textSecondary, textAlign: 'center', marginTop: 6, marginBottom: 32 }]}>Use your fingerprint, face or PIN to open it.</Text>
          <Button label="Unlock" onPress={handleBiometricUnlock} theme={theme} style={{ alignSelf: 'stretch' }} />
          <Button kind="text" label="Turn off lock (debug only)" onPress={turnOffLock} theme={theme} color={theme.textSecondary} style={{ marginTop: 12 }} />
        </View>
      )}

      {activeTab === 'dashboard' ? (
        <ScrollView
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={theme.textSecondary} />}
          style={{ marginHorizontal: -GUTTER }}
          contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE, paddingHorizontal: GUTTER }}
          onScroll={onTabBarScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          <Reveal index={0}>
            <HomeHeader greeting={greetingFor(new Date().getHours())} monthSpend={monthlySpendTotal} kept={keptNow} todaySpend={transactions.length > 0 ? todaySpend : undefined} onWrap={() => setShowMonthlyWrap(true)} onToggleMode={toggleMode} theme={theme} />
          </Reveal>

          {!notifAccessEnabled && <Reveal index={1}><SmartTrackingBanner onPress={requestNotificationAccess} theme={theme} /></Reveal>}

          {transactions.length === 0 ? (
            <Text style={[styles.body, { color: theme.textSecondary, paddingHorizontal: 4 }]}>
              {isRefreshing ? 'Reading your bank messages' : 'Nothing here yet. Q fills this in as bank messages arrive.'}
            </Text>
          ) : (
            <>
              {shownTiles.length > 0 ? <Reveal index={1}><HomeTiles tiles={shownTiles} onOpen={setOpenTile} theme={theme} /></Reveal> : null}
              <Reveal index={2}><QNoticed transactions={transactions} theme={theme} onExplore={() => setShowWowModal(true)} /></Reveal>
              {shownCards.filter(c => !c.tile).map((c, i) => <Reveal key={c.id} index={i + 3}>{wideCards[c.id]()}</Reveal>)}
            </>
          )}

          <Button kind="text" label="Choose what shows here" onPress={() => setShowCardPicker(true)} theme={theme} color={theme.textSecondary} style={{ marginTop: 6 }} />
        </ScrollView>
      ) : activeTab === 'transactions' ? (
        <TransactionsScreen
          transactions={transactions}
          mode={mode}
          userLabels={userLabels}
          labeledTxnIds={labeledTxnIds}
          worthItTxnIds={worthItTxnIds}
          emergencyTxnIds={emergencyTxnIds}
          avgAmount={avgAmount}
          model={model}
          theme={theme}
          handleLabelTransaction={handleLabelTransaction}
          onSetCategory={handleSetCategory}
          unsorted={unsorted.length}
          onSort={() => setShowSort(true)}
          handleToggleEmergency={handleToggleEmergency}
        />
      ) : activeTab === 'budgets' ? (
        <BudgetsScreen transactions={transactions} theme={theme} />
      ) : activeTab === 'coach' ? (
        <AICoachScreen transactions={transactions} scores={scores} theme={theme} />
      ) : (
        <SettingsScreen
          mode={mode}
          setMode={(m) => { if (m === 'liberal' && !requirePro()) return; setMode(m); saveState({ mode: m }); }}
          resetAppData={resetAppData}
          accountEmail={(session as any)?.email ?? null}
          onLogout={handleLogout}
          onDeleteAccount={handleDeleteAccount}
          userLabels={userLabels}
          pinnedFeatures={pinnedFeatures}
          togglePin={togglePin}
          currentThemeId={currentThemeId}
          setTheme={(id) => { setCurrentThemeId(id); saveState({ currentThemeId: id }); }}
          appearance={appearance}
          setAppearance={(a) => { setAppearance(a); saveState({ appearance: a }); }}
          isBiometricEnabled={isBiometricEnabled}
          setIsBiometricEnabled={(v) => { setIsBiometricEnabled(v); saveState({ isBiometricEnabled: v }); }}
          theme={theme}
        />
      )}

      {/* Sheets */}
      <Sheet visible={openTile !== null} onClose={() => setOpenTile(null)} title={HOME_CARDS.find(c => c.id === openTile)?.name || ''} theme={theme}>
        <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>{openTile ? details[openTile]?.() : null}</ScrollView>
      </Sheet>
      <CardPicker visible={showCardPicker} onClose={() => setShowCardPicker(false)} pinned={pinnedFeatures} onToggle={togglePin} theme={theme} />

      <Sheet visible={showBriefing} onClose={() => setShowBriefing(false)} title="Today" theme={theme}>
        {isFetchingBriefing ? <View style={{ minHeight: 140, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={theme.textSecondary} /></View> : (
          <>
            <Text style={[styles.body, { color: theme.textPrimary }]}>{morningBriefing}</Text>
            {morningQuote ? (
              <View style={[styles.quote, { borderTopColor: theme.border }]}>
                <Text style={[styles.body, { color: theme.textSecondary }]}>{morningQuote.split(' - ')[0]}</Text>
                {morningQuote.split(' - ')[1] ? <Text style={[styles.small, { color: theme.textSecondary, marginTop: 6 }]}>{morningQuote.split(' - ')[1]}</Text> : null}
              </View>
            ) : null}
            <Button label="Start the day" onPress={() => setShowBriefing(false)} theme={theme} style={styles.sheetButton} />
          </>
        )}
      </Sheet>

      <Sheet visible={showAddGoalModal} onClose={() => setShowAddGoalModal(false)} title="New goal" theme={theme}>
        <Field theme={theme} placeholder="What for?" value={newGoalName} onChangeText={setNewGoalName} />
        <Field theme={theme} placeholder="Target amount" keyboardType="numeric" value={newGoalTarget} onChangeText={setNewGoalTarget} />
        <Field theme={theme} placeholder="Saved so far" keyboardType="numeric" value={newGoalCurrent} onChangeText={setNewGoalCurrent} />
        <Button label="Save goal" onPress={handleAddGoal} theme={theme} style={styles.sheetButton} />
      </Sheet>

      <Sheet visible={depositGoalId !== null} onClose={() => { setDepositGoalId(null); setDepositAmount(''); }} title="Add money" sub={goals.find(g => g.id === depositGoalId)?.name} theme={theme}>
        <Field theme={theme} placeholder="Amount" keyboardType="numeric" value={depositAmount} onChangeText={setDepositAmount} />
        <Button label="Add" onPress={handleDepositFunds} theme={theme} style={styles.sheetButton} />
      </Sheet>

      <Sheet visible={showPauseModal} onClose={() => setShowPauseModal(false)} title="Wait a day" sub="If you still want it in 24 hours, go for it." theme={theme}>
        <Field theme={theme} placeholder="What do you want to buy?" value={pauseName} onChangeText={setPauseName} />
        <Field theme={theme} placeholder="Price" keyboardType="numeric" value={pauseAmount} onChangeText={setPauseAmount} />
        <Button label="Start waiting" onPress={addPendingPurchase} theme={theme} style={styles.sheetButton} />
      </Sheet>

      <Sheet visible={showStreakModal} onClose={() => setShowStreakModal(false)} title="Streaks" sub="Pick the habits you want to break." theme={theme}>
        <ScrollView style={{ flexGrow: 0 }}>
          {HABITS.map(h => {
            const on = !!activeStreaks[h.id];
            return (
              <View key={h.id} style={[styles.habit, { borderBottomColor: theme.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.body, { color: theme.textPrimary }]}>{h.name}</Text>
                  <Text style={[styles.small, { color: theme.textSecondary }]}>{h.rule}</Text>
                </View>
                <Toggle label={h.name} value={on} onChange={() => toggleHabit(h.id)} theme={theme} />
              </View>
            );
          })}
        </ScrollView>
      </Sheet>

      <FriendChallengeSheet visible={showFriend} onClose={() => setShowFriend(false)} me={session?.uid ?? null} transactions={transactions} emergencyIds={emergencyTxnIds} theme={theme} />
      <CustomStreakSheet visible={showCustomStreak} onClose={() => setShowCustomStreak(false)} onSave={addCustomStreak} theme={theme} />

      <WowModal visible={showWowModal} onClose={() => setShowWowModal(false)} transactions={transactions} scores={scores} recurringCharges={recurringCharges} monthlyForecast={monthlyForecast} theme={theme} />
      <MonthlyWrapModal visible={showMonthlyWrap} onClose={() => setShowMonthlyWrap(false)} scores={scores} wrapData={monthlyWrapData} theme={theme} />

      <SortPayees visible={showSort} onClose={() => setShowSort(false)} payees={unsorted} onPick={setPayeeCategory} theme={theme} />

      <Panel mode="screen" visible={showPaywall} onClose={() => setShowPaywall(false)}>
        <PaywallScreen onClose={() => setShowPaywall(false)} onSubscribe={() => showStatus('Subscriptions open at launch. Your trial is still running.')} loading={false} theme={theme} />
      </Panel>
      <FloatingTabBar active={activeTab as TabId} onChange={(t) => { if (t === 'coach' && (!featureOn('ai_coach') || !requirePro())) return; setActiveTab(t); }} theme={theme} />
    </View>
  );
}

function greetingFor(hour: number): string {
  if (hour < 12) { return 'Good morning'; }
  if (hour < 17) { return 'Good afternoon'; }
  return hour < 22 ? 'Good evening' : 'Working late?';
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: GUTTER, paddingTop: 50 },
  centered: { justifyContent: 'center', alignItems: 'center' },
  lock: { zIndex: 10000, justifyContent: 'center', alignItems: 'center', padding: 36 },
  bleed: { position: 'absolute', top: 0, left: 0, right: 0 },
  onboarding: { flex: 1, justifyContent: 'flex-end', paddingBottom: 30 },
  onboardingCoin: { alignSelf: 'center', marginBottom: 96 },
  headline: { fontSize: 38, lineHeight: 50, fontFamily: Typography.fontFamilyMedium },
  headlineLight: { fontFamily: Typography.light },
  sheetScroll: { flexGrow: 0 },
  lead: { fontSize: TypeScale.lead },
  body: { fontSize: TypeScale.body, lineHeight: 24 },
  small: { fontSize: TypeScale.micro, lineHeight: 19 },
  quote: { borderTopWidth: 1, marginTop: 20, paddingTop: 16 },
  sheetButton: { marginTop: 22 },
  habit: { flexDirection: 'row', alignItems: 'center', minHeight: 62, borderBottomWidth: 1, paddingVertical: 10 },
});
