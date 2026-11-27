import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Card, EmptyState, Field, Screen, ScreenTitle, SyncBanner, money } from '@/components/PosUi';
import { usePosData } from '@/src/PosDataContext';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const methods = ['All', 'Cash', 'Credit', 'Mobile Money'];

export default function SalesHistoryScreen() {
  const colors = useColors();
  const router = useRouter();
  const { state } = usePosData();
  const [query, setQuery] = useState('');
  const [method, setMethod] = useState('All');
  const sales = useMemo(
    () => state.sales.filter((sale) =>
      sale.items.some((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()))
      && (method === 'All' || sale.method === method)),
    [method, query, state.sales],
  );

  return (
    <Screen>
      <ScreenTitle
        eyebrow="Transactions"
        title="Sales history"
        detail={`${state.sales.length} recorded ${state.sales.length === 1 ? 'sale' : 'sales'}`}
        trailing={
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.close}>
            <Feather name="x" size={19} color={colors.foreground} />
          </Pressable>
        }
      />
      <SyncBanner />
      <Field label="Search sales" value={query} onChangeText={setQuery} placeholder="Find a product" testID="sales-search" />
      <View style={styles.methods}>
        {methods.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: method === item }}
            onPress={() => setMethod(item)}
            style={[
              styles.method,
              { backgroundColor: method === item ? colors.primary : colors.card, borderColor: method === item ? colors.primary : colors.border },
            ]}
          >
            <Text style={[styles.methodText, { color: method === item ? colors.primaryForeground : colors.mutedForeground }]}>{item}</Text>
          </Pressable>
        ))}
      </View>
      {sales.length ? (
        <Card style={styles.list}>
          {sales.map((sale, index) => (
            <View key={String(sale.id)} style={[styles.sale, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
              <View style={[styles.icon, { backgroundColor: colors.secondary }]}>
                <Feather name="file-text" size={16} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={2}>
                  {sale.items.map((item) => `${item.quantity}× ${item.name}`).join(', ')}
                </Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                  {new Date(sale.date).toLocaleDateString()} · {new Date(sale.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {sale.method}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.amount, { color: colors.primary }]}>{money(sale.amount)}</Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]}>{money(sale.paidAmount)} paid</Text>
              </View>
            </View>
          ))}
        </Card>
      ) : (
        <Card><EmptyState icon="file-text" title="No sales found" detail="Try a different search or payment method." /></Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  method: { borderWidth: 1, borderRadius: 11, minHeight: 33, justifyContent: 'center', paddingHorizontal: 10 },
  methodText: { fontFamily: 'DMSans_600SemiBold', fontSize: 10 },
  list: { paddingVertical: 2, gap: 0 },
  sale: { minHeight: 69, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 9 },
  icon: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: 'DMSans_600SemiBold', fontSize: 12 },
  meta: { fontFamily: 'DMSans_400Regular', fontSize: 10, marginTop: 3 },
  amount: { fontFamily: 'DMSans_700Bold', fontSize: 13 },
});
