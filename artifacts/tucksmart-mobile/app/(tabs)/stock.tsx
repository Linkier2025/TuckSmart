import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { AppButton, Card, EmptyState, Field, Screen, ScreenTitle, SyncBanner, money } from '@/components/PosUi';
import { makeRecordId } from '@workspace/api-zod';
import { usePosData } from '@/src/PosDataContext';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

const stockFilters = ['All Products', 'Low Stock', 'Out of Stock'];

function categoryIcon(category: string): React.ComponentProps<typeof Feather>['name'] {
  const value = category.toLowerCase();
  if (value.includes('drink') || value.includes('beverage')) return 'coffee';
  if (value.includes('snack') || value.includes('sweet')) return 'gift';
  if (value.includes('grocery') || value.includes('food')) return 'shopping-bag';
  if (value.includes('house') || value.includes('home')) return 'home';
  return 'package';
}

function ProductImageArea({ category, imageUri }: { category: string; imageUri?: string }) {
  const colors = useColors();
  return (
    <View style={[styles.imageArea, { backgroundColor: colors.secondary }]}>
      {imageUri ? (
        <Image source={{ uri: imageUri }} resizeMode="contain" style={StyleSheet.absoluteFill} />
      ) : (
        <View style={styles.imagePlaceholder}>
          <Feather name={categoryIcon(category)} size={27} color={colors.primary} />
        </View>
      )}
    </View>
  );
}

export default function StockScreen() {
  const { state } = usePosData();
  const router = useRouter();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [stockFilter, setStockFilter] = useState('All Products');
  const categories = useMemo(() => ['All', ...new Set(state.products.map((item) => item.category).filter(Boolean))], [state.products]);
  const filtered = useMemo(
    () => state.products.filter((item) =>
      item.name.toLowerCase().includes(query.trim().toLowerCase())
      && (category === 'All' || item.category === category)
      && (stockFilter === 'All Products' || (stockFilter === 'Low Stock' && item.stock > 0 && item.stock <= 2) || (stockFilter === 'Out of Stock' && item.stock === 0))),
    [category, query, state.products, stockFilter],
  );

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
            style={[styles.addButton, { backgroundColor: colors.primary }]}
            testID="add-product"
          >
            <Feather name="plus" size={21} color={colors.primaryForeground} />
            <Text style={[styles.addButtonText, { color: colors.primaryForeground }]}>Add Product</Text>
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
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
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
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {stockFilters.map((item) => {
          const active = stockFilter === item;
          const accent = item === 'Low Stock' ? '#aa7000' : item === 'Out of Stock' ? colors.destructive : colors.primary;
          const border = item === 'Low Stock' ? '#e3a222' : item === 'Out of Stock' ? '#dc6970' : colors.border;
          const background = active
            ? item === 'Low Stock' ? '#f4c54f' : item === 'Out of Stock' ? colors.destructive : colors.primary
            : item === 'Low Stock' ? '#fff5df' : item === 'Out of Stock' ? '#fff0f1' : colors.card;
          const foreground = active && item === 'Out of Stock'
            ? colors.destructiveForeground
            : item === 'All Products' && active
              ? colors.primaryForeground
              : accent;
          const count = item === 'Low Stock'
            ? ` (${state.products.filter((product) => product.stock > 0 && product.stock <= 2).length})`
            : item === 'Out of Stock'
              ? ` (${state.products.filter((product) => product.stock === 0).length})`
              : '';
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setStockFilter(item)}
              style={[styles.chip, { backgroundColor: background, borderColor: active ? accent : border }]}
            >
              <Text style={[styles.chipText, { color: foreground }]}>{item}{count}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {filtered.length ? (
        <View style={styles.list}>
          {filtered.map((product) => (
            <Card key={String(product.id)} style={[styles.productCard, { width: width < 282 ? width - 36 : (width - 46) / 2 }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit ${product.name}`}
                onPress={() => router.push({ pathname: '/product', params: { id: String(product.id) } })}
                style={({ pressed }) => [styles.productMain, { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] }]}
              >
                <ProductImageArea category={product.category || ''} />
                <View style={styles.productHeading}>
                  <Text numberOfLines={2} style={[styles.productName, { color: colors.foreground }]}>{product.name}</Text>
                  <Feather name="edit-2" size={15} color={colors.mutedForeground} />
                </View>
                <Text style={[styles.statValue, { color: colors.primary }]}>{money(product.price)}</Text>
                <View style={styles.stockInfo}>
                  <Text style={[styles.stockQuantity, { color: colors.foreground }]}>{product.stock} available</Text>
                  <View style={[
                    styles.stockBadge,
                    { backgroundColor: product.stock === 0 ? '#fff0f1' : product.stock <= 2 ? '#fff5df' : colors.secondary },
                  ]}>
                    <View style={[styles.stockDot, { backgroundColor: product.stock === 0 ? colors.destructive : product.stock <= 2 ? '#bc7b08' : colors.primary }]} />
                    <Text style={[styles.stockBadgeText, { color: product.stock === 0 ? colors.destructive : product.stock <= 2 ? '#986400' : colors.secondaryForeground }]}>
                      {product.stock === 0 ? 'Out' : product.stock <= 2 ? 'Low' : 'In stock'}
                    </Text>
                  </View>
                </View>
              </Pressable>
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
  addButton: { minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5, paddingHorizontal: 13 },
  addButtonText: { fontFamily: 'DMSans_700Bold', fontSize: 11 },
  chips: { flexDirection: 'row', gap: 7, paddingRight: 18 },
  chip: { minHeight: 40, borderWidth: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  chipText: { fontFamily: 'DMSans_600SemiBold', fontSize: 11 },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'stretch' },
  productCard: { padding: 10, minHeight: 220, borderRadius: 18, elevation: 1 },
  productMain: { flex: 1, justifyContent: 'space-between', gap: 5 },
  imageArea: { width: '100%', aspectRatio: 1.55, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  imagePlaceholder: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  stockBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 11 },
  stockDot: { width: 6, height: 6, borderRadius: 3 },
  stockBadgeText: { fontFamily: 'DMSans_600SemiBold', fontSize: 9 },
  productHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  productName: { flex: 1, minHeight: 34, fontFamily: 'DMSans_700Bold', fontSize: 13, lineHeight: 17 },
  statValue: { fontFamily: 'DMSans_700Bold', fontSize: 19, marginTop: 0 },
  stockInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  stockQuantity: { fontFamily: 'DMSans_500Medium', fontSize: 10, flexShrink: 1 },
});
