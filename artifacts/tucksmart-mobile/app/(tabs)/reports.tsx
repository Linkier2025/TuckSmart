import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Card, EmptyState, Screen, ScreenTitle, SyncBanner, money } from '@/components/PosUi';
import { usePosData } from '@/src/PosDataContext';
import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

const periods = ['Today', 'Week', 'Month', 'Year'] as const;
type Period = typeof periods[number];
type Bucket = { label: string; start: number; end: number };

function makeBuckets(period: Period): Bucket[] {
  const now = new Date();
  if (period === 'Today') {
    const start = new Date(now); start.setHours(0, 0, 0, 0);
    return Array.from({ length: 8 }, (_, index) => ({ label: `${index * 3}` , start: start.getTime() + index * 3 * 3600000, end: start.getTime() + (index + 1) * 3 * 3600000 }));
  }
  if (period === 'Week') {
    const start = new Date(now); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => { const from = new Date(start); from.setDate(from.getDate() + index); return { label: from.toLocaleDateString(undefined, { weekday: 'short' }), start: from.getTime(), end: from.getTime() + 86400000 }; });
  }
  if (period === 'Month') {
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    return Array.from({ length: 5 }, (_, index) => { const from = new Date(first); from.setDate(1 + index * 7); const to = new Date(first); to.setDate(1 + (index + 1) * 7); return { label: `W${index + 1}`, start: from.getTime(), end: to.getTime() }; });
  }
  return Array.from({ length: 12 }, (_, index) => { const from = new Date(now.getFullYear(), index, 1); const to = new Date(now.getFullYear(), index + 1, 1); return { label: from.toLocaleDateString(undefined, { month: 'short' }), start: from.getTime(), end: to.getTime() }; });
}

