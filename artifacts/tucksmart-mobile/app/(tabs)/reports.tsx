import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Card, EmptyState, Screen, ScreenTitle, SyncBanner, money } from '@/components/PosUi';
import { usePosData } from '@/src/PosDataContext';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function ReportsScreen() {
  const colors = useColors();
  const { state } = usePosData();
  const summarize = (days: number) => {
    const rows = state.sales.filter((sale) => {
      const age = Date.now() - new Date(sale.date).getTime();
      return age >= 0 && age < days * 86_400_000;
    });
    return {
      count: rows.length,
      sales: rows.reduce((sum, sale) => sum + sale.paidAmount, 0),
      profit: rows.reduce((sum, sale) => sum + sale.profit * (sale.paidAmount / Math.max(sale.amount, 0.01)), 0),
    };
  };
  const periods = [
    { label: 'Today', value: summarize(1), icon: 'sun' as const },
    { label: 'This week', value: summarize(7), icon: 'calendar' as const },
    { label: 'This month', value: summarize(30), icon: 'bar-chart-2' as const },
  ];
  const paymentTotals = ['Cash', 'Mobile Money', 'Credit'].map((method) => ({
    method,
    amount: state.sales.filter((sale) => sale.method === method).reduce((sum, sale) => sum + sale.paidAmount, 0),
  }));
  const outstandingCredit = state.credits.reduce((sum, item) => sum + Math.max(0, item.original - item.paid), 0);
  const outstandingChange = state.changeOwed.reduce((sum, item) => sum + Math.max(0, item.original - item.paid), 0);

  return (
    <Screen>
      <ScreenTitle eyebrow="A clearer view of the numbers" title="Reports" detail="Sales, profit, payments and open balances." />
      <SyncBanner />
      <Card style={styles.panel}>
        <View style={styles.panelHeading}>
          <View>
            <Text style={[styles.panelTitle, { color: colors.foreground }]}>Sales & profit</Text>
            <Text style={[styles.meta, { color: colors.mutedForeground }]}>From recorded sales</Text>
          </View>
          <Feather name="trending-up" size={19} color={colors.primary} />
        </View>
        {periods.map((period) => (
          <View key={period.label} style={[styles.period, { borderTopColor: colors.border }]}>
            <View style={[styles.icon, { backgroundColor: colors.secondary }]}>
              <Feather name={period.icon} size={16} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.periodTitle, { color: colors.foreground }]}>{period.label}</Text>
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>{period.value.count} {period.value.count === 1 ? 'sale' : 'sales'}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.amount, { color: colors.primary }]}>{money(period.value.sales)}</Text>
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>profit {money(period.value.profit)}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Card style={styles.panel}>
        <View style={styles.panelHeading}>
          <Text style={[styles.panelTitle, { color: colors.foreground }]}>Payment mix</Text>
          <Feather name="pie-chart" size={18} color={colors.primary} />
        </View>
        {paymentTotals.map((item) => (
          <View key={item.method} style={[styles.mixRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.periodTitle, { color: colors.foreground }]}>{item.method}</Text>
            <Text style={[styles.amount, { color: colors.primary }]}>{money(item.amount)}</Text>
          </View>
        ))}
      </Card>

      <View style={styles.openBalances}>
        <Card style={[styles.balanceCard, { backgroundColor: colors.accent }]}>
          <Feather name="book-open" size={17} color={colors.accentForeground} />
          <Text style={[styles.meta, { color: colors.accentForeground }]}>STILL TO COLLECT</Text>
          <Text style={[styles.balanceAmount, { color: colors.accentForeground }]}>{money(outstandingCredit)}</Text>
        </Card>
        <Card style={styles.balanceCard}>
          <Feather name="corner-up-left" size={17} color={colors.primary} />
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>CHANGE TO REPAY</Text>
          <Text style={[styles.balanceAmount, { color: colors.foreground }]}>{money(outstandingChange)}</Text>
        </Card>
      </View>
      {!state.sales.length ? (
        <Card><EmptyState icon="bar-chart-2" title="Reports will build as you sell" detail="Your sales and profit totals will appear here." /></Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 15, gap: 0 },
  panelHeading: { minHeight: 45, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10 },
  panelTitle: { fontFamily: 'DMSans_700Bold', fontSize: 16 },
  period: { minHeight: 66, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  icon: { width: 35, height: 35, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  periodTitle: { fontFamily: 'DMSans_600SemiBold', fontSize: 12 },
  meta: { fontFamily: 'DMSans_400Regular', fontSize: 10, marginTop: 3 },
  amount: { fontFamily: 'DMSans_700Bold', fontSize: 13 },
  mixRow: { minHeight: 44, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  openBalances: { flexDirection: 'row', gap: 9 },
  balanceCard: { flex: 1, padding: 13, gap: 7 },
  balanceAmount: { fontFamily: 'DMSans_700Bold', fontSize: 18 },
});
