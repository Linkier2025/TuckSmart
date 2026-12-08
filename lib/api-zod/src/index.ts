export * from "./generated/api";
export * from "./generated/types";
export {
  EMPTY_POS_STATE,
  equalPosState,
  hasShopData,
  makeRecordId,
  mergePosStates,
  normalizeLegacyPayments,
} from "./pos-domain";
export type {
  PosState,
  PosShopProfile,
  PosProduct,
  PosSale,
  PosSaleItem,
  PosPayment,
  PosCredit,
  PosChangeOwed,
  PosCashTransaction,
  CashMovementCategory,
} from "./pos-domain";
