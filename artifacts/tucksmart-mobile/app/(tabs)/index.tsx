import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Path, Stop } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';
import { Card, Screen, money } from '@/components/PosUi';
import { usePosData } from '@/src/PosDataContext';
import { getCashSummary, outstandingChange, outstandingCredit } from '@/src/financial';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const tucksmartIcon = require('@/assets/images/icon.png');

type Range = '7D' | '30D' | '1Y';
type Bucket = { label: string; fullLabel: string; start: Date; end: Date; total: number };

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateLabel(date: Date, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-ZW', options).format(date);
}

function makeSmoothPath(points: { x: number; y: number }[]) {
  if (points.length < 3) return points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[Math.max(0, index - 1)];
    const current = points[index];
    const next = points[index + 1];
    const afterNext = points[Math.min(points.length - 1, index + 2)];
    const control1 = { x: current.x + (next.x - previous.x) / 6, y: current.y + (next.y - previous.y) / 6 };
    const control2 = { x: next.x - (afterNext.x - current.x) / 6, y: next.y - (afterNext.y - current.y) / 6 };
    path += ` C ${control1.x} ${control1.y}, ${control2.x} ${control2.y}, ${next.x} ${next.y}`;
  }
  return path;
}

function buildBuckets(range: Range, sales: { date: string; amount: number }[]): Bucket[] {
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  if (range === '1Y') {
    return Array.from({ length: 12 }, (_, index) => {
      const start = new Date(today.getFullYear(), today.getMonth() - 11 + index, 1);
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
      const total = sales.reduce((sum, sale) => {
        const time = new Date(sale.date).getTime();
        return time >= start.getTime() && time < end.getTime() ? sum + sale.amount : sum;
      }, 0);
      return { label: dateLabel(start, { month: 'short' }), fullLabel: dateLabel(start, { month: 'long', year: 'numeric' }), start, end, total };
    });
  }

  const length = range === '7D' ? 7 : 30;
  return Array.from({ length }, (_, index) => {
    const start = new Date(todayStart);
    start.setDate(todayStart.getDate() - (length - index - 1));
    const end = new Date(start);
    end.setDate(start.getDate() + 1);
    const key = localDateKey(start);
    const total = sales.reduce((sum, sale) => new Date(sale.date).getTime() >= start.getTime() && new Date(sale.date).getTime() < end.getTime() ? sum + sale.amount : sum, 0);
    return {
      label: range === '7D' ? dateLabel(start, { weekday: 'short' }) : dateLabel(start, { day: 'numeric', month: 'short' }),
      fullLabel: dateLabel(start, { weekday: 'long', day: 'numeric', month: 'long' }),
      start,
      end,
      total: Number.isFinite(total) ? total : 0,
    };
  }).map((bucket, index) => ({
    ...bucket,
    label: range === '30D' && index !== 0 && index !== length - 1 && index % 6 !== 0 ? '' : bucket.label,
  }));
}

function StatCard({
  label,
  value,
  icon,
  detail,
  tone = 'green',
}: {
  label: string;
  value: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  detail?: string;
  tone?: 'green' | 'amber' | 'coral';
}) {
  const colors = useColors();
  const palette = {
    green: { surface: '#e5f6ed', icon: colors.primary },
    amber: { surface: '#fff3d9', icon: '#c8880b' },
    coral: { surface: '#ffebee', icon: '#ce4f5b' },
  }[tone];
  const content = (
    <Card style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: palette.surface }]}>
        <Feather name={icon} size={17} color={palette.icon} />
      </View>
      <View style={styles.statText}>
        <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
        {detail ? <Text numberOfLines={1} style={[styles.statDetail, { color: colors.mutedForeground }]}>{detail}</Text> : null}
      </View>
    </Card>
  );

  return <View style={styles.statCell}>{content}</View>;
}

