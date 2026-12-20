import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ParsedTransaction } from '../lib/smsParser';
import Button from './ui/Button';
import Sheet from './ui/Sheet';
import Text from './ui/Text';
import { Theme } from '../theme/themes';
import { TypeScale } from '../theme/tokens';

interface Props {
  visible: boolean;
  onClose: () => void;
  transactions: ParsedTransaction[];
  scores: { discipline: number; impulse: number; volatility: number; wellness: number; savingsRate: number };
  recurringCharges: { knownSubscriptions: any[] };
  monthlyForecast: { projectedSpend: number } | undefined;
  theme: Theme;
}

export default function WowModal({ visible, onClose, transactions, scores, recurringCharges, monthlyForecast, theme }: Props) {
  const strong = { color: theme.textPrimary };
  const wowInsights = useMemo(() => {
    if (!Array.isArray(transactions) || transactions.length === 0) return [];
    const debitTxns = transactions.filter(t => t.type === 'debit');
    if (debitTxns.length === 0) return [];
    const totalSpend = debitTxns.reduce((a, b) => a + b.amount, 0);
    const avgAmt = totalSpend / debitTxns.length;

    const insights: { text: React.ReactNode; score: number }[] = [];

    // 1. Late Night Impulse (After 9 PM)
    const lateNightTxns = debitTxns.filter(t => t.date.getHours() >= 21 || t.date.getHours() <= 4);
    const dayTxns = debitTxns.filter(t => t.date.getHours() > 4 && t.date.getHours() < 21);
    const avgLate = lateNightTxns.length > 0 ? lateNightTxns.reduce((a, b) => a + b.amount, 0) / lateNightTxns.length : 0;
    const avgDay = dayTxns.length > 0 ? dayTxns.reduce((a, b) => a + b.amount, 0) / dayTxns.length : 0;
    if (avgDay > 0 && avgLate > avgDay) {
      const pct = Math.round(((avgLate - avgDay) / avgDay) * 100);
      insights.push({
        score: pct,
        text: (<Text>You spend <Text style={strong}>{pct}% more</Text> per transaction after 9 PM.</Text>)
      });
    }

    // 2. Weekend Warrior
    const weekendTxns = debitTxns.filter(t => t.date.getDay() === 0 || t.date.getDay() === 6);
    const weekendSpend = weekendTxns.reduce((a, b) => a + b.amount, 0);
    const weekendPct = totalSpend > 0 ? Math.round((weekendSpend / totalSpend) * 100) : 0;
    if (weekendPct > 35) {
      insights.push({
        score: weekendPct,
        text: (<Text><Text style={strong}>{weekendPct}%</Text> of your money is spent on Sat & Sun.</Text>)
      });
    }

    // 3. Foodie Trap
    const catTotals: { [key: string]: number } = {};
    debitTxns.forEach(t => { catTotals[t.category || 'Other'] = (catTotals[t.category || 'Other'] || 0) + t.amount; });
    const topCat = Object.keys(catTotals).sort((a, b) => catTotals[b] - catTotals[a])[0];
    const topCatPct = totalSpend > 0 ? Math.round((catTotals[topCat] / totalSpend) * 100) : 0;
    if (topCat === 'Dining & Delivery' && topCatPct > 30) {
      insights.push({
        score: topCatPct,
        text: (<Text><Text style={strong}>{topCatPct}%</Text> of your money went to food deliveries and dining.</Text>)
      });
    }

    // 4. Subscription Hoarder
    if (recurringCharges.knownSubscriptions.length >= 3) {
      insights.push({
        score: recurringCharges.knownSubscriptions.length * 10,
        text: (<Text>You have <Text style={strong}>{recurringCharges.knownSubscriptions.length} active subscriptions</Text>.</Text>)
      });
    }

    // 5. High Volatility (Erratic spending)
    if (scores.volatility > 0 && scores.volatility < 40) {
      insights.push({
        score: 100 - scores.volatility,
        text: (<Text>Your spending swings a lot from one day to the next.</Text>)
      });
    }

    // 6. The Anomaly
    const maxTxn = [...debitTxns].sort((a, b) => b.amount - a.amount)[0];
    if (maxTxn && maxTxn.amount > avgAmt * 3) {
      const anomalyPct = Math.round((maxTxn.amount / avgAmt) * 100);
      insights.push({
        score: anomalyPct,
        text: (<Text>Your largest purchase at {maxTxn.merchant || 'Unknown'} was <Text style={strong}>{anomalyPct}% larger</Text> than your normal transaction.</Text>)
      });
    }

    // 7. Overspend Forecast
    const overspendAmount = (monthlyForecast?.projectedSpend || 0) - (transactions.filter(t => t.type === 'credit' && t.date.getMonth() === new Date().getMonth()).reduce((a, b) => a + b.amount, 0));
    if (overspendAmount > 1000) {
      insights.push({
        score: Math.round(overspendAmount / 100),
        text: (<Text>At this pace, you will overspend your income by <Text style={strong}>₹{Math.round(overspendAmount).toLocaleString('en-IN')}</Text> this month.</Text>)
      });
    }

    return insights.sort((a, b) => b.score - a.score).slice(0, 3);
  }, [transactions, recurringCharges, scores, monthlyForecast, theme]);

  return (
    <Sheet visible={visible && wowInsights.length > 0} onClose={onClose} title="What your spending shows" theme={theme}>
      {wowInsights.map((insight, i) => (
        <View key={i} style={[styles.row, { borderTopColor: theme.border }]}>
          <Text style={[styles.text, { color: theme.textSecondary }]}>{insight.text}</Text>
        </View>
      ))}
      <Button label="Got it" onPress={onClose} theme={theme} style={styles.button} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { borderTopWidth: 1, paddingVertical: 16 },
  text: { fontSize: TypeScale.body, lineHeight: 25 },
  button: { marginTop: 12 },
});
