import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { AppButton, Card, EmptyState, Field, Screen, ScreenTitle, SyncBanner, money } from '@/components/PosUi';
import { makeRecordId } from '@workspace/api-zod';
import { usePosData } from '@/src/PosDataContext';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { CashMovementCategory, PosPayment } from '@workspace/api-zod';
import { cashMovementLabel, getCashSummary } from '@/src/financial';

type Section = 'money' | 'credit' | 'change';

function ActivityRecord({
  title,
  detail,
  balance,
  accent,
  actionLabel,
  onAction,
  formVisible,
  onToggleForm,
  onSave,
  maxAmount,
  original,
  paid,
  payments,
  paymentLimit,
  paymentDirection = 'in',
}: {
  title: string;
  detail: string;
  balance: number;
  accent: string;
  actionLabel: string;
  onAction: (amount: number) => void;
  formVisible: boolean;
  onToggleForm: () => void;
  onSave: (amount: number) => void;
  maxAmount?: number;
  original?: number;
  paid?: number;
  payments?: PosPayment[];
  paymentLimit?: number;
  paymentDirection?: 'in' | 'out';
}) {
  const colors = useColors();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const submit = () => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return setError('Enter an amount greater than zero.');
    if (value > balance) return setError(`Enter ${money(balance)} or less.`);
    if (paymentLimit !== undefined && value > paymentLimit) return setError(`Only ${money(paymentLimit)} is available in the cash drawer.`);
    onSave(value);
    setAmount('');
    setError('');
  };

  return (
    <Card style={styles.recordCard}>
      <View style={styles.recordTop}>
        <View style={[styles.recordIcon, { backgroundColor: colors.secondary }]}>
          <Feather name={accent === colors.accentForeground ? 'corner-up-left' : 'user'} size={17} color={accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.recordTitle, { color: colors.foreground }]}>{title}</Text>
          <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>{detail}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.recordBalance, { color: accent }]}>{money(balance)}</Text>
          <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>remaining</Text>
        </View>
      </View>
      {original !== undefined || paid !== undefined ? (
        <View style={[styles.balanceBreakdown, { borderTopColor: colors.border }]}>
          <Text style={[styles.breakdownText, { color: colors.mutedForeground }]}>Original {money(original ?? balance + (paid ?? 0))}</Text>
          <Text style={[styles.breakdownText, { color: colors.mutedForeground }]}>Settled {money(paid ?? 0)}</Text>
        </View>
      ) : null}
      {payments?.length ? (
        <View style={styles.paymentHistory}>
          <Text style={[styles.historyTitle, { color: colors.foreground }]}>Payment history</Text>
          {payments.map((payment, index) => (
            <View key={String(payment.id ?? `${payment.date}-${index}`)} style={styles.paymentRow}>
              <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>{new Date(payment.date).toLocaleString()}</Text>
              <Text style={[styles.paymentAmount, { color: paymentDirection === 'in' ? colors.primary : colors.destructive }]}>{paymentDirection === 'in' ? '+' : '−'}{money(payment.amount)}</Text>
            </View>
          ))}
        </View>
      ) : <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>No repayments recorded yet</Text>}
      {maxAmount !== undefined && balance > 0 ? (
        <Pressable accessibilityRole="button" onPress={onToggleForm} style={[styles.collectButton, { borderColor: colors.border }]}>
          <Text style={[styles.collectText, { color: colors.primary }]}>{formVisible ? 'Close' : actionLabel}</Text>
          <Feather name={formVisible ? 'chevron-up' : 'arrow-right'} size={15} color={colors.primary} />
        </Pressable>
      ) : null}
      {formVisible ? (
        <View style={styles.settleForm}>
          <Field
            label="Payment amount"
            value={amount}
            onChangeText={(value) => { setAmount(value); setError(''); }}
            placeholder={`Up to ${money(paymentLimit ?? balance)}`}
            keyboardType="decimal-pad"
            testID="settlement-amount"
          />
          {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
          <AppButton label={actionLabel} icon="check" onPress={submit} />
        </View>
      ) : null}
    </Card>
  );
}

