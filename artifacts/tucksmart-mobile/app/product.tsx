import { useColors } from '@/hooks/useColors';
import { AppButton, Card, Field, Screen, SyncBanner, uiStyles } from '@/components/PosUi';
import { makeRecordId, type PosProduct } from '@workspace/api-zod';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { usePosData } from '@/src/PosDataContext';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

const suggestedCategories = ['Grocery', 'Beverages', 'Bakery', 'Dairy', 'Snacks'];

export default function ProductFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, setState } = usePosData();
  const router = useRouter();
  const colors = useColors();
  const current = useMemo(() => state.products.find((item) => String(item.id) === id), [id, state.products]);
  const [name, setName] = useState(current?.name ?? '');
  const [category, setCategory] = useState(current?.category ?? 'Grocery');
  const [price, setPrice] = useState(current ? String(current.price) : '');
  const [cost, setCost] = useState(current ? String(current.cost) : '');
  const [stock, setStock] = useState(current ? String(current.stock) : '0');
  const [error, setError] = useState('');

  const save = () => {
    const parsedPrice = Number(price);
    const parsedCost = Number(cost || 0);
    const parsedStock = Number(stock || 0);
    if (!name.trim()) return setError('Enter a product name.');
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) return setError('Selling price must be greater than zero.');
    if (!Number.isFinite(parsedCost) || parsedCost < 0) return setError('Cost price cannot be below zero.');
    if (!Number.isInteger(parsedStock) || parsedStock < 0) return setError('Stock must be a whole number of zero or more.');

    const product: PosProduct = {
      id: current?.id ?? makeRecordId(),
      name: name.trim(),
      category: category.trim() || 'Grocery',
      price: parsedPrice,
      cost: parsedCost,
      stock: parsedStock,
      updatedAt: new Date().toISOString(),
    };
    setState((previous) => ({
      ...previous,
      products: current
        ? previous.products.map((item) => item.id === current.id ? product : item)
        : [product, ...previous.products],
    }));
    router.back();
  };

  return (
    <Screen scroll={false} contentStyle={{ paddingTop: 14 }}>
      <KeyboardAwareScrollViewCompat
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        bottomOffset={32}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.top}>
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
            <Text style={[styles.backText, { color: colors.primary }]}>Cancel</Text>
          </Pressable>
          <Text style={[styles.title, { color: colors.foreground }]}>{current ? 'Edit product' : 'Add product'}</Text>
          <View style={{ width: 54 }} />
        </View>
        <SyncBanner />
        <Card style={styles.form}>
          <Field
            label="Product name"
            value={name}
            onChangeText={(value) => { setName(value); setError(''); }}
            placeholder="e.g. Mazoe Orange Crush"
            autoCapitalize="words"
            returnKeyType="next"
            autoFocus={!current}
            testID="product-name"
          />
          <Field
            label="Category"
            value={category}
            onChangeText={setCategory}
            placeholder="Choose or enter a category"
            autoCapitalize="words"
            returnKeyType="next"
            testID="product-category"
          />
          <View style={styles.categoryChips}>
            {suggestedCategories.map((value) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                onPress={() => setCategory(value)}
                style={[
                  styles.categoryChip,
                  {
                    backgroundColor: category === value ? colors.secondary : colors.background,
                    borderColor: category === value ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.categoryChipText, { color: category === value ? colors.primary : colors.mutedForeground }]}>{value}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.twoColumns}>
            <Field
              label="Selling price"
              value={price}
              onChangeText={(value) => { setPrice(value); setError(''); }}
              placeholder="0.00"
              keyboardType="decimal-pad"
              returnKeyType="next"
              testID="product-price"
            />
            <Field
              label="Cost price"
              value={cost}
              onChangeText={setCost}
              placeholder="0.00"
              keyboardType="decimal-pad"
              returnKeyType="next"
              testID="product-cost"
            />
          </View>
          <Field
            label="Stock units"
            value={stock}
            onChangeText={setStock}
            placeholder="0"
            keyboardType="number-pad"
            returnKeyType="done"
            testID="product-stock"
          />
          {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
          <AppButton label={current ? 'Save changes' : 'Save product'} icon="check" onPress={save} testID="save-product" />
        </Card>
        {current ? (
          <AppButton
            label="Delete product"
            icon="trash-2"
            danger
            secondary={false}
            onPress={() => Alert.alert('Delete product?', 'Past sales will stay in your records.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () => {
                  setState((previous) => ({
                    ...previous,
                    products: previous.products.filter((item) => item.id !== current.id),
                  }));
                  router.back();
                },
              },
            ])}
          />
        ) : null}
      </KeyboardAwareScrollViewCompat>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: 16, paddingBottom: 24 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 42 },
  back: { minWidth: 54, paddingVertical: 8 },
  backText: { fontFamily: 'DMSans_600SemiBold', fontSize: 13 },
  title: { fontFamily: 'DMSans_700Bold', fontSize: 19 },
  form: { gap: 16, padding: 17 },
  categoryChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: -8 },
  categoryChip: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 9, paddingVertical: 7 },
  categoryChipText: { fontFamily: 'DMSans_600SemiBold', fontSize: 10 },
  twoColumns: { flexDirection: 'row', gap: 10 },
  error: { fontFamily: 'DMSans_500Medium', fontSize: 12 },
});