function CashDrawerButton({ balance, onPress }: { balance: number; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Cash in Drawer, balance ${money(balance)}`}
      onPress={onPress}
      testID="home-cash-drawer"
      style={({ pressed }) => [styles.cashDrawerButton, { backgroundColor: colors.primary, opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] }]}
    >
      <View style={styles.cashDrawerIcon}><Feather name="briefcase" size={21} color="#fff" /></View>
      <View style={styles.cashDrawerCopy}>
        <Text style={styles.cashDrawerLabel}>Cash in Drawer</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.cashDrawerBalance}>{money(balance)}</Text>
      </View>
      <Feather name="chevron-right" size={22} color="#fff" />
    </Pressable>
  );
}

function BalanceButton({
  label,
  balance,
  detail,
  icon,
  tone,
  onPress,
  testID,
}: {
  label: string;
  balance: number;
  detail: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  tone: 'amber' | 'coral';
  onPress: () => void;
  testID: string;
}) {
  const colors = useColors();
  const palette = tone === 'amber'
    ? { background: '#fff8e9', border: '#f0d99f', iconSurface: '#fff0ca', icon: '#a96d00', arrow: '#a96d00' }
    : { background: '#fff4f4', border: '#efc9cc', iconSurface: '#ffe6e8', icon: '#bd4752', arrow: '#bd4752' };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${money(balance)}, ${detail}`}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.balanceButton, { backgroundColor: palette.background, borderColor: palette.border, opacity: pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }]}
    >
      <View style={styles.balanceButtonTop}>
        <View style={[styles.balanceButtonIcon, { backgroundColor: palette.iconSurface }]}><Feather name={icon} size={17} color={palette.icon} /></View>
        <Feather name="chevron-right" size={18} color={palette.arrow} />
      </View>
      <Text style={[styles.balanceButtonLabel, { color: colors.foreground }]}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.balanceButtonValue, { color: palette.icon }]}>{money(balance)}</Text>
      <Text style={[styles.balanceButtonDetail, { color: colors.mutedForeground }]}>{detail}</Text>
    </Pressable>
  );
}

