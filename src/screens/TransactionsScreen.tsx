import { Motion } from '../theme/motion';
import React, { useState, useMemo } from 'react';
import { onTabBarScroll } from '../components/FloatingTabBar';
import RhythmDial from '../components/spend/RhythmDial';
import CategoryMix from '../components/spend/CategoryMix';
import IconBadge from '../components/ui/IconBadge';
import { categoryLook } from '../theme/categoryColors';
import { CATEGORIES } from '../lib/categorizer';
import { groupByDay } from '../lib/groupByDay';
import { lastMonthDebits } from '../lib/rhythm';
import { TypeScale } from '../theme/tokens';
import { View, StyleSheet, Pressable, ScrollView, SectionList } from 'react-native';
import { ParsedTransaction } from '../lib/smsParser';
import { UserBehaviorModel, UserLabel } from '../lib/personalization';
import Card from '../components/ui/Card';
import Field from '../components/ui/Field';
import Segmented from '../components/ui/Segmented';
import Sheet from '../components/ui/Sheet';
import Text from '../components/ui/Text';
import { Theme } from '../theme/themes';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

interface Props {
  transactions: ParsedTransaction[];
  mode: 'strict' | 'liberal' | null;
  userLabels: UserLabel[];
  labeledTxnIds: string[];
  worthItTxnIds: string[];
  emergencyTxnIds: string[];
  avgAmount: number;
  model: UserBehaviorModel;
  theme: Theme;
  handleLabelTransaction: (txn: ParsedTransaction, isImpulsive: boolean) => void;
  onSetCategory: (txnId: string, category: string) => void;
  handleToggleEmergency: (txnId: string) => void;
  unsorted?: number;
  onSort?: () => void;
}

