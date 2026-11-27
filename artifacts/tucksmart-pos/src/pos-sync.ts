import { getGetShopStateQueryKey, useGetShopState, useSyncShopState } from '@workspace/api-client-react';
import {
  EMPTY_POS_STATE,
  equalPosState,
  hasShopData,
  makeRecordId,
  normalizeLegacyPayments,
  type PosState,
  type ShopSyncRequest,
} from '@workspace/api-zod';
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

type QueueItem = Omit<ShopSyncRequest, 'baseState' | 'state'> & {
  baseState: PosState;
  state: PosState;
  attempted: boolean;
};
type SyncBase = { revision: number; state: PosState };
export type BrowserSyncStatus = 'loading' | 'saved' | 'offline' | 'pending' | 'syncing' | 'failed';

function decodePosState(value: unknown): PosState {
  return normalizeLegacyPayments(JSON.parse(JSON.stringify(value)) as PosState);
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function readLegacyValue<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function legacyBrowserState(): PosState {
  const empty = EMPTY_POS_STATE;
  const profile = readLegacyValue<PosState['profile'] & { password?: string }>('ts_profile', empty.profile);
  const safeProfile = profile.shopName === 'Mbare Corner Tuckshop'
    ? empty.profile
    : {
        fullName: profile.fullName ?? '',
        shopName: profile.shopName ?? '',
        phone: profile.phone ?? '',
      };

  return normalizeLegacyPayments({
    profile: safeProfile,
    products: readLegacyValue('ts_products_v2', empty.products),
    sales: readLegacyValue('ts_sales_v2', empty.sales),
    credits: readLegacyValue('ts_credits_v2', empty.credits),
    changeOwed: readLegacyValue('ts_change_v2', empty.changeOwed),
    cashTx: readLegacyValue('ts_cash_v2', empty.cashTx),
  });
}

export function useShopSync(
  ownerId: string,
  state: PosState,
  setState: Dispatch<SetStateAction<PosState>>,
) {
  const stateKey = `ts_data_${ownerId}`;
  const baseKey = `ts_sync_base_${ownerId}`;
  const queueKey = `ts_sync_queue_${ownerId}`;
  const importKey = `ts_browser_imported_${ownerId}`;
  const query = useGetShopState({
    query: {
      queryKey: getGetShopStateQueryKey(),
      enabled: Boolean(ownerId),
      retry: false,
      refetchInterval: 30_000,
      refetchOnWindowFocus: true,
    },
  });
  const mutation = useSyncShopState();
  const [queue, setQueue] = useState<QueueItem[]>(() => readJson(queueKey, []));
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [retryNonce, setRetryNonce] = useState(0);
  const [serverHydrated, setServerHydrated] = useState(false);
  const baseRef = useRef<SyncBase>(readJson(baseKey, { revision: 0, state: EMPTY_POS_STATE }));
  const queueRef = useRef(queue);
  const stateRef = useRef(state);
  const initializedRef = useRef(false);
  const sendingRef = useRef(false);
  const remoteRevisionRef = useRef(-1);

  queueRef.current = queue;
  stateRef.current = state;

  const saveQueue = useCallback((next: QueueItem[]) => {
    queueRef.current = next;
    setQueue(next);
    localStorage.setItem(queueKey, JSON.stringify(next));
  }, [queueKey]);

  const enqueue = useCallback((nextState: PosState, importIfEmpty = false, explicitBase?: SyncBase) => {
    const normalized = normalizeLegacyPayments(nextState);
    const currentQueue = queueRef.current;
    const tail = currentQueue.at(-1);
    if (tail && equalPosState(tail.state, normalized)) return;
    if (!tail && !importIfEmpty && equalPosState(baseRef.current.state, normalized)) return;

    const canReplace = Boolean(tail && !tail.attempted);
    const base = explicitBase
      ?? (canReplace && tail
        ? { revision: tail.baseRevision, state: tail.baseState }
        : tail
          ? { revision: tail.baseRevision + 1, state: tail.state }
          : baseRef.current);
    const item: QueueItem = {
      operationId: makeRecordId(),
      baseRevision: base.revision,
      baseState: base.state,
      state: normalized,
      importIfEmpty,
      attempted: false,
    };
    saveQueue(canReplace ? [...currentQueue.slice(0, -1), item] : [...currentQueue, item]);
    setError('');
  }, [saveQueue]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      setError('');
      setRetryNonce((value) => value + 1);
      void query.refetch();
    };
    const onOffline = () => setOnline(false);
    const onFocus = () => {
      if (navigator.onLine) {
        setOnline(true);
        setRetryNonce((value) => value + 1);
        void query.refetch();
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', onFocus);
    };
  }, [query.refetch]);

  useEffect(() => {
    if (!query.data) return;
    const remote: SyncBase = {
      revision: query.data.revision,
      state: decodePosState(query.data.state),
    };

    if (!initializedRef.current) {
      const oldBase = baseRef.current;
      const currentQueue = queueRef.current;
      const localChanged = localStorage.getItem(stateKey) !== null
        && !equalPosState(stateRef.current, oldBase.state);
      if (currentQueue.length === 0 && remote.revision === 0 && !hasShopData(stateRef.current)) {
        const imported = localStorage.getItem(importKey)
          ? EMPTY_POS_STATE
          : legacyBrowserState();
        if (hasShopData(imported)) {
          setState(imported);
          baseRef.current = remote;
          enqueue(imported, true, { revision: 0, state: EMPTY_POS_STATE });
        } else {
          baseRef.current = remote;
          setState(remote.state);
        }
      } else {
        baseRef.current = remote;
        if (currentQueue.length === 0 && remote.revision > 0 && localChanged) {
          enqueue(stateRef.current, false, oldBase);
        } else if (currentQueue.length === 0 && !localChanged) {
          setState(remote.state);
        }
      }
      localStorage.setItem(baseKey, JSON.stringify(remote));
      initializedRef.current = true;
      remoteRevisionRef.current = remote.revision;
      setServerHydrated(true);
      return;
    }

    if (remote.revision <= remoteRevisionRef.current) return;
    remoteRevisionRef.current = remote.revision;
    const oldBase = baseRef.current;
    baseRef.current = remote;
    localStorage.setItem(baseKey, JSON.stringify(remote));
    if (queueRef.current.length === 0 && equalPosState(stateRef.current, oldBase.state)) {
      setState(remote.state);
    } else if (queueRef.current.length === 0) {
      enqueue(stateRef.current, false, oldBase);
    }
  }, [baseKey, enqueue, importKey, query.data, setState, state, stateKey]);

  useEffect(() => {
    if (!serverHydrated) return;
    const timer = window.setTimeout(() => enqueue(state), 350);
    return () => window.clearTimeout(timer);
  }, [enqueue, serverHydrated, state]);

  useEffect(() => {
    if (!query.data || !online || error || sendingRef.current || queueRef.current.length === 0) return;
    const [head] = queueRef.current;
    if (!head) return;

    sendingRef.current = true;
    setSending(true);
    const attempted = { ...head, attempted: true };
    saveQueue([attempted, ...queueRef.current.slice(1)]);
    const { attempted: _attempted, ...request } = attempted;
    void mutation.mutateAsync({ data: request as unknown as ShopSyncRequest }).then((response) => {
      const nextBase: SyncBase = {
        revision: response.revision,
        state: decodePosState(response.state),
      };
      baseRef.current = nextBase;
      remoteRevisionRef.current = Math.max(remoteRevisionRef.current, nextBase.revision);
      localStorage.setItem(baseKey, JSON.stringify(nextBase));
      if (attempted.importIfEmpty) localStorage.setItem(importKey, 'true');
      const remaining = queueRef.current.filter((item) => item.operationId !== attempted.operationId);
      saveQueue(remaining);
      setConflicts(response.conflicts ?? []);
      setError('');
      if (remaining.length === 0 && equalPosState(stateRef.current, attempted.state)) {
        setState(nextBase.state);
      }
      void query.refetch();
    }).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : 'Sync failed. Try again.');
    }).finally(() => {
      sendingRef.current = false;
      setSending(false);
    });
  }, [baseKey, error, importKey, mutation, online, query, queue, retryNonce, saveQueue, setState]);

  const retry = useCallback(() => {
    setError('');
    setRetryNonce((value) => value + 1);
    void query.refetch();
  }, [query.refetch]);
  const status: BrowserSyncStatus = sending
    ? 'syncing'
    : error
      ? 'failed'
      : !online
        ? 'offline'
        : queue.length
          ? 'pending'
          : query.isLoading
            ? 'loading'
            : 'saved';

  return { status, error, conflicts, retry, pendingCount: queue.length };
}