function QuickAction({
  label,
  icon,
  onPress,
  primary = false,
  testID,
}: {
  label: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  onPress: () => void;
  primary?: boolean;
  testID: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.quickAction, { backgroundColor: primary ? '#e1f5ea' : '#f2f7f4' }, pressed && styles.pressed]}
    >
      <Feather name={icon} size={20} color={colors.primary} />
      <Text style={[styles.quickLabel, { color: colors.foreground }]}>{label}</Text>
    </Pressable>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const { state } = usePosData();
  const insets = useSafeAreaInsets();
  const [range, setRange] = useState<Range>('7D');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const today = new Date();
  const todayKey = localDateKey(today);
  const yesterdayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const yesterdayKey = localDateKey(yesterdayDate);
  const todaySales = useMemo(() => state.sales.filter((sale) => localDateKey(new Date(sale.date)) === todayKey), [state.sales, todayKey]);
  const yesterdaySales = useMemo(() => state.sales.filter((sale) => localDateKey(new Date(sale.date)) === yesterdayKey), [state.sales, yesterdayKey]);
  const receivedOn = (key: string) => state.sales.filter((sale) => localDateKey(new Date(sale.date)) === key).reduce((sum, sale) => sum + sale.paidAmount, 0)
    + state.credits.flatMap((credit) => credit.payments).filter((payment) => localDateKey(new Date(payment.date)) === key).reduce((sum, payment) => sum + payment.amount, 0);
  const earnings = receivedOn(todayKey);
  const previousEarnings = receivedOn(yesterdayKey);
  const earningsChange = previousEarnings > 0 ? Math.round(((earnings - previousEarnings) / previousEarnings) * 100) : null;
  const dailyProfit = todaySales.reduce((sum, sale) => sum + sale.profit, 0);
  const creditBalances = state.credits.filter((item) => item.original > item.paid);
  const creditTotal = outstandingCredit(state);
  const changeBalances = state.changeOwed.filter((item) => item.original > item.paid);
  const changeTotal = outstandingChange(state);
  const cashBalance = getCashSummary(state).balance;
  const todayLabel = dateLabel(today, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  const buckets = useMemo(() => buildBuckets(range, state.sales), [range, state.sales]);
  const maxValue = Math.max(1, ...buckets.map((bucket) => bucket.total));
  const chartWidth = 340;
  const chartHeight = 142;
  const left = 10;
  const right = 330;
  const top = 15;
  const bottom = 122;
  const points = buckets.map((bucket, index) => ({
    x: left + (right - left) * (index / Math.max(1, buckets.length - 1)),
    y: bottom - (bucket.total / maxValue) * (bottom - top),
  }));
  const linePath = makeSmoothPath(points);
  const areaPath = points.length ? `${linePath} L ${right} ${bottom} L ${left} ${bottom} Z` : '';
  const selectedBucket = selectedIndex === null ? null : buckets[selectedIndex];

  const openBalances = (section: 'money' | 'credit' | 'change') => router.push({ pathname: '/activity', params: { section } });
  const openRoute = (route: '/sale' | '/stock' | '/reports' | '/profile') => router.push(route);

  return (
    <Screen contentStyle={{ ...styles.screenContent, paddingTop: Math.max(insets.top, 8) + 8 }}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <Image source={tucksmartIcon} style={styles.logo} />
          <View style={styles.brandCopy}>
            <Text style={[styles.brandName, { color: colors.foreground }]}>Tuck<Text style={{ color: colors.primary }}>Smart</Text></Text>
            <Text style={[styles.tagline, { color: colors.mutedForeground }]}>Smart Shop. Greater Profits.</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open settings and profile"
          onPress={() => openRoute('/profile')}
          testID="home-settings"
          style={({ pressed }) => [styles.settingsButton, { backgroundColor: '#e4f6ec' }, pressed && styles.pressed]}
        >
          <Feather name="settings" size={19} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.dateRow}>
        <View style={styles.dateCopy}>
          <Feather name="calendar" size={17} color={colors.primary} />
          <Text style={[styles.dateText, { color: colors.mutedForeground }]}>{todayLabel}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => openRoute('/sale')}
          testID="home-new-sale"
          style={({ pressed }) => [styles.headerSale, { backgroundColor: colors.primary }, pressed && styles.pressed]}
        >
          <Feather name="shopping-cart" size={16} color="#fff" />
          <Text style={styles.headerSaleText}>New Sale</Text>
          <Feather name="arrow-right" size={15} color="#fff" />
        </Pressable>
      </View>

      <View testID="home-earnings">
        <LinearGradient colors={['#f1fcf6', '#dff6e9']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.earningsCard}>
          <View style={styles.earningsCopy}>
            <Text style={[styles.earningsLabel, { color: colors.mutedForeground }]}>Today's Earnings</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.earningsValue, { color: '#102a20' }]}>{money(earnings)}</Text>
            <View style={styles.comparisonRow}>
              <View style={styles.comparisonIcon}><Feather name={earningsChange !== null && earningsChange < 0 ? 'arrow-down-right' : 'arrow-up-right'} size={12} color="#fff" /></View>
              <Text style={[styles.comparisonText, { color: '#267b53' }]}>{earningsChange === null ? 'Previous day data not available' : `${earningsChange >= 0 ? '+' : ''}${earningsChange}% vs yesterday`}</Text>
            </View>
          </View>
          <View style={styles.earningsArt}>
            <Feather name="trending-up" size={50} color="#159b65" />
            <View style={styles.artBars}>
              {[20, 31, 43, 57].map((height, index) => <View key={index} style={[styles.artBar, { height, opacity: 0.55 + index * 0.12 }]} />)}
            </View>
          </View>
        </LinearGradient>
      </View>

      <View style={styles.statRow}>
        <StatCard label="Today's Sales" value={String(todaySales.length)} detail={`${todaySales.length === 1 ? 'sale' : 'sales'} recorded`} icon="shopping-cart" />
        <StatCard label="Today's Profit" value={money(dailyProfit)} detail="From today's sales" icon="bar-chart-2" />
      </View>

      <CashDrawerButton balance={cashBalance} onPress={() => openBalances('money')} />

      <View style={styles.balanceButtonRow}>
        <BalanceButton label="Outstanding Credit" balance={creditTotal} detail={`${creditBalances.length} ${creditBalances.length === 1 ? 'customer' : 'customers'} owing`} icon="credit-card" tone="amber" onPress={() => openBalances('credit')} testID="home-credit" />
        <BalanceButton label="Change Owed" balance={changeTotal} detail={`${changeBalances.length} pending ${changeBalances.length === 1 ? 'sale' : 'sales'}`} icon="repeat" tone="coral" onPress={() => openBalances('change')} testID="home-change-owed" />
      </View>

      <Card style={styles.quickCard}>
        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Quick Actions</Text>
          <Pressable accessibilityRole="button" onPress={() => openBalances('money')} testID="home-manage-money" style={styles.manageMoneyLink}>
            <Text style={[styles.manageMoneyText, { color: colors.primary }]}>Manage Money</Text>
            <Feather name="arrow-right" size={14} color={colors.primary} />
          </Pressable>
        </View>
        <View style={styles.actionsRow}>
          <QuickAction label="New Sale" icon="shopping-cart" primary onPress={() => openRoute('/sale')} testID="quick-new-sale" />
          <QuickAction label="Manage Products" icon="box" onPress={() => openRoute('/stock')} testID="quick-products" />
          <QuickAction label="View Reports" icon="bar-chart-2" onPress={() => openRoute('/reports')} testID="quick-reports" />
          <QuickAction label="Profile" icon="user" onPress={() => openRoute('/profile')} testID="quick-profile" />
        </View>
      </Card>

      <Card style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Sales Overview</Text>
            <Text style={[styles.chartSubtitle, { color: colors.mutedForeground }]}>Sales revenue by period</Text>
          </View>
          <View style={[styles.rangeSelector, { backgroundColor: '#f0f5f2' }]}>
            {(['7D', '30D', '1Y'] as Range[]).map((value) => (
              <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: range === value }} onPress={() => { setRange(value); setSelectedIndex(null); }} testID={`home-chart-${value}`} style={[styles.rangeButton, range === value && { backgroundColor: colors.primary }]}>
                <Text style={[styles.rangeText, { color: range === value ? '#fff' : colors.mutedForeground }]}>{value}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {state.sales.length ? (
          <>
            <View style={styles.tooltipRow}>
              <Text style={[styles.tooltipLabel, { color: colors.mutedForeground }]}>{selectedBucket?.fullLabel ?? 'Tap a point to inspect'}</Text>
              <Text style={[styles.tooltipValue, { color: colors.foreground }]}>{money(selectedBucket?.total ?? buckets[buckets.length - 1]?.total ?? 0)}</Text>
            </View>
            <View style={styles.chartPlot}>
              <View style={[styles.gridLine, { top: 15, borderColor: '#edf2ef' }]} />
              <View style={[styles.gridLine, { top: 68, borderColor: '#edf2ef' }]} />
              <View style={[styles.gridLine, { top: 121, borderColor: '#edf2ef' }]} />
              <Svg width="100%" height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`} preserveAspectRatio="none">
                <Defs>
                  <SvgLinearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#4cc78b" stopOpacity="0.30" />
                    <Stop offset="1" stopColor="#4cc78b" stopOpacity="0.02" />
                  </SvgLinearGradient>
                </Defs>
                <Path d={areaPath} fill="url(#salesFill)" />
                <Path d={linePath} fill="none" stroke={colors.primary} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                {points.map((point, index) => (
                  <React.Fragment key={`${buckets[index].start.toISOString()}-${index}`}>
                    {selectedIndex === index ? <Circle cx={point.x} cy={point.y} r="8" fill="#e0f6eb" /> : null}
                    <Circle
                      cx={point.x}
                      cy={point.y}
                      r={selectedIndex === index ? '4.5' : '3.5'}
                      fill="#fff"
                      stroke={colors.primary}
                      strokeWidth="2.5"
                      onPress={() => setSelectedIndex(index)}
                    />
                  </React.Fragment>
                ))}
              </Svg>
              {selectedIndex !== null && points[selectedIndex] ? (
                <View pointerEvents="none" style={[styles.selectedMarker, { left: `${(points[selectedIndex].x / chartWidth) * 100}%`, top: points[selectedIndex].y - 12, borderColor: colors.primary }]} />
              ) : null}
            </View>
            <View style={styles.xLabels}>
              {buckets.map((bucket, index) => bucket.label ? <Text key={index} numberOfLines={1} style={[styles.xLabel, { color: selectedIndex === index ? colors.primary : colors.mutedForeground, fontWeight: selectedIndex === index ? '700' : '400' }]}>{bucket.label}</Text> : <View key={index} style={styles.xLabel} />)}
            </View>
          </>
        ) : (
          <View style={styles.emptyChart}>
            <View style={[styles.emptyChartIcon, { backgroundColor: '#e5f6ed' }]}>
              <Feather name="bar-chart-2" size={21} color={colors.primary} />
            </View>
            <Text style={[styles.emptyChartTitle, { color: colors.foreground }]}>Your sales trend starts here</Text>
            <Text style={[styles.emptyChartText, { color: colors.mutedForeground }]}>Recorded sales will appear in this chart.</Text>
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContent: { gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 0 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 48, height: 48, borderRadius: 14 },
  brandCopy: { gap: 1 },
  brandName: { fontFamily: 'DMSans_700Bold', fontSize: 21, letterSpacing: -0.6 },
  tagline: { fontFamily: 'DMSans_400Regular', fontSize: 10 },
  settingsButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 38 },
  dateCopy: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  dateText: { fontFamily: 'DMSans_600SemiBold', fontSize: 12 },
  headerSale: { height: 38, borderRadius: 20, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 7, elevation: 2 },
  headerSaleText: { color: '#fff', fontFamily: 'DMSans_700Bold', fontSize: 12 },
  earningsCard: { minHeight: 126, borderRadius: 19, padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', overflow: 'hidden', borderWidth: 1, borderColor: '#d7eee1' },
  earningsCopy: { flex: 1, gap: 3 },
  earningsLabel: { fontFamily: 'DMSans_600SemiBold', fontSize: 13 },
  earningsValue: { fontFamily: 'DMSans_700Bold', fontSize: 34, letterSpacing: -1 },
  comparisonRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  comparisonIcon: { width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#51bc82' },
  comparisonText: { fontFamily: 'DMSans_500Medium', fontSize: 10 },
  earningsArt: { width: 106, height: 78, alignItems: 'center', justifyContent: 'flex-end', marginLeft: 4 },
  artBars: { position: 'absolute', bottom: 0, left: 3, right: 2, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' },
  artBar: { width: 14, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: '#1eaa67' },
  statRow: { flexDirection: 'row', gap: 10 },
  statCell: { flex: 1, minWidth: 0, minHeight: 85 },
  statCard: { flex: 1, minHeight: 85, paddingHorizontal: 11, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 17, borderWidth: 1, borderColor: '#edf1ef', elevation: 1, shadowColor: '#173b2b', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  statIcon: { width: 38, height: 38, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  statText: { flex: 1, minWidth: 0, gap: 1 },
  statLabel: { fontFamily: 'DMSans_500Medium', fontSize: 10.5 },
  statValue: { fontFamily: 'DMSans_700Bold', fontSize: 20, letterSpacing: -0.5 },
  statDetail: { fontFamily: 'DMSans_400Regular', fontSize: 9 },
  cashDrawerButton: { minHeight: 76, borderRadius: 18, paddingHorizontal: 17, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 13, elevation: 2, shadowColor: '#173b2b', shadowOpacity: 0.09, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  cashDrawerIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  cashDrawerCopy: { flex: 1, minWidth: 0, gap: 2 },
  cashDrawerLabel: { color: '#fff', fontFamily: 'DMSans_600SemiBold', fontSize: 14, lineHeight: 19 },
  cashDrawerBalance: { color: '#fff', fontFamily: 'DMSans_700Bold', fontSize: 22, letterSpacing: -0.4 },
  balanceButtonRow: { flexDirection: 'row', alignItems: 'stretch', gap: 10 },
  balanceButton: { flex: 1, minWidth: 0, minHeight: 144, padding: 12, borderRadius: 17, borderWidth: 1, justifyContent: 'space-between', gap: 7 },
  balanceButtonTop: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  balanceButtonIcon: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  balanceButtonLabel: { minHeight: 34, flexShrink: 1, fontFamily: 'DMSans_600SemiBold', fontSize: 12, lineHeight: 17 },
  balanceButtonValue: { fontFamily: 'DMSans_700Bold', fontSize: 20, letterSpacing: -0.35 },
  balanceButtonDetail: { fontFamily: 'DMSans_400Regular', fontSize: 9.5, lineHeight: 13 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  quickCard: { padding: 12, gap: 9, borderRadius: 18 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontFamily: 'DMSans_700Bold', fontSize: 14 },
  manageMoneyLink: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3 },
  manageMoneyText: { fontFamily: 'DMSans_600SemiBold', fontSize: 10 },
  actionsRow: { flexDirection: 'row', gap: 6 },
  quickAction: { flex: 1, minWidth: 0, minHeight: 63, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 3, paddingVertical: 7 },
  quickLabel: { fontFamily: 'DMSans_500Medium', fontSize: 9, textAlign: 'center', lineHeight: 12 },
  chartCard: { padding: 13, gap: 7, borderRadius: 18 },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  chartSubtitle: { fontFamily: 'DMSans_400Regular', fontSize: 9, marginTop: 2 },
  rangeSelector: { flexDirection: 'row', padding: 3, borderRadius: 20, gap: 2 },
  rangeButton: { minWidth: 34, paddingHorizontal: 8, height: 25, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rangeText: { fontFamily: 'DMSans_600SemiBold', fontSize: 9 },
  tooltipRow: { minHeight: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tooltipLabel: { fontFamily: 'DMSans_400Regular', fontSize: 9 },
  tooltipValue: { fontFamily: 'DMSans_700Bold', fontSize: 12 },
  chartPlot: { height: 142, position: 'relative', justifyContent: 'center' },
  gridLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: StyleSheet.hairlineWidth },
  selectedMarker: { position: 'absolute', height: 107, borderLeftWidth: 1, borderStyle: 'dashed', opacity: 0.55 },
  xLabels: { height: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 1 },
  xLabel: { flex: 1, textAlign: 'center', fontFamily: 'DMSans_400Regular', fontSize: 8 },
  emptyChart: { minHeight: 140, alignItems: 'center', justifyContent: 'center', gap: 5 },
  emptyChartIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  emptyChartTitle: { fontFamily: 'DMSans_600SemiBold', fontSize: 12 },
  emptyChartText: { fontFamily: 'DMSans_400Regular', fontSize: 10, textAlign: 'center' },
});
