export type PosRecordId = number | string;

export interface PosShopProfile {
  fullName: string;
  shopName: string;
  phone: string;
  updatedAt?: string;
}

export interface PosProduct {
  id: PosRecordId;
  name: string;
  category: string;
  price: number;
  cost: number;
  stock: number;
  updatedAt?: string;
}

export interface PosSaleItem {
  productId: PosRecordId;
  name: string;
  quantity: number;
}

export interface PosSale {
  id: PosRecordId;
  items: PosSaleItem[];
  amount: number;
  paidAmount: number;
  profit: number;
  method: "Cash" | "Credit" | "Mobile Money";
  date: string;
}

export interface PosPayment {
  id?: PosRecordId;
  amount: number;
  date: string;
}

export interface PosCredit {
  id: PosRecordId;
  customer: string;
  phone: string;
  original: number;
  paid: number;
  items: string;
  date: string;
  payments: PosPayment[];
  updatedAt?: string;
}

export interface PosChangeOwed {
  id: PosRecordId;
  customer: string;
  phone: string;
  original: number;
  paid: number;
  date: string;
  payments: PosPayment[];
  updatedAt?: string;
}

export interface PosCashTransaction {
  id: PosRecordId;
  type: "in" | "out";
  amount: number;
  reason: string;
  date: string;
  category?: CashMovementCategory;
  sourceId?: string;
}

export type CashMovementCategory =
  | "cash-sale"
  | "credit-repayment"
  | "change-settlement"
  | "opening-float"
  | "additional-float"
  | "other-cash-in"
  | "personal-withdrawal"
  | "shop-expense"
  | "other-cash-out";

export interface PosState {
  profile: PosShopProfile;
  products: PosProduct[];
  sales: PosSale[];
  credits: PosCredit[];
  changeOwed: PosChangeOwed[];
  cashTx: PosCashTransaction[];
}

export const EMPTY_POS_STATE: PosState = {
  profile: { fullName: "", shopName: "", phone: "" },
  products: [],
  sales: [],
  credits: [],
  changeOwed: [],
  cashTx: [],
};

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "undefined";
}

function same(left: unknown, right: unknown): boolean {
  return canonical(left) === canonical(right);
}

export function equalPosState(left: PosState, right: PosState): boolean {
  return same(left, right);
}

function keyOf(id: PosRecordId): string {
  return String(id);
}

function recordTime(value: { updatedAt?: string; date?: string }): string {
  return value.updatedAt ?? value.date ?? "";
}

function chooseLatest<T extends { updatedAt?: string; date?: string }>(
  local: T,
  remote: T,
): T {
  return recordTime(local) >= recordTime(remote) ? local : remote;
}

function mergeMutableRecords<T extends { id: PosRecordId; updatedAt?: string; date?: string }>(
  base: T[],
  local: T[],
  remote: T[],
  label: string,
  conflicts: string[],
): T[] {
  const baseById = new Map(base.map((item) => [keyOf(item.id), item]));
  const localById = new Map(local.map((item) => [keyOf(item.id), item]));
  const remoteById = new Map(remote.map((item) => [keyOf(item.id), item]));
  const result: T[] = [];
  const ids = new Set([...baseById.keys(), ...localById.keys(), ...remoteById.keys()]);

  for (const id of ids) {
    const before = baseById.get(id);
    const left = localById.get(id);
    const right = remoteById.get(id);

    if (!left && !right) continue;
    if (!left && right) {
      if (before && !same(before, right)) {
        conflicts.push(`${label}:${id}`);
        result.push(right);
      } else if (!before) {
        result.push(right);
      }
      continue;
    }
    if (left && !right) {
      if (before && !same(before, left)) {
        conflicts.push(`${label}:${id}`);
        result.push(left);
      } else if (!before) {
        result.push(left);
      }
      continue;
    }
    if (!left || !right) continue;

    const localChanged = before ? !same(before, left) : true;
    const remoteChanged = before ? !same(before, right) : true;
    if (localChanged && remoteChanged && !same(left, right)) {
      conflicts.push(`${label}:${id}`);
      result.push(chooseLatest(left, right));
    } else if (localChanged) {
      result.push(left);
    } else {
      result.push(right);
    }
  }

  return result;
}

