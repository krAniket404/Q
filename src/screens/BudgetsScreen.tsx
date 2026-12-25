import React, { useState, useEffect, useMemo } from 'react';
import { onTabBarScroll } from '../components/FloatingTabBar';
import { View, TextInput, StyleSheet, ScrollView, NativeModules, Pressable, FlatList } from 'react-native';
import { ParsedTransaction } from '../lib/smsParser';
import { predictBreachDate } from '../lib/behavioralEngine';
import { Typography } from '../theme/typography';
import { Theme } from '../theme/themes';
import PaceHero from '../components/budget/PaceHero';
import CategoryTowers from '../components/budget/CategoryTowers';
import Reveal from '../components/Reveal';
import Card from '../components/ui/Card';
import ShareBar from '../components/ui/ShareBar';
import IconBadge from '../components/ui/IconBadge';
import { categoryLook } from '../theme/categoryColors';
import Sheet from '../components/ui/Sheet';
import Text from '../components/ui/Text';
import { TypeScale } from '../theme/tokens';

const { SmsModule } = NativeModules;

const DEFAULT_BUDGETS: { [key: string]: number } = {
  'Dining & Delivery': 4000, Groceries: 3000, Shopping: 5000, Travel: 1500,
  Entertainment: 1000, Bills: 2000, Health: 1000, 'Personal Care': 1500, Other: 2000
};

const STORAGE_KEY = 'budgets:v1';

interface Props {
  transactions: ParsedTransaction[];
  theme: Theme;
}