export default function TransactionsScreen({
    transactions, mode, userLabels, labeledTxnIds, worthItTxnIds, emergencyTxnIds, avgAmount, model, theme, handleLabelTransaction, onSetCategory, handleToggleEmergency, unsorted = 0, onSort
}: Props) {
  const [view, setView] = useState<'list' | 'rhythm'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [editingTxn, setEditingTxn] = useState<ParsedTransaction | null>(null);
  const [activeMenuTxn, setActiveMenuTxn] = useState<ParsedTransaction | null>(null);

  const categories = ['All', ...CATEGORIES];

  const filteredTxns = transactions.filter(t => {
    const matchesSearch = (t.merchant || t.bank).toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeFilter === 'All' || (t.category || 'Other') === activeFilter;
    return matchesSearch && matchesCategory;
  });

  const sections = useMemo(() => (view === 'list' ? groupByDay(filteredTxns) : []), [filteredTxns, view]);
  const enough = useMemo(() => lastMonthDebits(transactions).length >= 5, [transactions]);
  const fmtTime = (v: any) => { const d = new Date(v); const h = d.getHours(); return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

  const option = (icon: string, label: string, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.option, { borderBottomColor: theme.border, opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={20} color={theme.textSecondary} />
      <Text style={[styles.body, { color: theme.textPrimary }]}>{label}</Text>
    </Pressable>
  );
  const closeMenuThen = (act: (t: ParsedTransaction) => void) => () => { const t = activeMenuTxn; setActiveMenuTxn(null); if (t) { act(t); } };

  return (
    <View style={styles.fill}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id!}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        onScroll={onTabBarScroll}
        scrollEventThrottle={16}
        ListHeaderComponent={
          <View>
            <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>Spend</Text>
            <Segmented options={[{ id: 'list', label: 'Purchases' }, { id: 'rhythm', label: 'Rhythm' }]} value={view} onChange={setView} theme={theme} style={styles.views} />
            {view === 'rhythm' ? (enough ? <RhythmDial transactions={transactions} theme={theme} /> : (
              <Card title="Your money has a rhythm." theme={theme}><Text style={[styles.small, { color: theme.textSecondary }]}>Q shows it here after five purchases in 30 days.</Text></Card>
            )) : (
              <>
                <CategoryMix transactions={transactions} theme={theme} onSelect={setActiveFilter} />
                <Field theme={theme} placeholder="Search merchants" value={searchQuery} onChangeText={setSearchQuery} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} contentContainerStyle={styles.chipRow} keyboardShouldPersistTaps="handled">
                  {categories.map(cat => {
                    const on = activeFilter === cat;
                    const look = cat === 'All' ? null : categoryLook(cat, theme);
                    return (
                      <Pressable key={cat} accessibilityRole="radio" accessibilityLabel={`Show ${cat}`} accessibilityState={{ selected: on }} onPress={() => setActiveFilter(cat)} hitSlop={4}
                        style={[styles.chip, { borderColor: on ? (look ? look.edge : theme.borderStrong) : theme.border }, on && { backgroundColor: look ? look.edge : theme.glassHighlight }]}>
                        {look && !on ? <View style={[styles.chipDot, { backgroundColor: look.tint }]} /> : null}
                        <Text style={[styles.small, { color: on ? theme.textPrimary : theme.textSecondary }]}>{cat}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {unsorted > 0 && onSort ? (
                  <Pressable accessibilityRole="button" accessibilityLabel="Sort your payees" onPress={onSort} style={({ pressed }) => [styles.sort, { backgroundColor: theme.glassStrong, opacity: pressed ? 0.7 : 1 }]}>
                    <Text style={[styles.body, styles.fill, { color: theme.textPrimary }]}>Sort {unsorted} {unsorted === 1 ? 'payee' : 'payees'} into categories</Text>
                    <Icon name="chevron-right" size={22} color={theme.textPrimary} />
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        }
        ListEmptyComponent={view === 'list' ? <Text style={[styles.body, styles.empty, { color: theme.textSecondary }]}>No transactions match.</Text> : null}
        renderSectionHeader={({ section }) => (
          <View style={styles.day}>
            <Text style={[styles.grow, styles.small, { color: theme.textSecondary }]}>{section.title}</Text>
            {section.total > 0 ? <Text style={[styles.small, { color: theme.textSecondary }]}>₹{section.total.toLocaleString('en-IN')}</Text> : null}
          </View>
        )}
        renderItem={({ item, index, section }) => {
          const name = item.merchant || item.bank || '?';
          const category = item.category || (item.type === 'credit' ? 'Income' : 'Other');
          const tags = [
            labeledTxnIds.includes(item.id!) ? (worthItTxnIds.includes(item.id!) ? 'Worth it' : 'Impulse') : null,
            (emergencyTxnIds || []).includes(item.id!) ? 'Emergency' : null,
          ].filter(Boolean).join(' · ');
          const look = categoryLook(category, theme);
          return (
            <Pressable accessibilityRole="button" accessibilityLabel={`Options for ${name}`} onPress={() => setActiveMenuTxn(item)}
              style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.glassStrong : theme.glass }, index === 0 ? styles.first : { borderTopWidth: 1, borderTopColor: theme.border }, index === section.data.length - 1 && styles.last]}>
              <IconBadge icon={look.icon} color={look.edge} theme={theme} />
              <View style={styles.fill}>
                <Text style={[styles.body, { color: theme.textPrimary }]} numberOfLines={1}>{name}</Text>
                <Text style={[styles.small, { color: theme.textSecondary }]} numberOfLines={1}>{category} · {fmtTime(item.date)}{tags ? ` · ${tags}` : ''}</Text>
              </View>
              <Text style={[styles.body, { color: item.type === 'credit' ? theme.success : theme.textPrimary }]}>{item.type === 'credit' ? '+' : ''}₹{Math.round(item.amount).toLocaleString('en-IN')}</Text>
            </Pressable>
          );
        }}
      />

      <Sheet visible={editingTxn !== null} onClose={() => setEditingTxn(null)} title="Category" sub={editingTxn?.merchant || editingTxn?.bank} theme={theme}>
        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          {CATEGORIES.map(cat => {
            const look = categoryLook(cat, theme);
            const on = editingTxn?.category === cat;
            return (
              <Pressable key={cat} accessibilityRole="radio" accessibilityLabel={cat} accessibilityState={{ selected: on }} onPress={() => { if (editingTxn) { onSetCategory(editingTxn.id!, cat); } setEditingTxn(null); }}
                style={({ pressed }) => [styles.option, { borderBottomColor: theme.border, opacity: pressed ? 0.6 : 1 }]}>
                <IconBadge icon={look.icon} color={look.edge} theme={theme} size={32} />
                <Text style={[styles.body, styles.fill, { color: theme.textPrimary }]}>{cat}</Text>
                {on ? <Icon name="check" size={20} color={theme.textPrimary} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>

      <Sheet visible={activeMenuTxn !== null} onClose={() => setActiveMenuTxn(null)} title={activeMenuTxn?.merchant || activeMenuTxn?.bank || ''} sub={`₹${Math.round(activeMenuTxn?.amount || 0).toLocaleString('en-IN')}`} theme={theme}>
        {option('tag-outline', 'Change category', closeMenuThen(t => { setTimeout(() => setEditingTxn(t), Motion.duration); }))}
        {activeMenuTxn?.type === 'debit' ? option('alert-circle-outline', emergencyTxnIds.includes(activeMenuTxn.id!) ? 'Not an emergency' : 'Mark as emergency', closeMenuThen(t => handleToggleEmergency(t.id!))) : null}
        {mode === 'liberal' && activeMenuTxn?.type === 'debit' ? (
          <>
            {option('check', 'Worth it', closeMenuThen(t => handleLabelTransaction(t, false)))}
            {option('flash-outline', 'Impulse', closeMenuThen(t => handleLabelTransaction(t, true)))}
          </>
        ) : null}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sort: { flexDirection: 'row', alignItems: 'center', minHeight: 56, borderRadius: 24, paddingHorizontal: 18, marginTop: 14 },
  scroll: { paddingTop: 12, paddingBottom: 150 },
  title: { fontSize: TypeScale.title, lineHeight: 42, marginBottom: 18 },
  views: { marginBottom: 12 },
  body: { fontSize: TypeScale.body },
  small: { fontSize: TypeScale.micro, lineHeight: 19 },
  list: { flexGrow: 0 },
  chips: { flexGrow: 0, marginHorizontal: -17, marginTop: 2 },
  chipRow: { paddingHorizontal: 17, gap: 8 },
  chip: { height: 40, borderRadius: 20, borderWidth: 1, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  empty: { marginTop: 24 },
  grow: { flex: 1 },
  day: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 22, paddingBottom: 8, paddingHorizontal: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, paddingHorizontal: 18 },
  first: { borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  last: { borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, borderBottomWidth: 1 },
});
