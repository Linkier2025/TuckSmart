import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { AppButton, Card, EmptyState, Field, Screen, ScreenTitle, SyncBanner, money } from '@/components/PosUi';
import { makeRecordId } from '@workspace/api-zod';
import { usePosData } from '@/src/PosDataContext';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

const categories = ['All', 'Grocery', 'Beverages', 'Bakery', 'Dairy', 'Snacks'];

export default function StockScreen() {
  const { state, setState } = usePosData();
  const router = useRouter();
  const colors = useColors();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const filtered = useMemo(
    () => state.products.filter((item) =>
      item.name.toLowerCase().includes(query.trim().toLowerCase())
      && (category === 'All' || item.category === category)),
    [category, query, state.products],
  );

  const updateStock = (id: string | number, delta: number) => {
    setState((current) => ({
      ...current,
      products: current.products.map((item) => item.id === id
        ? { ...item, stock: Math.max(0, item.stock + delta), updatedAt: new Date().toISOString() }
        : item),
    }));
  };

  const remove = (id: string | number, name: string) => {
    Alert.alert('Delete product?', `${name} will be removed from stock. Past sales remain in your records.`, [
      { text: 'Keep product', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => setState((current) => ({
          ...current,
          products: current.products.filter((item) => item.id !== id),
        })),
      },
    ]);
  };

  return (
    <Screen>
      <ScreenTitle
        eyebrow="Inventory"
        title="Products"
        detail={`${state.products.length} ${state.products.length === 1 ? 'item' : 'items'} · low stock is 2 or less`}
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add product"
            onPress={() => router.push('/product')}
            style={[styles.addCircle, { backgroundColor: colors.primary }]}
            testID="add-product"
          >
            <Feather name="plus" size={21} color={colors.primaryForeground} />
          </Pressable>
        }
      />
      <SyncBanner />
      <Field
        label="Search products"
        value={query}
        onChangeText={setQuery}
        placeholder="Type a product name"
        autoCapitalize="none"
        returnKeyType="search"
        testID="stock-search"
      />
      <View style={styles.chips}>
        {categories.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: category === item }}
            onPress={() => setCategory(item)}
            style={[
              styles.chip,
              {
                backgroundColor: category === item ? colors.primary : colors.card,
                borderColor: category === item ? colors.primary : colors.border,
              },
            ]}
          >
            <Text style={[
              styles.chipText,
              { color: category === item ? colors.primaryForeground : colors.mutedForeground },
            ]}>{item}</Text>
          </Pressable>
        ))}
      </View>

      {filtered.length ? (
        <View style={styles.list}>
          {filtered.map((product) => (
            <Card key={String(product.id)} style={styles.productCard}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/product', params: { id: String(product.id) } })}
                style={styles.productHeading}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.productName, { color: colors.foreground }]}>{product.name}</Text>
                  <Text style={[styles.categoryText, { color: colors.mutedForeground }]}>{product.category}</Text>
                </View>
                <Feather name="edit-2" size={16} color={colors.mutedForeground} />
              </Pressable>
              <View style={[styles.productStats, { borderTopColor: colors.border }]}>
                <View>
                  <Text style={[styles.statCaption, { color: colors.mutedForeground }]}>SELL PRICE</Text>
                  <Text style={[styles.statValue, { color: colors.foreground }]}>{money(product.price)}</Text>
                </View>
                <View>
                  <Text style={[styles.statCaption, { color: colors.mutedForeground }]}>COST</Text>
                  <Text style={[styles.statValue, { color: colors.foreground }]}>{money(product.cost)}</Text>
                </View>
                <View style={styles.stockAmount}>
                  <Text style={[styles.statCaption, { color: colors.mutedForeground }]}>IN STOCK</Text>
                  <Text style={[styles.statValue, { color: product.stock <= 2 ? colors.destructive : colors.primary }]}>{product.stock}</Text>
                </View>
              </View>
              <View style={styles.productActions}>
                <View style={[styles.quantity, { backgroundColor: colors.muted }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove one ${product.name} from stock`}
                    onPress={() => updateStock(product.id, -1)}
                    style={styles.quantityButton}
                    testID={`stock-minus-${product.id}`}
                  >
                    <Feather name="minus" size={15} color={colors.foreground} />
                  </Pressable>
                  <Text style={[styles.quantityValue, { color: colors.foreground }]}>{product.stock}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Add one ${product.name} to stock`}
                    onPress={() => updateStock(product.id, 1)}
                    style={styles.quantityButton}
                    testID={`stock-plus-${product.id}`}
                  >
                    <Feather name="plus" size={15} color={colors.foreground} />
                  </Pressable>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => remove(product.id, product.name)}
                  style={styles.deleteAction}
                  testID={`delete-${product.id}`}
                >
                  <Feather name="trash-2" size={16} color={colors.destructive} />
                </Pressable>
              </View>
            </Card>
          ))}
        </View>
      ) : (
        <Card>
          <EmptyState
            icon={query || category !== 'All' ? 'search' : 'package'}
            title={query || category !== 'All' ? 'No matching products' : 'No products yet'}
            detail={query || category !== 'All'
              ? 'Try another search or category.'
              : 'Add your first product to start recording sales.'}
          />
          {!query && category === 'All' ? (
            <AppButton label="Add your first product" icon="plus" onPress={() => router.push('/product')} />
          ) : null}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  addCircle: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', gap: 7, flexWrap: 'wrap' },
  chip: { minHeight: 34, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  chipText: { fontFamily: 'DMSans_600SemiBold', fontSize: 11 },
  list: { gap: 11 },
  productCard: { gap: 12, padding: 14 },
  productHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  productName: { fontFamily: 'DMSans_700Bold', fontSize: 16 },
  categoryText: { fontFamily: 'DMSans_400Regular', fontSize: 11, marginTop: 3 },
  productStats: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  statCaption: { fontFamily: 'DMSans_700Bold', fontSize: 9, letterSpacing: 0.55 },
  statValue: { fontFamily: 'DMSans_700Bold', fontSize: 14, marginTop: 3 },
  stockAmount: { alignItems: 'flex-end' },
  productActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  quantity: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, gap: 4, paddingHorizontal: 4, minHeight: 36 },
  quantityButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  quantityValue: { minWidth: 28, textAlign: 'center', fontFamily: 'DMSans_700Bold', fontSize: 13 },
  deleteAction: { width: 40, height: 38, alignItems: 'center', justifyContent: 'center' },
});