export default function ActivityScreen() {
  const params = useLocalSearchParams<{ section?: string }>();
  const router = useRouter();
  const colors = useColors();
  const { state, setState } = usePosData();
  const [section, setSection] = useState<Section>(
    params.section === 'credit' || params.section === 'change' ? params.section : 'money',
  );
  const [moneyType, setMoneyType] = useState<'in' | 'out' | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [activeRecord, setActiveRecord] = useState<string | null>(null);
  const [moneyCategory, setMoneyCategory] = useState<CashMovementCategory>('other-cash-in');
  const [settlementError, setSettlementError] = useState('');
  const settlementGuard = useRef(false);

  useEffect(() => {
    if (params.section === 'money' || params.section === 'credit' || params.section === 'change') {
      setSection(params.section);
    }
  }, [params.section]);

  const cashSummary = getCashSummary(state);
  const cashBalance = cashSummary.balance;
  const todayIn = cashSummary.todayIn;
  const todayOut = cashSummary.todayOut;
  const categoryOptions: CashMovementCategory[] = moneyType === 'in'
    ? ['opening-float', 'additional-float', 'other-cash-in']
    : ['personal-withdrawal', 'shop-expense', 'other-cash-out'];
  const creditBalance = state.credits.reduce((sum, credit) => sum + Math.max(0, credit.original - credit.paid), 0);
  const customerCount = new Set(state.credits.filter((credit) => credit.original > credit.paid).map((credit) => credit.customer.trim().toLowerCase()).filter(Boolean)).size;
  const changeBalance = state.changeOwed.reduce((sum, record) => sum + Math.max(0, record.original - record.paid), 0);
  const changeCustomerCount = new Set(state.changeOwed.filter((record) => record.original > record.paid).map((record) => record.customer.trim().toLowerCase()).filter(Boolean)).size;

  const addMovement = () => {
    const value = Number(amount);
    if (!moneyType || !Number.isFinite(value) || value <= 0) return setError('Enter an amount greater than zero.');
    if (!reason.trim()) return setError('Add a short reason for this cash movement.');
    if (moneyType === 'out' && value > cashBalance) return setError(`Only ${money(cashBalance)} is in the drawer.`);
    const date = new Date().toISOString();
    const id = makeRecordId();
    setState((current) => ({
      ...current,
      cashTx: [{
        id,
        type: moneyType,
        amount: value,
        reason: reason.trim(),
        date,
        category: moneyCategory,
      }, ...current.cashTx],
    }));
    setAmount('');
    setReason('');
    setError('');
    setMoneyType(null);
  };

  const settleCredit = (creditId: string | number, paymentAmount: number) => {
    if (settlementGuard.current) return;
    setSettlementError('');
    settlementGuard.current = true;
    const date = new Date().toISOString();
    const paymentId = makeRecordId();
    const sourceId = `credit:${creditId}:payment:${paymentId}`;
    setState((current) => {
      const credit = current.credits.find((item) => item.id === creditId);
      if (!credit || paymentAmount <= 0 || paymentAmount > Math.max(0, credit.original - credit.paid)) return current;
      const movementExists = current.cashTx.some((item) => item.sourceId === sourceId || String(item.id) === paymentId);
      return {
        ...current,
        credits: current.credits.map((item) => item.id === creditId
          ? { ...item, paid: Math.min(item.original, item.paid + paymentAmount), payments: [...item.payments, { id: paymentId, amount: paymentAmount, date }], updatedAt: date }
          : item),
        cashTx: movementExists ? current.cashTx : [{
          id: paymentId,
          type: 'in',
          amount: paymentAmount,
          reason: `Credit collected · ${credit.customer}`,
          date,
          category: 'credit-repayment',
          sourceId,
        }, ...current.cashTx],
      };
    });
    setActiveRecord(null);
    setTimeout(() => { settlementGuard.current = false; }, 350);
  };

  const settleChange = (recordId: string | number, paymentAmount: number) => {
    if (settlementGuard.current) return;
    const available = getCashSummary(state).balance;
    if (paymentAmount > available) {
      setSettlementError(`There is only ${money(available)} available in the cash drawer.`);
      return;
    }
    settlementGuard.current = true;
    const date = new Date().toISOString();
    const paymentId = makeRecordId();
    const sourceId = `change:${recordId}:payment:${paymentId}`;
    setState((current) => {
      const change = current.changeOwed.find((item) => item.id === recordId);
      const availableCash = getCashSummary(current).balance;
      if (!change || paymentAmount <= 0 || paymentAmount > Math.max(0, change.original - change.paid) || paymentAmount > availableCash) return current;
      const movementExists = current.cashTx.some((item) => item.sourceId === sourceId || String(item.id) === paymentId);
      return {
        ...current,
        changeOwed: current.changeOwed.map((item) => item.id === recordId
          ? { ...item, paid: Math.min(item.original, item.paid + paymentAmount), payments: [...item.payments, { id: paymentId, amount: paymentAmount, date }], updatedAt: date }
          : item),
        cashTx: movementExists ? current.cashTx : [{
          id: paymentId,
          type: 'out',
          amount: paymentAmount,
          reason: `Change repaid · ${change.customer}`,
          date,
          category: 'change-settlement',
          sourceId,
        }, ...current.cashTx],
      };
    });
    setActiveRecord(null);
    setSettlementError('');
    setTimeout(() => { settlementGuard.current = false; }, 350);
  };

  return (
    <Screen>
      <ScreenTitle
        eyebrow="Shop activity"
        title="Money & balances"
        detail="Keep cash movements and customer promises together."
        trailing={
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
            <Feather name="x" size={19} color={colors.foreground} />
          </Pressable>
        }
      />
      <SyncBanner />
      <View style={[styles.segment, { backgroundColor: colors.muted }]}>
        {([
          ['money', 'Money'],
          ['credit', 'Credit'],
          ['change', 'Change'],
        ] as [Section, string][]).map(([value, label]) => (
          <Pressable
            key={value}
            accessibilityRole="tab"
            accessibilityState={{ selected: section === value }}
            onPress={() => {
              setSection(value);
              router.setParams({ section: value });
            }}
            style={[
              styles.segmentButton,
              { backgroundColor: section === value ? colors.card : 'transparent' },
            ]}
          >
            <Text style={[styles.segmentText, { color: section === value ? colors.foreground : colors.mutedForeground }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {section === 'money' ? (
        <>
          <Card style={styles.drawerCard}>
            <Text style={[styles.drawerLabel, { color: colors.mutedForeground }]}>CASH IN DRAWER</Text>
            <Text style={[styles.drawerAmount, { color: colors.foreground }]}>{money(cashBalance)}</Text>
            <View style={styles.moneySummary}>
              <View>
                <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>Opening float</Text>
                <Text style={[styles.summaryAmount, { color: colors.foreground }]}>{money(cashSummary.openingFloat)}</Text>
              </View>
              <View>
                <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>Today in</Text>
                <Text style={[styles.summaryAmount, { color: colors.primary }]}>{money(todayIn)}</Text>
              </View>
              <View>
                <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>Today out</Text>
                <Text style={[styles.summaryAmount, { color: colors.destructive }]}>{money(todayOut)}</Text>
              </View>
            </View>
          </Card>
          <View style={styles.buttonRow}>
            <AppButton label="Money In" icon="arrow-down-left" onPress={() => { setMoneyType('in'); setMoneyCategory('other-cash-in'); setError(''); }} style={styles.moneyActionIn} testID="money-in" />
            <AppButton label="Money Out" icon="arrow-up-right" secondary onPress={() => { setMoneyType('out'); setMoneyCategory('other-cash-out'); setError(''); }} style={[styles.moneyActionOut, { borderColor: colors.border }]} testID="money-out" />
          </View>
          {moneyType ? (
            <Card style={styles.formCard}>
              <Text style={[styles.recordTitle, { color: colors.foreground }]}>{moneyType === 'in' ? 'Record cash in' : 'Record cash out'}</Text>
              <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>{moneyType === 'in' ? 'Cash received' : 'Cash removed'}</Text>
              <View style={styles.categoryOptions}>
                {categoryOptions.map((category) => (
                  <Pressable key={category} accessibilityRole="button" accessibilityState={{ selected: moneyCategory === category }} onPress={() => setMoneyCategory(category)} style={[styles.categoryOption, { borderColor: moneyCategory === category ? colors.primary : colors.border, backgroundColor: moneyCategory === category ? colors.secondary : colors.card }]}>
                    <Text style={[styles.categoryOptionText, { color: moneyCategory === category ? colors.primary : colors.foreground }]}>{cashMovementLabel(category)}</Text>
                  </Pressable>
                ))}
              </View>
              <Field label="Amount" value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad" testID="money-amount" />
              <Field label="Description or reason" value={reason} onChangeText={setReason} placeholder={moneyType === 'in' ? 'e.g. opening till float' : 'e.g. supplier payment'} testID="money-reason" />
              {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
              <View style={styles.buttonRow}>
                <AppButton label="Cancel" secondary onPress={() => { setMoneyType(null); setError(''); setAmount(''); setReason(''); }} style={{ flex: 1 }} />
                <AppButton label="Save movement" icon="check" onPress={addMovement} style={{ flex: 1 }} />
              </View>
            </Card>
          ) : null}
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Cash received</Text>
          {cashSummary.ledger.filter((tx) => tx.type === 'in').length ? cashSummary.ledger.filter((tx) => tx.type === 'in').map((tx) => (
            <Card key={String(tx.id)} style={styles.transactionCard}>
              <View style={[styles.recordIcon, { backgroundColor: colors.secondary }]}><Feather name="arrow-down-left" size={16} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.recordTitle, { color: colors.foreground }]}>{cashMovementLabel(tx.category)}</Text>
                <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>{tx.reason} · {new Date(tx.date).toLocaleString()}</Text>
              </View>
              <Text style={[styles.recordBalance, { color: colors.primary }]}>+{money(tx.amount)}</Text>
            </Card>
          )) : <Card><EmptyState icon="arrow-down-left" title="No cash received yet" detail="Cash sales, repayments and cash-in transactions will appear here." /></Card>}
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Cash removed</Text>
          {cashSummary.ledger.filter((tx) => tx.type === 'out').length ? cashSummary.ledger.filter((tx) => tx.type === 'out').map((tx) => (
            <Card key={String(tx.id)} style={styles.transactionCard}>
              <View style={[styles.recordIcon, { backgroundColor: '#ffeff0' }]}><Feather name="arrow-up-right" size={16} color={colors.destructive} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.recordTitle, { color: colors.foreground }]}>{cashMovementLabel(tx.category)}</Text>
                <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>{tx.reason} · {new Date(tx.date).toLocaleString()}</Text>
              </View>
              <Text style={[styles.recordBalance, { color: colors.destructive }]}>−{money(tx.amount)}</Text>
            </Card>
          )) : <Card><EmptyState icon="arrow-up-right" title="No cash removed yet" detail="Change settlements and withdrawals will appear here." /></Card>}
        </>
      ) : section === 'credit' ? (
        <>
          <Card style={styles.balanceSummaryCard}>
            <View><Text style={[styles.drawerLabel, { color: colors.mutedForeground }]}>OUTSTANDING CREDIT</Text><Text style={[styles.drawerAmount, { color: colors.foreground }]}>{money(creditBalance)}</Text></View>
            <View style={[styles.customerCount, { backgroundColor: colors.secondary }]}><Feather name="users" size={16} color={colors.primary} /><Text style={[styles.customerCountText, { color: colors.primary }]}>{customerCount} owing</Text></View>
          </Card>
          <Card style={styles.infoCard}>
            <Feather name="book-open" size={18} color={colors.accentForeground} />
            <Text style={[styles.infoText, { color: colors.accentForeground }]}>Partial payments are recorded individually and added to cash.</Text>
          </Card>
          {state.credits.length ? state.credits.map((credit) => {
            const remaining = Math.max(0, credit.original - credit.paid);
            return (
              <ActivityRecord
                key={String(credit.id)}
                title={credit.customer}
                detail={`${credit.items || 'Credit sale'} · ${new Date(credit.date).toLocaleDateString()}`}
                balance={remaining}
                original={credit.original}
                paid={credit.paid}
                payments={credit.payments}
                accent={colors.accentForeground}
                actionLabel="Collect payment"
                onAction={(value) => settleCredit(credit.id, value)}
                formVisible={activeRecord === `credit:${credit.id}`}
                onToggleForm={() => { setActiveRecord(activeRecord === `credit:${credit.id}` ? null : `credit:${credit.id}`); setSettlementError(''); }}
                onSave={(value) => settleCredit(credit.id, value)}
                maxAmount={remaining}
              />
            );
          }) : <Card><EmptyState icon="book-open" title="No credit records" detail="Customer balances from credit sales will appear here." /></Card>}
        </>
      ) : (
        <>
          <Card style={styles.balanceSummaryCard}>
            <View><Text style={[styles.drawerLabel, { color: colors.mutedForeground }]}>OUTSTANDING CHANGE</Text><Text style={[styles.drawerAmount, { color: colors.foreground }]}>{money(changeBalance)}</Text></View>
            <View style={[styles.customerCount, { backgroundColor: '#ffeff0' }]}><Feather name="users" size={16} color={colors.destructive} /><Text style={[styles.customerCountText, { color: colors.destructive }]}>{changeCustomerCount} awaiting</Text></View>
          </Card>
          <Card style={styles.infoCard}>
            <Feather name="corner-up-left" size={18} color={colors.accentForeground} />
            <Text style={[styles.infoText, { color: colors.accentForeground }]}>Record change you could not provide, then settle it when the customer returns.</Text>
          </Card>
          {state.changeOwed.length ? state.changeOwed.map((record) => {
            const remaining = Math.max(0, record.original - record.paid);
            const sale = state.sales.find((item) => item.method === 'Cash' && new Date(item.date).getTime() === new Date(record.date).getTime());
            const saleDetail = sale ? `Sale ${sale.items.map((item) => `${item.name} ×${item.quantity}`).join(', ')} · ${money(sale.amount)}` : 'Original sale details are not available in this older record';
            return (
              <ActivityRecord
                key={String(record.id)}
                title={record.customer}
                detail={`${saleDetail} · ${new Date(record.date).toLocaleString()}`}
                balance={remaining}
                original={record.original}
                paid={record.paid}
                payments={record.payments}
                paymentDirection="out"
                accent={colors.accentForeground}
                actionLabel="Settle change"
                onAction={(value) => settleChange(record.id, value)}
                formVisible={activeRecord === `change:${record.id}`}
                onToggleForm={() => { setActiveRecord(activeRecord === `change:${record.id}` ? null : `change:${record.id}`); setSettlementError(''); }}
                onSave={(value) => settleChange(record.id, value)}
                maxAmount={remaining}
                paymentLimit={Math.min(remaining, Math.max(0, cashBalance))}
              />
            );
          }) : <Card><EmptyState icon="corner-up-left" title="Nothing waiting" detail="Change owed to customers will appear here." /></Card>}
          {settlementError ? <Text style={[styles.error, { color: colors.destructive }]}>{settlementError}</Text> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: 14, gap: 4 },
  segmentButton: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontFamily: 'DMSans_600SemiBold', fontSize: 12 },
  drawerCard: { gap: 7, padding: 18 },
  drawerLabel: { fontFamily: 'DMSans_700Bold', fontSize: 10, letterSpacing: 0.8 },
  drawerAmount: { fontFamily: 'DMSans_700Bold', fontSize: 31, letterSpacing: -1 },
  moneySummary: { flexDirection: 'row', gap: 24, alignItems: 'flex-end', marginTop: 5, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#d6e2da' },
  summaryAmount: { fontFamily: 'DMSans_700Bold', fontSize: 13, marginTop: 3 },
  categoryOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  categoryOption: { minHeight: 34, paddingHorizontal: 10, paddingVertical: 6, justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  categoryOptionText: { fontFamily: 'DMSans_500Medium', fontSize: 10 },
  balanceSummaryCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 17 },
  customerCount: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, borderRadius: 17 },
  customerCountText: { fontFamily: 'DMSans_600SemiBold', fontSize: 11 },
  buttonRow: { flexDirection: 'row', gap: 10 },
  moneyActionIn: { flex: 1, minHeight: 54, borderRadius: 16 },
  moneyActionOut: { flex: 1, minHeight: 54, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  formCard: { gap: 14 },
  sectionTitle: { fontFamily: 'DMSans_700Bold', fontSize: 16, marginTop: 5 },
  transactionCard: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingHorizontal: 12 },
  recordCard: { padding: 14, gap: 11 },
  recordTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  balanceBreakdown: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingTop: 9, borderTopWidth: StyleSheet.hairlineWidth },
  breakdownText: { fontFamily: 'DMSans_500Medium', fontSize: 10 },
  paymentHistory: { gap: 5 },
  historyTitle: { fontFamily: 'DMSans_600SemiBold', fontSize: 11 },
  paymentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  paymentAmount: { fontFamily: 'DMSans_600SemiBold', fontSize: 11 },
  recordIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  recordTitle: { fontFamily: 'DMSans_700Bold', fontSize: 13 },
  recordDetail: { fontFamily: 'DMSans_400Regular', fontSize: 10, marginTop: 3 },
  recordBalance: { fontFamily: 'DMSans_700Bold', fontSize: 14 },
  collectButton: { minHeight: 44, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 7 },
  collectText: { fontFamily: 'DMSans_700Bold', fontSize: 12 },
  settleForm: { gap: 11 },
  error: { fontFamily: 'DMSans_500Medium', fontSize: 12 },
  infoCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fbedce' },
  infoText: { fontFamily: 'DMSans_500Medium', fontSize: 12, lineHeight: 18, flex: 1 },
});
