import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Card, EmptyState, Field, Screen, ScreenTitle, SyncBanner, money } from '@/components/PosUi';
import { usePosData } from '@/src/PosDataContext';
import React, { useMemo, useState } from 'react';
import { Keyboard, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const methods = ['All', 'Cash', 'Credit', 'Mobile Money'];
const ranges = ['All time', 'Today', 'Week', 'Month'];

export function SalesHistoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { state } = usePosData();
  const [query, setQuery] = useState('');
  const [method, setMethod] = useState('All');
  const [range, setRange] = useState('All time');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const hasFilters = range !== 'All time' || method !== 'All';
  const filterCount = Number(range !== 'All time') + Number(method !== 'All');
  const now = Date.now();
  const sales = useMemo(() => state.sales.filter((sale) => {
    const timestamp = new Date(sale.date).getTime();
    const matchesRange = range === 'All time' || (range === 'Today'
      ? new Date(sale.date).toDateString() === new Date().toDateString()
      : timestamp >= now - (range === 'Week' ? 7 : 30) * 86_400_000);
    const matchesQuery = `${sale.id} ${sale.items.map((item) => item.name).join(' ')}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesRange && matchesQuery && (method === 'All' || sale.method === method);
  }), [method, now, query, range, state.sales]);
  const total = sales.reduce((sum, sale) => sum + sale.amount, 0);
  const avg = sales.length ? total / sales.length : 0;
  const grouped = sales.reduce<Record<string, typeof sales>>((groups, sale) => {
    const day = new Date(sale.date).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    (groups[day] ??= []).push(sale);
    return groups;
  }, {});

  return <Screen>
    <ScreenTitle title="Sales" detail="Your sales history and transactions" />
    <SyncBanner />
    <Card style={styles.summary}>
      {[['Total Sales', money(total)], ['Total Orders', String(sales.length)], ['Avg. Order', money(avg)]].map(([label, value]) => <View key={label} style={styles.summaryCell}>
        <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>{label}</Text>
        <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.summaryValue, { color: colors.foreground }]}>{value}</Text>
      </View>)}
    </Card>
    <View style={styles.searchAndFilter}>
      <View style={styles.searchField}>
        <Field value={query} onChangeText={setQuery} placeholder="Search sales or products" autoCapitalize="none" returnKeyType="search" />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={filterCount ? `Filters, ${filterCount} selected` : 'Open sales filters'}
        onPress={() => { Keyboard.dismiss(); setFiltersOpen(true); }}
        style={[styles.filterButton, { backgroundColor: filterCount ? colors.secondary : colors.card, borderColor: filterCount ? colors.primary : colors.border }]}
        testID="sales-filter-button"
      >
        <Feather name="sliders" size={17} color={colors.primary} />
        <Text style={[styles.filterButtonText, { color: colors.foreground }]}>Filter{filterCount ? ` · ${filterCount}` : ''}</Text>
      </Pressable>
    </View>
    <View style={styles.selectedFilters}>
      <Text style={[styles.selectedFiltersText, { color: colors.mutedForeground }]}>
        {range === 'All time' ? 'All dates' : range} · {method === 'All' ? 'All payment methods' : method}
      </Text>
      {hasFilters ? <Pressable accessibilityRole="button" onPress={() => { setRange('All time'); setMethod('All'); }} hitSlop={8}>
        <Text style={[styles.resetText, { color: colors.primary }]}>Reset</Text>
      </Pressable> : null}
    </View>
    <Modal visible={filtersOpen} transparent animationType="slide" onRequestClose={() => setFiltersOpen(false)} statusBarTranslucent>
      <View style={styles.filterModalRoot}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close sales filters" onPress={() => setFiltersOpen(false)} style={StyleSheet.absoluteFill} />
        <View style={[styles.filterSheet, { backgroundColor: colors.card, borderColor: colors.border, paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
          <View style={styles.sheetHeading}>
            <View>
              <Text style={[styles.sheetTitle, { color: colors.foreground }]}>Filter sales</Text>
              <Text style={[styles.sheetSubtitle, { color: colors.mutedForeground }]}>Choose a date and payment method</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close filters" onPress={() => setFiltersOpen(false)} style={styles.closeFilters}>
              <Feather name="x" size={19} color={colors.foreground} />
            </Pressable>
          </View>
          <Text style={[styles.filterGroupTitle, { color: colors.foreground }]}>Date range</Text>
          <View style={styles.filterOptions}>{ranges.map((item) => <Chip key={item} label={item} active={range === item} onPress={() => setRange(item)} />)}</View>
          <Text style={[styles.filterGroupTitle, { color: colors.foreground }]}>Payment method</Text>
          <View style={styles.filterOptions}>{methods.map((item) => <Chip key={item} label={item} active={method === item} onPress={() => setMethod(item)} />)}</View>
          <View style={styles.sheetActions}>
            <Pressable accessibilityRole="button" onPress={() => { setRange('All time'); setMethod('All'); }} style={[styles.resetButton, { borderColor: colors.border }]}>
              <Text style={[styles.resetText, { color: colors.foreground }]}>Reset filters</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setFiltersOpen(false)} style={[styles.applyButton, { backgroundColor: colors.primary }]}>
              <Text style={[styles.applyText, { color: colors.primaryForeground }]}>Show {sales.length} {sales.length === 1 ? 'sale' : 'sales'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
    {sales.length ? Object.entries(grouped).map(([day, rows]) => <View key={day} style={styles.group}>
      <Text style={[styles.day, { color: colors.mutedForeground }]}>{day}</Text>
      {rows.map((sale) => {
        const id = String(sale.id);
        const isOpen = expanded === id;
        const count = sale.items.reduce((sum, item) => sum + item.quantity, 0);
        return <Pressable key={id} accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setExpanded(isOpen ? null : id)} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.99 : 1 }], opacity: pressed ? 0.96 : 1 })}>
          <Card style={styles.saleCard}>
            <View style={[styles.saleIcon, { backgroundColor: colors.secondary }]}><Feather name="shopping-bag" size={17} color={colors.primary} /></View>
            <View style={styles.saleMain}>
              <Text style={[styles.saleId, { color: colors.foreground }]}>Sale #{id.slice(-6).toUpperCase()}</Text>
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>{new Date(sale.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {count} {count === 1 ? 'item' : 'items'}</Text>
            </View>
            <View style={styles.amountSide}>
              <View style={[styles.badge, { backgroundColor: colors.secondary }]}><Text style={[styles.badgeText, { color: colors.secondaryForeground }]}>{sale.method}</Text></View>
              <Text style={[styles.amount, { color: colors.primary }]}>{money(sale.amount)}</Text>
            </View>
            <Feather name={isOpen ? 'chevron-up' : 'chevron-right'} size={18} color={colors.mutedForeground} />
            {isOpen ? <View style={[styles.details, { borderTopColor: colors.border }]}>
              {sale.items.map((item, index) => <View key={`${item.productId}-${index}`} style={styles.detailRow}>
                <Text style={[styles.meta, { color: colors.foreground, flex: 1 }]}>{item.name} × {item.quantity}</Text>
              </View>)}
              <View style={styles.detailRow}><Text style={[styles.meta, { color: colors.mutedForeground }]}>Total amount · {sale.method}</Text><Text style={[styles.meta, { color: colors.foreground }]}>{money(sale.amount)}</Text></View>
              <View style={styles.detailRow}><Text style={[styles.meta, { color: colors.mutedForeground }]}>Paid</Text><Text style={[styles.meta, { color: colors.foreground }]}>{money(sale.paidAmount)}</Text></View>
              {sale.paidAmount < sale.amount ? <View style={styles.detailRow}><Text style={[styles.meta, { color: colors.mutedForeground }]}>Outstanding</Text><Text style={[styles.meta, { color: colors.foreground }]}>{money(sale.amount - sale.paidAmount)}</Text></View> : null}
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>This sale record does not store prices for each item.</Text>
            </View> : null}
          </Card>
        </Pressable>;
      })}
    </View>) : <Card><EmptyState icon="file-text" title="No sales found" detail={state.sales.length ? 'Adjust your filters or search to see transactions.' : 'Completed sales will appear here.'} /></Card>}
  </Screen>;
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={[styles.chip, { backgroundColor: active ? colors.primary : colors.card, borderColor: active ? colors.primary : colors.border }]}><Text style={[styles.chipText, { color: active ? colors.primaryForeground : colors.foreground }]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', padding: 14, gap: 0 }, summaryCell: { flex: 1, paddingHorizontal: 8, gap: 6, borderRightWidth: StyleSheet.hairlineWidth, borderColor: '#e5ece8' }, summaryLabel: { fontFamily: 'DMSans_500Medium', fontSize: 11 }, summaryValue: { fontFamily: 'DMSans_700Bold', fontSize: 17 },
  searchAndFilter: { flexDirection: 'row', alignItems: 'center', gap: 9 }, searchField: { flex: 1 }, filterButton: { minHeight: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, filterButtonText: { fontFamily: 'DMSans_600SemiBold', fontSize: 11 }, selectedFilters: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -10, minHeight: 22 }, selectedFiltersText: { fontFamily: 'DMSans_500Medium', fontSize: 11 }, resetText: { fontFamily: 'DMSans_700Bold', fontSize: 11 }, chip: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 20, borderWidth: 1 }, chipText: { fontFamily: 'DMSans_600SemiBold', fontSize: 11 }, group: { gap: 8 }, day: { fontFamily: 'DMSans_700Bold', fontSize: 12, marginTop: 2 },
  filterModalRoot: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(14, 26, 20, 0.28)' }, filterSheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, paddingHorizontal: 20, paddingTop: 12, gap: 12 }, sheetHandle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 2 }, sheetHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }, sheetTitle: { fontFamily: 'DMSans_700Bold', fontSize: 20 }, sheetSubtitle: { fontFamily: 'DMSans_400Regular', fontSize: 12, marginTop: 3 }, closeFilters: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }, filterGroupTitle: { fontFamily: 'DMSans_700Bold', fontSize: 13 }, filterOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, sheetActions: { flexDirection: 'row', gap: 10, marginTop: 6 }, resetButton: { minHeight: 48, paddingHorizontal: 15, justifyContent: 'center', borderRadius: 14, borderWidth: 1 }, applyButton: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, paddingHorizontal: 12 }, applyText: { fontFamily: 'DMSans_700Bold', fontSize: 13 },
  saleCard: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18 }, saleIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' }, saleMain: { flex: 1, minWidth: 90 }, saleId: { fontFamily: 'DMSans_700Bold', fontSize: 14 }, meta: { fontFamily: 'DMSans_400Regular', fontSize: 11, marginTop: 3 }, amountSide: { alignItems: 'flex-end', gap: 4 }, badge: { borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4 }, badgeText: { fontFamily: 'DMSans_600SemiBold', fontSize: 10 }, amount: { fontFamily: 'DMSans_700Bold', fontSize: 16 }, details: { width: '100%', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, marginTop: 5, gap: 5 }, detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