export default function ReportsScreen() {
  const colors = useColors();
  const { state } = usePosData();
  const [period, setPeriod] = useState<Period>('Week');
  const [selected, setSelected] = useState<number | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [animate, setAnimate] = useState(false);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion); const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion); return () => sub.remove(); }, []);
  useEffect(() => { setAnimate(false); const frame = requestAnimationFrame(() => setAnimate(!reduceMotion)); return () => cancelAnimationFrame(frame); }, [period, reduceMotion]);
  const buckets = useMemo(() => makeBuckets(period), [period]);
  const totals = buckets.map((bucket) => state.sales.filter((sale) => { const time = new Date(sale.date).getTime(); return time >= bucket.start && time < bucket.end; }).reduce((sum, sale) => sum + sale.amount, 0));
  const total = totals.reduce((sum, value) => sum + value, 0);
  const salesInPeriod = state.sales.filter((sale) => { const time = new Date(sale.date).getTime(); return time >= buckets[0].start && time < buckets[buckets.length - 1].end; });
  const inventoryValue = state.products.reduce((sum, product) => sum + product.cost * product.stock, 0);
  const creditSales = salesInPeriod.filter((sale) => sale.method === 'Credit').reduce((sum, sale) => sum + sale.amount, 0);
  const outstandingCredit = state.credits.reduce((sum, item) => sum + Math.max(0, item.original - item.paid), 0);
  const outstandingChange = state.changeOwed.reduce((sum, item) => sum + Math.max(0, item.original - item.paid), 0);
  const receivedPayments = salesInPeriod.reduce((sum, sale) => sum + sale.paidAmount, 0) + state.credits.flatMap((item) => item.payments).filter((payment) => { const time = new Date(payment.date).getTime(); return time >= buckets[0].start && time < buckets[buckets.length - 1].end; }).reduce((sum, payment) => sum + payment.amount, 0);
  const maxValue = Math.max(1, ...totals);
  const chartW = 300; const chartH = 120; const points = totals.map((value, index) => `${18 + index * (264 / Math.max(1, totals.length - 1))},${chartH - 14 - (value / maxValue) * (chartH - 28)}`);
  const linePath = points.map((point, index) => `${index ? 'L' : 'M'} ${point}`).join(' ');
  const paymentData = ['Cash', 'Mobile Money', 'Credit'].map((method) => ({ method, value: salesInPeriod.filter((sale) => sale.method === method).reduce((sum, sale) => sum + sale.amount, 0) })).filter((item) => item.value > 0);
  const paymentTotal = paymentData.reduce((sum, item) => sum + item.value, 0);
  const metricItems = [
    { label: 'Total Sales', value: String(salesInPeriod.length), icon: 'shopping-cart' as const, tone: 'green' },
    { label: 'Total Losses', value: '—', icon: 'arrow-down' as const, tone: 'red' },
    { label: 'Inventory Value', value: money(inventoryValue), icon: 'package' as const, tone: 'purple' },
    { label: 'Credit Sales', value: money(creditSales), icon: 'book-open' as const, tone: 'blue' },
    { label: 'Outstanding Credit', value: money(outstandingCredit), icon: 'users' as const, tone: 'orange' },
    { label: 'Payments Received', value: money(receivedPayments), icon: 'check-circle' as const, tone: 'green' },
    { label: 'Change Owed', value: money(outstandingChange), icon: 'corner-up-left' as const, tone: 'purple' },
  ];
  const toneColor = (tone: string) => tone === 'red' ? colors.destructive : tone === 'purple' ? '#8050a8' : tone === 'blue' ? '#2776b9' : tone === 'orange' ? '#c77928' : colors.primary;

  return <Screen>
    <ScreenTitle title="Reports" detail="Track your business performance" trailing={<View style={[styles.calendar, { backgroundColor: colors.secondary }]}><Feather name="calendar" size={19} color={colors.primary} /></View>} />
    <SyncBanner />
    <View style={[styles.periods, { backgroundColor: colors.card, borderColor: colors.border }]}>{periods.map((item) => <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: period === item }} onPress={() => { setPeriod(item); setSelected(null); }} style={[styles.period, period === item && { backgroundColor: colors.primary }]}><Text style={[styles.periodText, { color: period === item ? colors.primaryForeground : colors.foreground }]}>{item}</Text></Pressable>)}</View>
    <Card style={styles.revenueCard}>
      <View style={styles.revenueInfo}><View style={[styles.revenueIcon, { backgroundColor: colors.secondary }]}><Feather name="trending-up" size={21} color={colors.primary} /></View><Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>Total Revenue</Text><Text style={[styles.revenue, { color: colors.foreground }]}>{money(total)}</Text><Text style={[styles.helper, { color: colors.mutedForeground }]}>{salesInPeriod.length} recorded {salesInPeriod.length === 1 ? 'sale' : 'sales'}</Text></View>
      <View style={styles.spark}>{salesInPeriod.length ? <Svg width="100%" height="100%" viewBox={`0 0 ${chartW} ${chartH}`}><Path d={linePath || ''} stroke={colors.primary} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />{totals.map((value, index) => <Circle key={index} cx={18 + index * (264 / Math.max(1, totals.length - 1))} cy={chartH - 14 - (value / maxValue) * (chartH - 28)} r={selected === index ? 5 : 3} fill={colors.primary} onPress={() => setSelected(index)} />)}</Svg> : <Text style={[styles.sparkEmpty, { color: colors.mutedForeground }]}>No revenue data yet</Text>}</View>
    </Card>
    {selected !== null && buckets[selected] ? <Text style={[styles.tip, { color: colors.primary }]}>{buckets[selected].label} · {money(totals[selected])}</Text> : null}
    <View style={styles.metrics}>{metricItems.map((item) => <Card key={item.label} style={styles.metricCard}><View style={[styles.metricIcon, { backgroundColor: `${toneColor(item.tone)}18` }]}><Feather name={item.icon} size={17} color={toneColor(item.tone)} /></View><Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>{item.label}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={[styles.metricValue, { color: colors.foreground }]}>{item.value}</Text></Card>)}</View>
    <Card style={styles.panel}>
      <View style={styles.heading}><View><Text style={[styles.panelTitle, { color: colors.foreground }]}>Sales Performance</Text><Text style={[styles.helper, { color: colors.mutedForeground }]}>{period} · revenue by period</Text></View><Feather name="bar-chart-2" size={19} color={colors.primary} /></View>
      {salesInPeriod.length ? <View style={styles.chart}>
        <View style={styles.yAxis}>{[maxValue, maxValue / 2, 0].map((value, index) => <Text key={index} style={[styles.axisText, { color: colors.mutedForeground }]}>{money(value)}</Text>)}</View>
        <View style={styles.bars}>{totals.map((value, index) => <Pressable key={index} accessibilityRole="button" accessibilityLabel={`${buckets[index].label}: ${money(value)}`} onPress={() => setSelected(index)} style={styles.barColumn}>
          <Text numberOfLines={1} style={[styles.barValue, { color: colors.mutedForeground }]}>{value > 0 ? money(value) : ''}</Text>
          <View style={styles.barTrack}><Animated.View style={[styles.bar, { backgroundColor: selected === index ? '#087345' : colors.primary, height: animate ? `${Math.max(4, (value / maxValue) * 100)}%` : '0%' }]} /></View>
          <Text style={[styles.axisText, { color: colors.mutedForeground }]}>{buckets[index].label}</Text>
        </Pressable>)}</View></View> : <EmptyState icon="bar-chart-2" title="No sales in this period" detail="Your chart will fill in as sales are recorded." />}
    </Card>
    <Card style={styles.panel}>
      <View style={styles.heading}><View><Text style={[styles.panelTitle, { color: colors.foreground }]}>Sales Distribution</Text><Text style={[styles.helper, { color: colors.mutedForeground }]}>By payment method</Text></View><Feather name="pie-chart" size={19} color={colors.primary} /></View>
      {paymentData.length ? <View style={styles.distribution}><View style={styles.donut}><Svg width={118} height={118} viewBox="0 0 120 120"><Circle cx={60} cy={60} r={49} fill="none" stroke="#edf3ef" strokeWidth={15} />{paymentData.map((item, index) => { const circumference = 2 * Math.PI * 49; const segment = paymentTotal ? item.value / paymentTotal * circumference : 0; const offset = paymentData.slice(0, index).reduce((sum, row) => sum + row.value / paymentTotal * circumference, 0); return <Circle key={item.method} cx={60} cy={60} r={49} fill="none" stroke={[colors.primary, '#5ab88b', '#a8ddc2'][index]} strokeWidth={15} strokeDasharray={`${segment} ${circumference - segment}`} strokeDashoffset={-offset} rotation={-90} origin="60, 60" />; })}</Svg><View style={[styles.donutHole, { backgroundColor: colors.card }]}><Text style={[styles.donutTotal, { color: colors.foreground }]}>{money(paymentTotal)}</Text><Text style={[styles.helper, { color: colors.mutedForeground }]}>revenue</Text></View></View><View style={styles.legend}>{paymentData.map((item, index) => <View key={item.method} style={styles.legendRow}><View style={[styles.dot, { backgroundColor: [colors.primary, '#5ab88b', '#a8ddc2'][index] }]} /><Text style={[styles.legendLabel, { color: colors.foreground }]}>{item.method}</Text><Text style={[styles.legendValue, { color: colors.foreground }]}>{money(item.value)}</Text></View>)}</View></View> : <EmptyState icon="pie-chart" title="No payment data yet" detail="Payment distribution appears after recorded sales." />}
    </Card>
    <Text style={[styles.note, { color: colors.mutedForeground }]}>Losses and prior period comparisons are not shown because this app does not store loss records or enough historical comparison data.</Text>
  </Screen>;
}

