import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getGetShopStateQueryKey,
  useGetShopState,
  useSyncShopState,
} from "@workspace/api-client-react";
import {
  EMPTY_POS_STATE,
  equalPosState,
  hasShopData,
  makeRecordId,
  normalizeLegacyPayments,
  type PosState,
  type ShopSyncRequest,
} from "@workspace/api-zod";
import * as Network from "expo-network";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type PropsWithChildren,
  type SetStateAction,
} from "react";
import { AppState } from "react-native";

type QueuedSync = Omit<ShopSyncRequest, "baseState" | "state"> & {
  baseState: PosState;
  state: PosState;
  attempted: boolean;
};
type SyncStatus =
  "loading" | "saved" | "offline" | "pending" | "syncing" | "failed";
type StoredBase = { revision: number; state: PosState };

interface PosDataValue {
  state: PosState;
  setState: Dispatch<SetStateAction<PosState>>;
  syncStatus: SyncStatus;
  syncError: string;
  conflicts: string[];
  retrySync: () => void;
  isOnline: boolean;
}

const PosDataContext = createContext<PosDataValue | null>(null);

function safeJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function decodePosState(value: unknown): PosState {
  return normalizeLegacyPayments(JSON.parse(JSON.stringify(value)) as PosState);
}

export function PosDataProvider({
  ownerId,
  children,
}: PropsWithChildren<{ ownerId: string }>) {
  const storageKey = `tucksmart:${ownerId}:state`;
  const queueKey = `tucksmart:${ownerId}:pending`;
  const baseKey = `tucksmart:${ownerId}:base`;
  const query = useGetShopState({
    query: {
      queryKey: getGetShopStateQueryKey(),
      enabled: Boolean(ownerId),
      retry: false,
      refetchInterval: 45_000,
      refetchOnWindowFocus: true,
    },
  });
  const mutation = useSyncShopState();
  const [state, setState] = useState<PosState>(EMPTY_POS_STATE);
  const [queue, setQueue] = useState<QueuedSync[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const [hasCachedState, setHasCachedState] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [sending, setSending] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [retryNonce, setRetryNonce] = useState(0);
  const [serverHydrated, setServerHydrated] = useState(false);
  const stateRef = useRef(state);
  const queueRef = useRef(queue);
  const baseRef = useRef<StoredBase>({ revision: 0, state: EMPTY_POS_STATE });
  const initializedRef = useRef(false);
  const sendingRef = useRef(false);
  const latestRemoteRevisionRef = useRef(-1);

  stateRef.current = state;
  queueRef.current = queue;

  const saveQueue = useCallback(
    (next: QueuedSync[]) => {
      queueRef.current = next;
      setQueue(next);
      void AsyncStorage.setItem(queueKey, JSON.stringify(next));
    },
    [queueKey],
  );

  useEffect(() => {
    let alive = true;
    void Promise.all([
      AsyncStorage.getItem(storageKey),
      AsyncStorage.getItem(queueKey),
      AsyncStorage.getItem(baseKey),
    ])
      .then(([storedState, storedQueue, storedBase]) => {
        if (!alive) return;
        const decodedState = safeJson<PosState>(
          storedState,
          EMPTY_POS_STATE,
        );
        const decodedQueue = safeJson<QueuedSync[]>(storedQueue, []);
        const decodedBase = safeJson<StoredBase | null>(storedBase, null);
        if (decodedBase) baseRef.current = decodedBase;
        setState(normalizeLegacyPayments(decodedState));
        queueRef.current = decodedQueue;
        setQueue(decodedQueue);
        setHasCachedState(storedState !== null);
        setStorageReady(true);
      })
      .catch(() => {
        if (alive) setStorageReady(true);
      });
    return () => {
      alive = false;
    };
  }, [baseKey, queueKey, storageKey]);

  useEffect(() => {
    let mounted = true;
    const applyConnectivity = (
      connected?: boolean | null,
      reachable?: boolean | null,
    ) => {
      if (!mounted) return;
      const online = connected === true && reachable !== false;
      setIsOnline(online);
      if (online) {
        setSyncError("");
        setRetryNonce((value) => value + 1);
        void query.refetch();
      }
    };

    void Network.getNetworkStateAsync()
      .then((network) => {
        applyConnectivity(network.isConnected, network.isInternetReachable);
      })
      .catch(() => setIsOnline(false));
    const networkSubscription = Network.addNetworkStateListener((network) => {
      applyConnectivity(network.isConnected, network.isInternetReachable);
    });
    const appSubscription = AppState.addEventListener("change", (status) => {
      if (status === "active") {
        setRetryNonce((value) => value + 1);
        void query.refetch();
      }
    });

    return () => {
      mounted = false;
      networkSubscription.remove();
      appSubscription.remove();
    };
  }, [query.refetch]);

  const enqueueSnapshot = useCallback(
    (nextState: PosState, importIfEmpty = false, explicitBase?: StoredBase) => {
      const normalized = normalizeLegacyPayments(nextState);
      const currentQueue = queueRef.current;
      const tail = currentQueue.at(-1);
      if (tail && equalPosState(tail.state, normalized)) return;
      if (
        !tail &&
        !importIfEmpty &&
        equalPosState(baseRef.current.state, normalized)
      )
        return;

      const canReplaceTail = Boolean(tail && !tail.attempted);
      const base =
        explicitBase ??
        (canReplaceTail && tail
          ? { revision: tail.baseRevision, state: tail.baseState }
          : tail
            ? {
                revision: tail.baseRevision + 1,
                state: tail.state,
              }
            : baseRef.current);
      const item: QueuedSync = {
        operationId: makeRecordId(),
        baseRevision: base.revision,
        baseState: base.state,
        state: normalized,
        importIfEmpty,
        attempted: false,
      };

      if (canReplaceTail) saveQueue([...currentQueue.slice(0, -1), item]);
      else saveQueue([...currentQueue, item]);
      setSyncError("");
    },
    [saveQueue],
  );

  useEffect(() => {
    if (!storageReady) return;
    void AsyncStorage.setItem(storageKey, JSON.stringify(state));
  }, [state, storageKey, storageReady]);

  useEffect(() => {
    if (!storageReady || !query.data) return;
    const remote: StoredBase = {
      revision: query.data.revision,
      state: decodePosState(query.data.state),
    };

    if (!initializedRef.current) {
      const oldBase = baseRef.current;
      const queued = queueRef.current.length > 0;
      const localChanged =
        hasCachedState && !equalPosState(stateRef.current, oldBase.state);
      baseRef.current = remote;
      void AsyncStorage.setItem(baseKey, JSON.stringify(remote));

      if (!queued && remote.revision === 0 && hasShopData(stateRef.current)) {
        enqueueSnapshot(stateRef.current, true, {
          revision: 0,
          state: EMPTY_POS_STATE,
        });
      } else if (!queued && remote.revision > 0 && localChanged) {
        enqueueSnapshot(stateRef.current, false, oldBase);
      } else if (!queued && !localChanged) {
        setState(remote.state);
      }
      initializedRef.current = true;
      latestRemoteRevisionRef.current = remote.revision;
      setServerHydrated(true);
      return;
    }

    if (remote.revision <= latestRemoteRevisionRef.current) return;
    latestRemoteRevisionRef.current = remote.revision;
    const oldBase = baseRef.current;
    baseRef.current = remote;
    void AsyncStorage.setItem(baseKey, JSON.stringify(remote));
    if (
      queueRef.current.length === 0 &&
      equalPosState(stateRef.current, oldBase.state)
    ) {
      setState(remote.state);
    } else if (queueRef.current.length === 0) {
      enqueueSnapshot(stateRef.current, false, oldBase);
    }
  }, [
    baseKey,
    enqueueSnapshot,
    hasCachedState,
    query.data,
    state,
    storageReady,
  ]);

  useEffect(() => {
    if (!storageReady || !serverHydrated) return;
    const timer = setTimeout(() => enqueueSnapshot(state), 450);
    return () => clearTimeout(timer);
  }, [enqueueSnapshot, serverHydrated, state, storageReady]);

  useEffect(() => {
    if (
      !storageReady ||
      !query.data ||
      !isOnline ||
      Boolean(syncError) ||
      sendingRef.current ||
      queueRef.current.length === 0
    ) {
      return;
    }

    const [head] = queueRef.current;
    if (!head) return;
    sendingRef.current = true;
    setSending(true);
    const attempted = { ...head, attempted: true };
    saveQueue([attempted, ...queueRef.current.slice(1)]);

    const { attempted: _attempted, ...request } = attempted;
    // Send the same JSON representation the API receives over HTTP. Local Zod
    // types allow Date values while the generated wire type uses ISO strings.
    const wireRequest = JSON.parse(JSON.stringify(request)) as Parameters<
      typeof mutation.mutateAsync
    >[0]["data"];
    void mutation
      .mutateAsync({ data: wireRequest })
      .then(async (response) => {
        const nextBase: StoredBase = {
          revision: response.revision,
          state: decodePosState(response.state),
        };
        baseRef.current = nextBase;
        latestRemoteRevisionRef.current = Math.max(
          latestRemoteRevisionRef.current,
          response.revision,
        );
        await AsyncStorage.setItem(baseKey, JSON.stringify(nextBase));
        const remaining = queueRef.current.filter(
          (item) => item.operationId !== attempted.operationId,
        );
        saveQueue(remaining);
        setConflicts(response.conflicts ?? []);
        setSyncError("");
        if (
          remaining.length === 0 &&
          equalPosState(stateRef.current, attempted.state)
        ) {
          setState(nextBase.state);
        }
        void query.refetch();
      })
      .catch((error: unknown) => {
        setSyncError(
          error instanceof Error ? error.message : "Sync failed. Try again.",
        );
      })
      .finally(() => {
        sendingRef.current = false;
        setSending(false);
      });
  }, [
    baseKey,
    isOnline,
    mutation,
    query,
    queue,
    retryNonce,
    saveQueue,
    syncError,
    storageReady,
  ]);

  const retrySync = useCallback(() => {
    setSyncError("");
    setRetryNonce((value) => value + 1);
    void query.refetch();
  }, [query.refetch]);

  const syncStatus: SyncStatus = !storageReady
      ? "loading"
      : sending
        ? "syncing"
        : syncError
          ? "failed"
          : !isOnline
            ? "offline"
            : queue.length
              ? "pending"
              : "saved";

  const value = useMemo(
    () => ({
      state,
      setState,
      syncStatus,
      syncError,
      conflicts,
      retrySync,
      isOnline,
    }),
    [
      state,
      syncStatus,
      syncError,
      conflicts,
      retrySync,
      isOnline,
    ],
  );

  return (
    <PosDataContext.Provider value={value}>{children}</PosDataContext.Provider>
  );
}

export function usePosData(): PosDataValue {
  const value = useContext(PosDataContext);
  if (!value) throw new Error("usePosData must be used inside PosDataProvider");
  return value;
}
