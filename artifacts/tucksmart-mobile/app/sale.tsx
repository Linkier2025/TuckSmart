import { useColors } from '@/hooks/useColors';
import { AppButton, Card, EmptyState, Field, Screen, ScreenTitle, SectionHeading, SyncBanner, money } from '@/components/PosUi';
import { makeRecordId, type PosChangeOwed, type PosCredit, type PosProduct, type PosSale } from '@workspace/api-zod';
import { usePosData } from '@/src/PosDataContext';
import { useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';

type CartItem = PosProduct & { quantity: number };
const paymentMethods = ['Cash', 'Credit', 'Mobile Money'] as const;
type PaymentMethod = typeof paymentMethods[number];

export default function SaleScreen() {
  const { state, setState } = usePosData();
  const colors = useColors();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [received, setReceived] = useState('');
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [shortfallAsCredit, setShortfallAsCredit] = useState(false);
  const [changeOwed, setChangeOwed] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitGuard = useRef(false);
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);

  const visibleProducts = useMemo(() => state.products.filter((product) =>
    product.name.toLowerCase().includes(search.trim().toLowerCase())), [search, state.products]);
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const amountReceived = method === 'Mobile Money'
    ? total
    : method === 'Cash' && received.trim() === ''
      ? total
      : Number(received) || 0;
  const change = Math.max(0, amountReceived - total);
  const shortfall = Math.max(0, total - amountReceived);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const openCart = () => {
    Keyboard.dismiss();
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  };

  const add = (product: PosProduct) => {
    if (product.stock < 1) return;
    setCart((items) => {
      const existing = items.find((item) => item.id === product.id);
      return existing
        ? items.map((item) => item.id === product.id
          ? { ...item, quantity: Math.min(product.stock, item.quantity + 1) }
          : item)
        : [...items, { ...product, quantity: 1 }];
    });
  };
  const adjust = (id: string | number, delta: number) => {
    setCart((items) => items.flatMap((item) => item.id !== id
      ? [item]
      : item.quantity + delta < 1
        ? []
        : [{ ...item, quantity: Math.min(item.stock, item.quantity + delta) }]));
  };

  const completeSale = () => {
    if (busy || submitGuard.current) return;
    if (!cart.length) return;
    if (method === 'Cash' && amountReceived < total && !shortfallAsCredit) {
      return setErrorMessage('Payment is short. Enter the amount or record the balance as credit.');
    }
    if ((method === 'Credit' || shortfallAsCredit || changeOwed) && !customer.trim()) {
      return setErrorMessage('Add the customer name for this record.');
    }
    submitGuard.current = true;
    setBusy(true);
    const date = new Date().toISOString();
    const sale: PosSale = {
      id: makeRecordId(),
      items: cart.map(({ id, name, quantity }) => ({ productId: id, name, quantity })),
      amount: total,
      paidAmount: method === 'Credit' ? 0 : Math.min(amountReceived, total),
      profit: cart.reduce((sum, item) => sum + (item.price - item.cost) * item.quantity, 0),
      method,
      date,
    };
    const cashImpact = method === 'Cash' ? Math.max(0, amountReceived - (changeOwed ? 0 : change)) : 0;
    const createdCredit: PosCredit | null = method === 'Credit' || shortfallAsCredit
      ? {
          id: makeRecordId(),
          customer: customer.trim(),
          phone: phone.trim(),
          original: method === 'Credit' ? total : shortfall,
          paid: 0,
          items: cart.map((item) => item.name).join(', '),
          date,
          payments: [],
          updatedAt: date,
        }
      : null;
    const createdChange: PosChangeOwed | null = method === 'Cash' && changeOwed && change > 0
      ? {
          id: makeRecordId(),
          customer: customer.trim(),
          phone: phone.trim(),
          original: change,
          paid: 0,
          date,
          payments: [],
          updatedAt: date,
        }
      : null;

    setState((current) => ({
      ...current,
      products: current.products.map((product) => {
        const sold = cart.find((item) => item.id === product.id);
        return sold
          ? { ...product, stock: product.stock - sold.quantity, updatedAt: date }
          : product;
      }),
      sales: [sale, ...current.sales],
      credits: createdCredit ? [createdCredit, ...current.credits] : current.credits,
      changeOwed: createdChange ? [createdChange, ...current.changeOwed] : current.changeOwed,
      cashTx: cashImpact > 0 ? [{
        id: `cash-sale-${sale.id}`,
        type: 'in' as const,
        amount: cashImpact,
        reason: `Cash sale · ${sale.items.map((item) => item.name).join(', ')}`,
        date,
        category: 'cash-sale' as const,
        sourceId: `sale:${sale.id}`,
      }, ...current.cashTx] : current.cashTx,
    }));
    setCart([]);
    setReceived('');
    setCustomer('');
    setPhone('');
    setShortfallAsCredit(false);
    setChangeOwed(false);
    setErrorMessage('');
    router.replace('/');
  };

  const [error, setErrorMessage] = useState('');

  return (
    <Screen
      scrollRef={scrollRef}
      footer={cartCount ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}, total ${money(total)}`}
          onPress={openCart}
          style={({ pressed }) => [styles.cartDock, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.94 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] }]}
          testID="sale-cart-dock"
        >
          <View style={[styles.cartDockIcon, { backgroundColor: colors.secondary }]}>
            <Feather name="shopping-cart" size={19} color={colors.primary} />
            <Text style={[styles.cartDockCount, { backgroundColor: colors.primary, color: colors.primaryForeground }]}>{cartCount}</Text>
          </View>
          <View style={styles.cartDockInfo}>
            <Text style={[styles.cartDockLabel, { color: colors.mutedForeground }]}>CURRENT ORDER</Text>
            <Text style={[styles.cartDockTotal, { color: colors.foreground }]}>{money(total)}</Text>
          </View>
          <View style={[styles.cartDockAction, { backgroundColor: colors.primary }]}>
            <Text style={[styles.cartDockActionText, { color: colors.primaryForeground }]}>View Cart</Text>
            <Feather name="chevron-up" size={17} color={colors.primaryForeground} />
          </View>
        </Pressable>
      ) : undefined}
    >
      <ScreenTitle
        eyebrow="Counter mode"
        title="New sale"
        detail={cartCount ? `${cartCount} ${cartCount === 1 ? 'item' : 'items'} in your cart` : 'Tap a product to add it'}
      />
      <SyncBanner />
      <Field
        label="Find a product"
        value={search}
        onChangeText={setSearch}
        placeholder="Search your products"
        autoCapitalize="none"
        returnKeyType="search"
        testID="sale-search"
      />
      <View style={styles.productGrid}>
        {visibleProducts.slice(0, 12).map((product) => (
          <Pressable
            key={String(product.id)}
            accessibilityRole="button"
            accessibilityState={{ disabled: product.stock < 1 }}
            disabled={product.stock < 1}
            onPress={() => add(product)}
            style={({ pressed }) => [
              styles.productTile,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: product.stock < 1 ? 0.45 : pressed ? 0.94 : 1,
                transform: [{ scale: pressed ? 0.985 : 1 }],
              },
            ]}
            testID={`sale-product-${product.id}`}
          >
            <View style={styles.productTileTop}>
              <View style={[styles.productIcon, { backgroundColor: colors.secondary }]}>
                <Feather name="package" size={16} color={colors.primary} />
              </View>
              <Feather name="plus-circle" size={17} color={colors.primary} />
            </View>
            <Text numberOfLines={2} style={[styles.productName, { color: colors.foreground }]}>{product.name}</Text>
            <Text style={[styles.productPrice, { color: colors.primary }]}>{money(product.price)}</Text>
            <Text style={[styles.productStock, { color: product.stock <= 2 ? colors.destructive : colors.mutedForeground }]}>
              {product.stock} in stock
            </Text>
          </Pressable>
        ))}
      </View>

      {!state.products.length ? (
        <Card>
          <EmptyState icon="package" title="Add products first" detail="Your products will appear here so you can start a sale." />
          <AppButton label="Go to products" icon="arrow-right" onPress={() => router.push('/stock')} />
        </Card>
      ) : null}
      {state.products.length > 0 && !visibleProducts.length ? (
        <Card><Text style={[styles.note, { color: colors.mutedForeground }]}>No products match that search.</Text></Card>
      ) : null}

      <SectionHeading title={`Cart · ${cartCount}`} />
      <Card style={styles.cartCard}>
        {cart.length ? (
          <View style={styles.cartItems}>
            {cart.map((item) => (
              <View key={String(item.id)} style={[styles.cartRow, { borderBottomColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cartName, { color: colors.foreground }]}>{item.name}</Text>
                  <Text style={[styles.note, { color: colors.mutedForeground }]}>{money(item.price)} each</Text>
                </View>
                <View style={[styles.quantity, { backgroundColor: colors.muted }]}>
                  <Pressable accessibilityRole="button" onPress={() => adjust(item.id, -1)} style={styles.qtyButton}>
                    <Feather name="minus" size={13} color={colors.foreground} />
                  </Pressable>
                  <Text style={[styles.qtyText, { color: colors.foreground }]}>{item.quantity}</Text>
                  <Pressable accessibilityRole="button" onPress={() => adjust(item.id, 1)} style={styles.qtyButton}>
                    <Feather name="plus" size={13} color={colors.foreground} />
                  </Pressable>
                </View>
                <Text style={[styles.cartSubtotal, { color: colors.primary }]}>{money(item.price * item.quantity)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.note, { color: colors.mutedForeground }]}>Choose products above to begin.</Text>
        )}
        <View style={[styles.totalRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.totalLabel, { color: colors.mutedForeground }]}>Sale total</Text>
          <Text style={[styles.totalValue, { color: colors.foreground }]}>{money(total)}</Text>
        </View>
      </Card>

      {cart.length ? (
        <Card style={styles.checkout}>
          <SectionHeading title="Payment" />
          <View style={styles.methodRow}>
            {paymentMethods.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: method === item }}
                onPress={() => {
                  setMethod(item);
                  setShortfallAsCredit(false);
                  if (item === 'Mobile Money') setReceived(total.toFixed(2));
                }}
                style={[
                  styles.method,
                  {
                    backgroundColor: method === item ? colors.primary : colors.background,
                    borderColor: method === item ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.methodText, { color: method === item ? colors.primaryForeground : colors.mutedForeground }]}>{item}</Text>
              </Pressable>
            ))}
          </View>

          {method !== 'Credit' ? (
            <>
              <Field
                label={method === 'Cash' ? 'Amount received · blank means exact total' : 'Amount received'}
                value={received}
                onChangeText={setReceived}
                placeholder={method === 'Mobile Money' ? money(total) : `Exact total ${money(total)}`}
                keyboardType="decimal-pad"
                testID="sale-amount-received"
              />
              <View style={styles.shortcuts}>
                <Pressable onPress={() => setReceived(total.toFixed(2))} style={[styles.shortcut, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.shortcutText, { color: colors.primary }]}>Exact {money(total)}</Text>
                </Pressable>
                {[1, 2, 5, 10].map((amount) => (
                  <Pressable key={amount} onPress={() => setReceived((Number(received) + amount).toFixed(2))} style={[styles.shortcut, { backgroundColor: colors.secondary }]}>
                    <Text style={[styles.shortcutText, { color: colors.primary }]}>+${amount}</Text>
                  </Pressable>
                ))}
              </View>
              {shortfall > 0 ? (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: shortfallAsCredit }}
                  onPress={() => setShortfallAsCredit((value) => !value)}
                  style={[styles.notice, { backgroundColor: colors.accent }]}
                >
                  <Feather name={shortfallAsCredit ? 'check-square' : 'square'} size={17} color={colors.accentForeground} />
                  <Text style={[styles.noticeText, { color: colors.accentForeground }]}>Record {money(shortfall)} balance as customer credit</Text>
                </Pressable>
              ) : null}
              {change > 0 ? (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: changeOwed }}
                  onPress={() => setChangeOwed((value) => !value)}
                  style={[styles.notice, { backgroundColor: colors.secondary }]}
                >
                  <Feather name={changeOwed ? 'check-square' : 'square'} size={17} color={colors.primary} />
                  <Text style={[styles.noticeText, { color: colors.secondaryForeground }]}>Record {money(change)} change as owed</Text>
                </Pressable>
              ) : null}
            </>
          ) : null}
          {(method === 'Credit' || shortfallAsCredit || changeOwed) ? (
            <>
              <Field
                label="Customer name"
                value={customer}
                onChangeText={setCustomer}
                placeholder="Name"
                autoCapitalize="words"
                testID="sale-customer"
              />
              <Field
                label="Phone (optional)"
                value={phone}
                onChangeText={setPhone}
                placeholder="Phone number"
                keyboardType="phone-pad"
                testID="sale-customer-phone"
              />
            </>
          ) : null}
          {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
          <AppButton
            label={busy ? 'Saving sale…' : `Complete sale · ${money(total)}`}
            icon="check-circle"
            disabled={busy}
            onPress={completeSale}
            testID="complete-sale"
          />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, justifyContent: 'space-between' },
  cartDock: { minHeight: 66, borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  cartDockIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cartDockCount: { position: 'absolute', minWidth: 18, height: 18, borderRadius: 9, top: -4, right: -4, overflow: 'hidden', textAlign: 'center', fontFamily: 'DMSans_700Bold', fontSize: 10, lineHeight: 18 },
  cartDockInfo: { flex: 1, gap: 2 },
  cartDockLabel: { fontFamily: 'DMSans_700Bold', fontSize: 9, letterSpacing: 0.6 },
  cartDockTotal: { fontFamily: 'DMSans_700Bold', fontSize: 17 },
  cartDockAction: { minHeight: 42, borderRadius: 13, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  cartDockActionText: { fontFamily: 'DMSans_700Bold', fontSize: 12 },
  productTile: { width: '47%', minHeight: 145, borderWidth: StyleSheet.hairlineWidth, borderRadius: 19, padding: 13, gap: 7, elevation: 1 },
  productTileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  productIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  productName: { fontFamily: 'DMSans_600SemiBold', fontSize: 13, minHeight: 34 },
  productPrice: { fontFamily: 'DMSans_700Bold', fontSize: 16 },
  productStock: { fontFamily: 'DMSans_500Medium', fontSize: 10 },
  cartCard: { gap: 0 },
  cartItems: { gap: 0 },
  cartRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 8 },
  cartName: { fontFamily: 'DMSans_600SemiBold', fontSize: 13 },
  note: { fontFamily: 'DMSans_400Regular', fontSize: 12, lineHeight: 18 },
  quantity: { flexDirection: 'row', alignItems: 'center', borderRadius: 10 },
  qtyButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  qtyText: { minWidth: 18, textAlign: 'center', fontFamily: 'DMSans_700Bold', fontSize: 12 },
  cartSubtotal: { fontFamily: 'DMSans_700Bold', fontSize: 12, minWidth: 56, textAlign: 'right' },
  totalRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, marginTop: 3 },
  totalLabel: { fontFamily: 'DMSans_600SemiBold', fontSize: 13 },
  totalValue: { fontFamily: 'DMSans_700Bold', fontSize: 19 },
  checkout: { gap: 14 },
  methodRow: { flexDirection: 'row', gap: 7 },
  method: { flex: 1, borderWidth: 1, borderRadius: 14, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  methodText: { fontFamily: 'DMSans_600SemiBold', fontSize: 10 },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: -7 },
  shortcut: { paddingHorizontal: 10, minHeight: 31, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  shortcutText: { fontFamily: 'DMSans_600SemiBold', fontSize: 10 },
  notice: { minHeight: 45, borderRadius: 13, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  noticeText: { fontFamily: 'DMSans_500Medium', fontSize: 11, flex: 1 },
  error: { fontFamily: 'DMSans_500Medium', fontSize: 12 },
});