const styles = StyleSheet.create({
  calendar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, periods: { borderWidth: 1, padding: 4, borderRadius: 24, flexDirection: 'row' }, period: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 42, borderRadius: 20 }, periodText: { fontFamily: 'DMSans_600SemiBold', fontSize: 12 },
  revenueCard: { flexDirection: 'row', alignItems: 'center', minHeight: 136, overflow: 'hidden', padding: 14 }, revenueInfo: { width: '54%', gap: 3 }, revenueIcon: { width: 43, height: 43, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 2 }, metricLabel: { fontFamily: 'DMSans_500Medium', fontSize: 11 }, revenue: { fontFamily: 'DMSans_700Bold', fontSize: 27 }, helper: { fontFamily: 'DMSans_400Regular', fontSize: 10, marginTop: 3 }, spark: { flex: 1, height: 92, alignItems: 'center', justifyContent: 'center' }, sparkEmpty: { fontFamily: 'DMSans_500Medium', fontSize: 10, textAlign: 'center' }, tip: { fontFamily: 'DMSans_600SemiBold', fontSize: 11, alignSelf: 'flex-end', marginTop: -10 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }, metricCard: { width: '47%', minHeight: 103, padding: 13, gap: 7, borderRadius: 18 }, metricIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }, metricValue: { fontFamily: 'DMSans_700Bold', fontSize: 16 },
  panel: { padding: 14, gap: 13 }, heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, panelTitle: { fontFamily: 'DMSans_700Bold', fontSize: 15 }, chart: { height: 185, flexDirection: 'row', gap: 7 }, yAxis: { height: 160, justifyContent: 'space-between', paddingVertical: 12 }, axisText: { fontFamily: 'DMSans_400Regular', fontSize: 9 }, bars: { flex: 1, flexDirection: 'row', alignItems: 'stretch', justifyContent: 'space-around', gap: 3 }, barColumn: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 5 }, barValue: { fontFamily: 'DMSans_500Medium', fontSize: 8, height: 11 }, barTrack: { height: 125, width: '72%', justifyContent: 'flex-end', borderBottomWidth: 1, borderColor: '#e5ece8' }, bar: { width: '100%', borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  distribution: { flexDirection: 'row', alignItems: 'center', gap: 15, paddingVertical: 8 }, donut: { width: 118, height: 118, alignItems: 'center', justifyContent: 'center' }, donutHole: { position: 'absolute', alignItems: 'center', justifyContent: 'center' }, donutTotal: { fontFamily: 'DMSans_700Bold', fontSize: 14 }, legend: { flex: 1, gap: 12 }, legendRow: { flexDirection: 'row', alignItems: 'center', gap: 7 }, dot: { width: 9, height: 9, borderRadius: 5 }, legendLabel: { flex: 1, fontFamily: 'DMSans_500Medium', fontSize: 11 }, legendValue: { fontFamily: 'DMSans_700Bold', fontSize: 10 }, note: { fontFamily: 'DMSans_400Regular', fontSize: 10, lineHeight: 15, textAlign: 'center', paddingHorizontal: 8 },
});