function mergeAppendOnly<T extends { id: PosRecordId }>(
  local: T[],
  remote: T[],
  label: string,
  conflicts: string[],
): T[] {
  const byId = new Map(remote.map((item) => [keyOf(item.id), item]));
  for (const item of local) {
    const key = keyOf(item.id);
    const existing = byId.get(key);
    if (!existing) byId.set(key, item);
    else if (!same(existing, item)) conflicts.push(`${label}:${key}`);
  }
  return [...byId.values()];
}

function mergePayments(local: PosPayment[], remote: PosPayment[]): PosPayment[] {
  const byId = new Map<string, PosPayment>();
  const add = (items: PosPayment[]) => {
    items.forEach((payment, index) => {
      const id = payment.id == null
        ? `legacy-${index}-${payment.date}-${payment.amount}`
        : keyOf(payment.id);
      if (!byId.has(id)) byId.set(id, { ...payment, id });
    });
  };
  add(remote);
  add(local);
  return [...byId.values()];
}

function mergeBalances<T extends { id: PosRecordId; payments: PosPayment[]; paid: number; original: number }>(
  base: T[],
  local: T[],
  remote: T[],
  label: string,
  conflicts: string[],
): T[] {
  const merged = mergeMutableRecords(base, local, remote, label, conflicts);
  const localById = new Map(local.map((item) => [keyOf(item.id), item]));
  const remoteById = new Map(remote.map((item) => [keyOf(item.id), item]));

  return merged.map((record) => {
    const left = localById.get(keyOf(record.id));
    const right = remoteById.get(keyOf(record.id));
    if (!left || !right) return record;
    const payments = mergePayments(left.payments ?? [], right.payments ?? []);
    const recordedTotal = payments.reduce((sum, payment) => sum + payment.amount, 0);
    return {
      ...record,
      payments,
      paid: Math.min(
        record.original,
        Math.max(left.paid, right.paid, recordedTotal),
      ),
    };
  });
}

export function mergePosStates(
  base: PosState,
  local: PosState,
  remote: PosState,
): { state: PosState; conflicts: string[] } {
  const conflicts: string[] = [];
  const localProfileChanged = !same(base.profile, local.profile);
  const remoteProfileChanged = !same(base.profile, remote.profile);
  let profile = remote.profile;

  if (localProfileChanged && remoteProfileChanged && !same(local.profile, remote.profile)) {
    conflicts.push("profile");
    profile = chooseLatest(local.profile, remote.profile);
  } else if (localProfileChanged) {
    profile = local.profile;
  }

  return {
    state: {
      profile,
      products: mergeMutableRecords(base.products, local.products, remote.products, "product", conflicts),
      sales: mergeAppendOnly(local.sales, remote.sales, "sale", conflicts),
      credits: mergeBalances(base.credits, local.credits, remote.credits, "credit", conflicts),
      changeOwed: mergeBalances(base.changeOwed, local.changeOwed, remote.changeOwed, "change", conflicts),
      cashTx: mergeMutableRecords(base.cashTx, local.cashTx, remote.cashTx, "cash", conflicts),
    },
    conflicts: [...new Set(conflicts)],
  };
}

export function hasShopData(state: PosState): boolean {
  return (
    state.products.length > 0 ||
    state.sales.length > 0 ||
    state.credits.length > 0 ||
    state.changeOwed.length > 0 ||
    state.cashTx.length > 0 ||
    Boolean(state.profile.shopName || state.profile.phone)
  );
}

export function makeRecordId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export function normalizeLegacyPayments(state: PosState): PosState {
  const normalize = <T extends { payments: PosPayment[] }>(records: T[]) =>
    records.map((record) => ({
      ...record,
      payments: record.payments.map((payment, index) => ({
        ...payment,
        id: payment.id ?? `legacy-${index}-${payment.date}-${payment.amount}`,
      })),
    }));

  return {
    ...state,
    credits: normalize(state.credits),
    changeOwed: normalize(state.changeOwed),
  };
}
