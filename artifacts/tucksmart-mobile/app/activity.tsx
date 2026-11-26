import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { AppButton, Card, EmptyState, Field, Screen, ScreenTitle, SyncBanner, money } from '@/components/PosUi';
import { makeRecordId } from '@workspace/api-zod';
import { usePosData } from '@/src/PosDataContext';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
}) {
  const colors = useColors();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const submit = () => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return setError('Enter an amount greater than zero.');
    if (value > balance) return setError(`Enter ${money(balance)} or less.`);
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
      {maxAmount !== undefined ? (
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
            placeholder={`Up to ${money(balance)}`}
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
  const [balance, setBalance] = useState(0);

  useEffect(() => {
    if (params.section === 'money' || params.section === 'credit' || params.section === 'change') {
      setSection(params.section);
    }
  }, [params.section]);

  const today = new Date().toISOString().slice(0, 10);
  const cashSales = state.sales
    .filter((sale) => sale.method === 'Cash' && sale.date.slice(0, 10) === today)
    .reduce((sum, sale) => sum + sale.paidAmount, 0);
  const cashBalance = state.cashTx.reduce((sum, item) => sum + (item.type === 'in' ? item.amount : -item.amount), 0) + cashSales;
  const todayIn = state.cashTx.filter((item) => item.date.slice(0, 10) === today && item.type === 'in').reduce((sum, item) => sum + item.amount, 0);
  const todayOut = state.cashTx.filter((item) => item.date.slice(0, 10) === today && item.type === 'out').reduce((sum, item) => sum + item.amount, 0);

  const addMovement = () => {
    const value = Number(amount);
    if (!moneyType || !Number.isFinite(value) || value <= 0) return setError('Enter an amount greater than zero.');
    if (!reason.trim()) return setError('Add a short reason for this cash movement.');
    if (moneyType === 'out' && value > cashBalance) return setError(`Only ${money(cashBalance)} is in the drawer.`);
    const date = new Date().toISOString();
    setState((current) => ({
      ...current,
      cashTx: [{
        id: makeRecordId(),
        type: moneyType,
        amount: value,
        reason: reason.trim(),
        date,
      }, ...current.cashTx],
    }));
    setAmount('');
    setReason('');
    setError('');
    setMoneyType(null);
  };

  const settleCredit = (creditId: string | number, paymentAmount: number) => {
    const date = new Date().toISOString();
    const payment = { id: makeRecordId(), amount: paymentAmount, date };
    const credit = state.credits.find((item) => item.id === creditId);
    if (!credit) return;
    setState((current) => ({
      ...current,
      credits: current.credits.map((item) => item.id === creditId
        ? { ...item, paid: Math.min(item.original, item.paid + paymentAmount), payments: [...item.payments, payment], updatedAt: date }
        : item),
      cashTx: [{
        id: makeRecordId(),
        type: 'in',
        amount: paymentAmount,
        reason: `Credit collected · ${credit.customer}`,
        date,
      }, ...current.cashTx],
    }));
    setActiveRecord(null);
  };

  const settleChange = (recordId: string | number, paymentAmount: number) => {
    const date = new Date().toISOString();
    const payment = { id: makeRecordId(), amount: paymentAmount, date };
    const record = state.changeOwed.find((item) => item.id === recordId);
    if (!record) return;
    setState((current) => ({
      ...current,
      changeOwed: current.changeOwed.map((item) => item.id === recordId
        ? { ...item, paid: Math.min(item.original, item.paid + paymentAmount), payments: [...item.payments, payment], updatedAt: date }
        : item),
      cashTx: [{
        id: makeRecordId(),
        type: 'out',
        amount: paymentAmount,
        reason: `Change repaid · ${record.customer}`,
        date,
      }, ...current.cashTx],
    }));
    setActiveRecord(null);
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
            onPress={() => { setSection(value); router.setParams({ section: value }); }}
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
                <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>Today in</Text>
                <Text style={[styles.summaryAmount, { color: colors.primary }]}>{money(todayIn)}</Text>
              </View>
              <View>
                <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>Today out</Text>
                <Text style={[styles.summaryAmount, { color: colors.destructive }]}>{money(todayOut)}</Text>
              </View>
              <Text style={[styles.moneyHint, { color: colors.mutedForeground }]}>Cash sales included</Text>
            </View>
          </Card>
          <View style={styles.buttonRow}>
            <AppButton label="Money in" icon="arrow-down-left" onPress={() => { setMoneyType('in'); setError(''); }} style={{ flex: 1 }} />
            <AppButton label="Money out" icon="arrow-up-right" secondary onPress={() => { setMoneyType('out'); setError(''); }} style={{ flex: 1 }} />
          </View>
          {moneyType ? (
            <Card style={styles.formCard}>
              <Text style={[styles.recordTitle, { color: colors.foreground }]}>{moneyType === 'in' ? 'Record cash in' : 'Record cash out'}</Text>
              <Field label="Amount" value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad" testID="money-amount" />
              <Field label="Reason" value={reason} onChangeText={setReason} placeholder={moneyType === 'in' ? 'Opening float' : 'Supplier payment'} testID="money-reason" />
              {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
              <View style={styles.buttonRow}>
                <AppButton label="Cancel" secondary onPress={() => { setMoneyType(null); setError(''); }} style={{ flex: 1 }} />
                <AppButton label="Save movement" icon="check" onPress={addMovement} style={{ flex: 1 }} />
              </View>
            </Card>
          ) : null}
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Transaction history</Text>
          {state.cashTx.length ? state.cashTx.map((tx) => (
            <Card key={String(tx.id)} style={styles.transactionCard}>
              <View style={[styles.recordIcon, { backgroundColor: tx.type === 'in' ? colors.secondary : colors.accent }]}>
                <Feather name={tx.type === 'in' ? 'arrow-down-left' : 'arrow-up-right'} size={16} color={tx.type === 'in' ? colors.primary : colors.accentForeground} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.recordTitle, { color: colors.foreground }]}>{tx.reason}</Text>
                <Text style={[styles.recordDetail, { color: colors.mutedForeground }]}>{new Date(tx.date).toLocaleDateString()} · Money {tx.type}</Text>
              </View>
              <Text style={[styles.recordBalance, { color: tx.type === 'in' ? colors.primary : colors.destructive }]}>
                {tx.type === 'in' ? '+' : '−'}{money(tx.amount)}
              </Text>
            </Card>
          )) : (
            <Card><EmptyState icon="briefcase" title="No drawer movements" detail="Your cash in and out will appear here." /></Card>
          )}
        </>
      ) : section === 'credit' ? (
        <>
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
                accent={colors.accentForeground}
                actionLabel="Collect payment"
                onAction={(value) => settleCredit(credit.id, value)}
                formVisible={activeRecord === `credit:${credit.id}`}
                onToggleForm={() => { setActiveRecord(activeRecord === `credit:${credit.id}` ? null : `credit:${credit.id}`); setBalance(remaining); }}
                onSave={(value) => settleCredit(credit.id, value)}
                maxAmount={remaining}
              />
            );
          }) : <Card><EmptyState icon="book-open" title="No credit records" detail="Customer balances from credit sales will appear here." /></Card>}
        </>
      ) : (
        <>
          <Card style={styles.infoCard}>
            <Feather name="corner-up-left" size={18} color={colors.accentForeground} />
            <Text style={[styles.infoText, { color: colors.accentForeground }]}>Record change you could not provide, then settle it when the customer returns.</Text>
          </Card>
          {state.changeOwed.length ? state.changeOwed.map((record) => {
            const remaining = Math.max(0, record.original - record.paid);
            return (
              <ActivityRecord
                key={String(record.id)}
                title={record.customer}
                detail={`Original ${money(record.original)} · ${new Date(record.date).toLocaleDateString()}`}
                balance={remaining}
                accent={colors.accentForeground}
                actionLabel="Settle change"
                onAction={(value) => settleChange(record.id, value)}
                formVisible={activeRecord === `change:${record.id}`}
                onToggleForm={() => { setActiveRecord(activeRecord === `change:${record.id}` ? null : `change:${record.id}`); setBalance(remaining); }}
                onSave={(value) => settleChange(record.id, value)}
                maxAmount={remaining}
              />
            );
          }) : <Card><EmptyState icon="corner-up-left" title="Nothing waiting" detail="Change owed to customers will appear here." /></Card>}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: 14, gap: 4 },
  segmentButton: { flex: 1, minHeight: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontFamily: 'DMSans_600SemiBold', fontSize: 12 },
  drawerCard: { gap: 7, padding: 18 },
  drawerLabel: { fontFamily: 'DMSans_700Bold', fontSize: 10, letterSpacing: 0.8 },
  drawerAmount: { fontFamily: 'DMSans_700Bold', fontSize: 31, letterSpacing: -1 },
  moneySummary: { flexDirection: 'row', gap: 24, alignItems: 'flex-end', marginTop: 5, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#d6e2da' },
  summaryAmount: { fontFamily: 'DMSans_700Bold', fontSize: 13, marginTop: 3 },
  moneyHint: { fontFamily: 'DMSans_400Regular', fontSize: 10, marginLeft: 'auto', textAlign: 'right', flex: 1 },
  buttonRow: { flexDirection: 'row', gap: 9 },
  formCard: { gap: 14 },
  sectionTitle: { fontFamily: 'DMSans_700Bold', fontSize: 16, marginTop: 5 },
  transactionCard: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingHorizontal: 12 },
  recordCard: { padding: 14, gap: 11 },
  recordTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  recordIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  recordTitle: { fontFamily: 'DMSans_700Bold', fontSize: 13 },
  recordDetail: { fontFamily: 'DMSans_400Regular', fontSize: 10, marginTop: 3 },
  recordBalance: { fontFamily: 'DMSans_700Bold', fontSize: 14 },
  collectButton: { minHeight: 39, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 7 },
  collectText: { fontFamily: 'DMSans_700Bold', fontSize: 12 },
  settleForm: { gap: 11 },
  error: { fontFamily: 'DMSans_500Medium', fontSize: 12 },
  infoCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fbedce' },
  infoText: { fontFamily: 'DMSans_500Medium', fontSize: 12, lineHeight: 18, flex: 1 },
});
