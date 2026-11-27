import { Feather } from '@expo/vector-icons';
import { useUser } from '@clerk/expo';
import { useColors } from '@/hooks/useColors';
import { AppButton, Card, Screen, ScreenTitle, SectionHeading, SyncBanner, money, uiStyles } from '@/components/PosUi';
import { usePosData } from '@/src/PosDataContext';
import { useRouter } from 'expo-router';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const tucksmartIcon = require('@/assets/images/icon.png');

function StatCard({ label, value, icon, tone }: { label: string; value: string; icon: React.ComponentProps<typeof Feather>['name']; tone?: 'gold' | 'coral' }) {
  const colors = useColors();
  const backgroundColor = tone === 'gold' ? colors.accent : tone === 'coral' ? colors.muted : colors.secondary;
  const iconColor = tone === 'gold' ? colors.accentForeground : tone === 'coral' ? colors.destructive : colors.primary;
  return (
    <Card style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor }]}>
        <Feather name={icon} size={16} color={iconColor} />
      </View>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
    </Card>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const { user } = useUser();
  const { state } = usePosData();
  const insets = useSafeAreaInsets();
  const today = new Date().toISOString().slice(0, 10);
  const todaySales = state.sales.filter((sale) => new Date(sale.date).toISOString().slice(0, 10) === today);
  const cashToday = todaySales.filter((sale) => sale.method === 'Cash').reduce((sum, sale) => sum + sale.paidAmount, 0);
  const dailySales = todaySales.reduce((sum, sale) => sum + sale.paidAmount, 0)
    + state.credits.flatMap((item) => item.payments).filter((payment) => new Date(payment.date).toISOString().slice(0, 10) === today).reduce((sum, payment) => sum + payment.amount, 0);
  const dailyProfit = todaySales.reduce((sum, sale) => sum + sale.profit * (sale.paidAmount / Math.max(sale.amount, 0.01)), 0);
  const cashBalance = state.cashTx.reduce((sum, item) => sum + (item.type === 'in' ? item.amount : -item.amount), 0) + cashToday;
  const creditTotal = state.credits.reduce((sum, item) => sum + Math.max(0, item.original - item.paid), 0);
  const changeTotal = state.changeOwed.reduce((sum, item) => sum + Math.max(0, item.original - item.paid), 0);
  const displayName = state.profile.fullName || user?.firstName || 'Shop owner';

  return (
    <Screen contentStyle={{ paddingTop: Math.max(insets.top, 10) + 8 }}>
      <View style={styles.topLine}>
        <View style={styles.brand}>
          <Image source={tucksmartIcon} style={styles.logo} />
          <View>
            <Text style={[styles.brandName, { color: colors.foreground }]}>TuckSmart</Text>
            <Text style={[styles.greeting, { color: colors.mutedForeground }]}>Good day, {displayName.split(' ')[0]}</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          onPress={() => router.push('/profile')}
          style={[styles.avatar, { backgroundColor: colors.secondary }]}
        >
          <Text style={[styles.avatarText, { color: colors.primary }]}>{displayName.slice(0, 1).toUpperCase()}</Text>
        </Pressable>
      </View>

      <SyncBanner />

      <Card style={styles.shopCard}>
        <View style={styles.shopTop}>
          <View style={[styles.shopIcon, { backgroundColor: colors.secondary }]}>
            <Feather name="home" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.shopLabel, { color: colors.mutedForeground }]}>SHOP OVERVIEW</Text>
            <Text style={[styles.shopName, { color: colors.foreground }]} numberOfLines={1}>
              {state.profile.shopName || 'Set up your shop'}
            </Text>
          </View>
          <Feather name="arrow-up-right" size={17} color={colors.mutedForeground} />
        </View>
        <AppButton
          label="Start a new sale"
          icon="shopping-bag"
          onPress={() => router.push('/sale')}
          testID="home-new-sale"
        />
      </Card>

      <View style={styles.cashRow}>
        <Card style={styles.cashCard}>
          <Text style={[styles.metricEyebrow, { color: colors.mutedForeground }]}>CASH IN DRAWER</Text>
          <Text style={[styles.cashAmount, { color: colors.foreground }]}>{money(cashBalance)}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/activity?section=money')}
            style={styles.inlineLink}
          >
            <Text style={[styles.inlineLinkText, { color: colors.primary }]}>Manage money</Text>
            <Feather name="arrow-right" size={13} color={colors.primary} />
          </Pressable>
        </Card>
        <View style={[styles.cashAccent, { backgroundColor: colors.primary }]}>
          <Feather name="trending-up" size={20} color={colors.primaryForeground} />
          <Text style={[styles.cashAccentCaption, { color: colors.primaryForeground }]}>Today</Text>
        </View>
      </View>

      <View style={styles.statGrid}>
        <StatCard label="Today's sales" value={money(dailySales)} icon="dollar-sign" />
        <StatCard label="Today's profit" value={money(dailyProfit)} icon="trending-up" />
        <Pressable style={styles.statWrapper} onPress={() => router.push('/activity?section=credit')}>
          <StatCard label="To collect" value={money(creditTotal)} icon="book-open" tone="gold" />
        </Pressable>
        <Pressable style={styles.statWrapper} onPress={() => router.push('/activity?section=change')}>
          <StatCard label="Change owed" value={money(changeTotal)} icon="corner-up-left" tone="coral" />
        </Pressable>
      </View>

      <SectionHeading title="Quick actions" />
      <View style={styles.actionGrid}>
        {[
          { title: 'Products', icon: 'package' as const, path: '/stock', count: `${state.products.length} items` },
          { title: 'Money in / out', icon: 'briefcase' as const, path: '/activity?section=money', count: 'Cash drawer' },
          { title: 'Customer credit', icon: 'book-open' as const, path: '/activity?section=credit', count: 'Balances' },
          { title: 'Sales history', icon: 'file-text' as const, path: '/sales', count: `${state.sales.length} sales` },
        ].map((action) => (
          <Pressable
            key={action.title}
            accessibilityRole="button"
            onPress={() => router.push(action.path as never)}
            style={({ pressed }) => [
              styles.actionCard,
              { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
            ]}
          >
            <Feather name={action.icon} size={19} color={colors.primary} />
            <Text style={[styles.actionTitle, { color: colors.foreground }]}>{action.title}</Text>
            <Text style={[styles.actionMeta, { color: colors.mutedForeground }]}>{action.count}</Text>
          </Pressable>
        ))}
      </View>

      <SectionHeading
        title="Recent sales"
        trailing={
          <Pressable onPress={() => router.push('/sales')} accessibilityRole="button">
            <Text style={[styles.inlineLinkText, { color: colors.primary }]}>View all</Text>
          </Pressable>
        }
      />
      {state.sales.slice(0, 3).length ? (
        <Card style={styles.recentCard}>
          {state.sales.slice(0, 3).map((sale, index) => (
            <View
              key={String(sale.id)}
              style={[
                styles.saleRow,
                index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
              ]}
            >
              <View style={[styles.saleIcon, { backgroundColor: colors.secondary }]}>
                <Feather name="file-text" size={15} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.saleName, { color: colors.foreground }]} numberOfLines={1}>
                  {sale.items.map((item) => `${item.quantity}× ${item.name}`).join(', ')}
                </Text>
                <Text style={[styles.saleMeta, { color: colors.mutedForeground }]}>{sale.method} · {new Date(sale.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
              </View>
              <Text style={[styles.saleAmount, { color: colors.primary }]}>{money(sale.amount)}</Text>
            </View>
          ))}
        </Card>
      ) : (
        <Card>
          <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
            Your shop is ready. Add products to start recording sales.
          </Text>
          <AppButton label="Add products" icon="plus" secondary onPress={() => router.push('/stock')} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  logo: { width: 46, height: 46, borderRadius: 15 },
  brandName: { fontFamily: 'DMSans_700Bold', fontSize: 19, letterSpacing: -0.4 },
  greeting: { fontFamily: 'DMSans_400Regular', fontSize: 12, marginTop: 1 },
  avatar: { width: 40, height: 40, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: 'DMSans_700Bold', fontSize: 16 },
  shopCard: { padding: 16, gap: 15 },
  shopTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  shopIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  shopLabel: { fontFamily: 'DMSans_700Bold', fontSize: 9, letterSpacing: 1.1 },
  shopName: { fontFamily: 'DMSans_700Bold', fontSize: 16, marginTop: 2 },
  cashRow: { flexDirection: 'row', gap: 10 },
  cashCard: { flex: 1, gap: 7, justifyContent: 'center' },
  metricEyebrow: { fontFamily: 'DMSans_700Bold', fontSize: 9, letterSpacing: 0.8 },
  cashAmount: { fontFamily: 'DMSans_700Bold', fontSize: 24, letterSpacing: -0.6 },
  inlineLink: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 },
  inlineLinkText: { fontFamily: 'DMSans_700Bold', fontSize: 12 },
  cashAccent: { width: 78, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 6 },
  cashAccentCaption: { fontFamily: 'DMSans_600SemiBold', fontSize: 11 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statWrapper: { width: '48%', flexGrow: 1 },
  statCard: { flex: 1, minHeight: 112, padding: 12, gap: 5 },
  statIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 1 },
  statLabel: { fontFamily: 'DMSans_500Medium', fontSize: 11 },
  statValue: { fontFamily: 'DMSans_700Bold', fontSize: 17 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionCard: { width: '48%', flexGrow: 1, borderWidth: 1, borderRadius: 16, padding: 13, gap: 9, minHeight: 102 },
  actionTitle: { fontFamily: 'DMSans_700Bold', fontSize: 13 },
  actionMeta: { fontFamily: 'DMSans_400Regular', fontSize: 11 },
  recentCard: { paddingVertical: 2, gap: 0 },
  saleRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  saleIcon: { width: 35, height: 35, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  saleName: { fontFamily: 'DMSans_600SemiBold', fontSize: 12 },
  saleMeta: { fontFamily: 'DMSans_400Regular', fontSize: 10, marginTop: 3 },
  saleAmount: { fontFamily: 'DMSans_700Bold', fontSize: 13 },
  emptyHint: { fontFamily: 'DMSans_400Regular', fontSize: 13, lineHeight: 20, textAlign: 'center' },
});