export default function BudgetsScreen({ transactions, theme }: Props) {
  const [budgets, setBudgets] = useState<{ [key: string]: number }>(DEFAULT_BUDGETS);
  const [loaded, setLoaded] = useState(false);
  const [viewingCategory, setViewingCategory] = useState<string | null>(null);

  const now = new Date();

  useEffect(() => {
    (async () => {
      try {
        const raw = await SmsModule.loadData(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          // Merge defaults with saved so new categories (like Personal Care) are added
          setBudgets({ ...DEFAULT_BUDGETS, ...saved });
        }
      } catch (e) {
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const timeout = setTimeout(() => {
      SmsModule.saveData(STORAGE_KEY, JSON.stringify(budgets)).catch(() => {});
    }, 1000);
    return () => clearTimeout(timeout);
  }, [budgets, loaded]);

  // Worked out while drawing, not after it, so the first frame already has the right bars.
  const spent = useMemo(() => {
    const monthlySpent: { [key: string]: number } = {};
    transactions
      .filter(t => t.type === 'debit' && t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear())
      .forEach(t => { const cat = t.category || 'Other'; monthlySpent[cat] = (monthlySpent[cat] || 0) + t.amount; });
    return monthlySpent;
  }, [transactions]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const unseenCategories = Object.keys(spent).filter(cat => !(cat in budgets));
    if (unseenCategories.length > 0) {
      setBudgets(prev => {
        const next = { ...prev };
        unseenCategories.forEach(cat => { next[cat] = next[cat] ?? 1000; });
        return next;
      });
    }
  }, [spent]);   // eslint-disable-line react-hooks/exhaustive-deps

  const totalBudget = Object.values(budgets).reduce((a, b) => a + b, 0);
  const totalSpent = Object.values(spent).reduce((a, b) => a + b, 0);
  const monthName = now.toLocaleString('default', { month: 'long' });
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(daysInMonth - now.getDate() + 1, 1);   // today still counts: you can spend today

  const updateBudget = (cat: string, value: string) => {
    setBudgets(prev => ({ ...prev, [cat]: parseInt(value) || 0 }));
  };

  const sortedCategories = Object.keys(budgets).sort((a, b) => {
    const pctA = (spent[a] || 0) / (budgets[a] || 1);
    const pctB = (spent[b] || 0) / (budgets[b] || 1);
    return pctB - pctA;
  });

  // Filter transactions for the Modal
  const viewingTransactions = transactions
    .filter(t => t.type === 'debit' && (t.category || 'Other') === viewingCategory && t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear())
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  // Saved budgets arrive in a few milliseconds; until then draw nothing rather than the defaults, which would then change.
  if (!loaded) return <View style={styles.fill} />;

  return (
    <View style={styles.fill}>
      <ScrollView onScroll={onTabBarScroll} scrollEventThrottle={16} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>Budgets</Text>

        <Reveal index={0}>
          <PaceHero
            totalBudget={totalBudget}
            totalSpent={totalSpent}
            daysLeft={daysLeft}
            daysInMonth={daysInMonth}
            elapsed={(now.getDate() - 1 + now.getHours() / 24) / daysInMonth}
            monthName={monthName}
            theme={theme}
          />
        </Reveal>

        <Reveal index={1}>
          <Card title="Where it went" sub="The faint bar is your limit. A red bar is over it." glow="ember" at="50% 58%" size="62% 64%" theme={theme}>
            <CategoryTowers categories={sortedCategories} spent={spent} budgets={budgets} theme={theme} onSelect={setViewingCategory} />
          </Card>
        </Reveal>

        <Reveal index={2}>
          <Card title="Monthly limits" sub="Tap an amount to change it." theme={theme}>
            {sortedCategories.map((category, i) => (
              <LimitRow
                key={category}
                category={category}
                spent={spent[category] || 0}
                budget={budgets[category] || 0}
                breachDate={predictBreachDate(category, spent[category] || 0, budgets[category] || 1, transactions)}
                onChange={val => updateBudget(category, val)}
                onOpen={() => setViewingCategory(category)}
                first={i === 0}
                theme={theme}
              />
            ))}
          </Card>
        </Reveal>
      </ScrollView>

      <Sheet visible={viewingCategory !== null} onClose={() => setViewingCategory(null)} title={viewingCategory || ''} sub="This month" theme={theme}>
        <FlatList
          style={styles.list}
          data={viewingTransactions}
          keyExtractor={(_, index) => index.toString()}
          renderItem={({ item }) => (
            <View style={[styles.txn, { borderBottomColor: theme.border }]}>
              <View style={styles.fill}>
                <Text numberOfLines={1} style={[styles.body, { color: theme.textPrimary }]}>{item.merchant || item.bank}</Text>
                <Text style={[styles.small, { color: theme.textSecondary }]}>{new Date(item.date).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
              </View>
              <Text style={[styles.body, { color: theme.textPrimary }]}>₹{Math.round(item.amount).toLocaleString('en-IN')}</Text>
            </View>
          )}
          ListEmptyComponent={<Text style={[styles.body, { color: theme.textSecondary }]}>Nothing in this category yet.</Text>}
        />
      </Sheet>
    </View>
  );
}

function LimitRow({ category, spent, budget, breachDate, onChange, onOpen, first, theme }: {
  category: string; spent: number; budget: number; breachDate: string | null; onChange: (val: string) => void; onOpen: () => void; first: boolean; theme: Theme;
}) {
  const [focused, setFocused] = useState(false);
  const share = spent / (budget || 1);
  const over = spent > 0 && share >= 1;
  const color = over ? theme.danger : share >= 0.9 ? theme.warning : undefined;
  const look = categoryLook(category, theme);
  const note = over ? `₹${Math.round(spent - budget).toLocaleString('en-IN')} over` : breachDate ? `likely over by ${breachDate}` : `${Math.round(Math.min(share, 1) * 100)}%`;
  return (
    <View style={[styles.limit, !first && { borderTopWidth: 1, borderTopColor: theme.border }]}>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${category} transactions`} onPress={onOpen} style={styles.name}>
          <IconBadge icon={look.icon} color={look.edge} theme={theme} size={32} />
          <Text numberOfLines={1} style={[styles.body, styles.grow, { color: theme.textPrimary }]}>{category}</Text>
        </Pressable>
        <Text style={[styles.body, styles.sign, { color: theme.textSecondary }]}>₹</Text>
        <TextInput
          accessibilityLabel={`${category} limit`}
          style={[styles.input, { color: theme.textPrimary, backgroundColor: theme.glassStrong, borderColor: focused ? theme.textPrimary : 'transparent' }]}
          value={budget.toString()}
          onChangeText={onChange}
          keyboardType="number-pad"
          selectTextOnFocus
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </View>
      {spent > 0 ? <ShareBar share={share} color={over ? theme.accent : look.tint} theme={theme} /> : null}
      {spent > 0 ? (
        <View style={[styles.row, styles.foot]}>
          <Text style={[styles.small, styles.grow, { color: theme.textSecondary }]}>₹{Math.round(spent).toLocaleString('en-IN')} spent</Text>
          <Text style={[styles.small, { color: color || (breachDate ? theme.warning : theme.textSecondary) }]}>{note}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { paddingBottom: 150, paddingTop: 12 },
  title: { fontSize: TypeScale.title, lineHeight: 42, marginBottom: 18 },
  body: { fontSize: TypeScale.body },
  small: { fontSize: TypeScale.micro, lineHeight: 19 },
  list: { flexGrow: 0 },
  txn: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: 1 },
  limit: { paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  foot: { justifyContent: 'space-between', marginTop: 8, marginBottom: 8 },
  name: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 12 },
  sign: { marginRight: 6 },
  input: { width: 84, height: 40, borderRadius: 20, paddingVertical: 0, paddingHorizontal: 12, fontSize: TypeScale.label, textAlign: 'center', borderWidth: 1, fontFamily: Typography.fontFamilyRegular },
});
