import type {
  CashMovementCategory,
  PosCashTransaction,
  PosState,
} from '@workspace/api-zod';

export type CashMovement = PosCashTransaction & { category: CashMovementCategory };

function timestamp(value: string) {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

function localDay(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function inferCategory(transaction: PosCashTransaction): CashMovementCategory {
  if (transaction.category) return transaction.category;
  const reason = transaction.reason.toLowerCase();
  if (reason.startsWith('credit collected')) return 'credit-repayment';
  if (reason.startsWith('change repaid') || reason.startsWith('change settled')) return 'change-settlement';
  if (reason.includes('opening float')) return 'opening-float';
  if (transaction.type === 'in') return 'other-cash-in';
  if (reason.includes('personal') || reason.includes('owner draw')) return 'personal-withdrawal';
  if (reason.includes('expense') || reason.includes('supplier') || reason.includes('rent') || reason.includes('utility')) return 'shop-expense';
  return 'other-cash-out';
}

function stablePaymentId(id: string | number | undefined, index: number, date: string, amount: number) {
  return String(id ?? `legacy-${index}-${date}-${amount}`);
}

/**
 * Builds the cash ledger shown to operators. New linked entries are authoritative;
 * older sales and repayments are included only if no matching cash entry was stored.
 */
export function getCashLedger(state: PosState): CashMovement[] {
  const ledger: CashMovement[] = state.cashTx.map((transaction) => ({
    ...transaction,
    category: inferCategory(transaction),
  }));
  const consumedLegacyMatches = new Set<string>();
  const hasSource = (sourceId: string, id?: string | number) => ledger.some((item) =>
    item.sourceId === sourceId || (id !== undefined && String(item.id) === String(id)),
  );
  const legacyMatch = (
    type: 'in' | 'out',
    amount: number,
    date: string,
    reason: string,
    category: CashMovementCategory,
  ) => ledger.find((item) =>
    !consumedLegacyMatches.has(String(item.id)) &&
    item.type === type && item.amount === amount &&
    timestamp(item.date) === timestamp(date) &&
    (item.category === category || item.reason === reason),
  );

  const matchedLegacyChanges = new Set<string>();
  for (const sale of state.sales) {
    if (sale.method !== 'Cash' || hasSource(`sale:${sale.id}`)) continue;

    // Before linked sale entries existed, the sale retained only the amount paid
    // toward the sale total. Old change records share the sale timestamp, so use
    // that relationship where it is unambiguous to restore the cash initially held.
    let legacyOwedChange = 0;
    if (sale.paidAmount >= sale.amount) {
      const matchingChange = state.changeOwed.find((record) =>
        !matchedLegacyChanges.has(String(record.id)) &&
        timestamp(record.date) === timestamp(sale.date) && record.original > 0,
      );
      if (matchingChange) {
        matchedLegacyChanges.add(String(matchingChange.id));
        legacyOwedChange = matchingChange.original;
      }
    }

    ledger.push({
      id: `legacy-sale:${sale.id}`,
      type: 'in',
      amount: sale.paidAmount + legacyOwedChange,
      reason: `Cash sale · ${sale.items.map((item) => `${item.name} ×${item.quantity}`).join(', ') || 'Sale items unavailable'}`,
      date: sale.date,
      category: 'cash-sale',
      sourceId: `sale:${sale.id}`,
    });
  }

  for (const credit of state.credits) {
    credit.payments.forEach((payment, index) => {
      const paymentId = stablePaymentId(payment.id, index, payment.date, payment.amount);
      const sourceId = `credit:${credit.id}:payment:${paymentId}`;
      if (hasSource(sourceId, payment.id)) return;
      const reason = `Credit collected · ${credit.customer}`;
      const existing = legacyMatch('in', payment.amount, payment.date, reason, 'credit-repayment');
      if (existing) {
        consumedLegacyMatches.add(String(existing.id));
        return;
      }
      ledger.push({
        id: `legacy-${sourceId}`,
        type: 'in',
        amount: payment.amount,
        reason,
        date: payment.date,
        category: 'credit-repayment',
        sourceId,
      });
    });
  }

  for (const record of state.changeOwed) {
    record.payments.forEach((payment, index) => {
      const paymentId = stablePaymentId(payment.id, index, payment.date, payment.amount);
      const sourceId = `change:${record.id}:payment:${paymentId}`;
      if (hasSource(sourceId, payment.id)) return;
      const reason = `Change repaid · ${record.customer}`;
      const existing = legacyMatch('out', payment.amount, payment.date, reason, 'change-settlement');
      if (existing) {
        consumedLegacyMatches.add(String(existing.id));
        return;
      }
      ledger.push({
        id: `legacy-${sourceId}`,
        type: 'out',
        amount: payment.amount,
        reason,
        date: payment.date,
        category: 'change-settlement',
        sourceId,
      });
    });
  }

  return ledger.sort((left, right) => timestamp(right.date) - timestamp(left.date));
}

export function getCashBalance(state: PosState) {
  return getCashLedger(state).reduce((balance, movement) =>
    balance + (movement.type === 'in' ? movement.amount : -movement.amount), 0,
  );
}

export function getCashSummary(state: PosState, date = new Date()) {
  const today = localDay(date);
  const ledger = getCashLedger(state);
  const todayEntries = ledger.filter((item) => localDay(item.date) === today);
  return {
    balance: ledger.reduce((sum, item) => sum + (item.type === 'in' ? item.amount : -item.amount), 0),
    todayIn: todayEntries.filter((item) => item.type === 'in').reduce((sum, item) => sum + item.amount, 0),
    todayOut: todayEntries.filter((item) => item.type === 'out').reduce((sum, item) => sum + item.amount, 0),
    openingFloat: ledger.filter((item) => item.category === 'opening-float').reduce((sum, item) => sum + item.amount, 0),
    ledger,
  };
}

export function outstandingCredit(state: PosState) {
  return state.credits.reduce((sum, item) => sum + Math.max(0, item.original - item.paid), 0);
}

export function outstandingChange(state: PosState) {
  return state.changeOwed.reduce((sum, item) => sum + Math.max(0, item.original - item.paid), 0);
}

export function cashMovementLabel(category: CashMovementCategory) {
  const labels: Record<CashMovementCategory, string> = {
    'cash-sale': 'Cash sale',
    'credit-repayment': 'Credit repayment',
    'change-settlement': 'Change settlement',
    'opening-float': 'Opening float',
    'additional-float': 'Additional float',
    'other-cash-in': 'Other cash received',
    'personal-withdrawal': 'Personal withdrawal',
    'shop-expense': 'Shop expense',
    'other-cash-out': 'Other cash withdrawal',
  };
  return labels[category];
}
