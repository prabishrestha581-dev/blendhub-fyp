"use client";

import { useMemo, useSyncExternalStore } from "react";
import { clearPendingOrder, decodePendingOrder, savePendingOrder, type PendingOrder } from "./pending-order-storage";

const eventName = "blendhub:pending-order-changed";
const loading = "__loading__";
const unavailable = "__unavailable__";
const storageMessage = "Browser storage is unavailable. Enable it before ordering. If you already tried to order, contact the café to confirm it first.";

function subscribe(notify: () => void) {
  window.addEventListener(eventName, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(eventName, notify);
    window.removeEventListener("storage", notify);
  };
}

export function usePendingOrder<T extends PendingOrder>(key: string, validate: (value: unknown) => value is T) {
  // sessionStorage survives reloads while keeping separate tabs/users' checkouts apart.
  const raw = useSyncExternalStore(subscribe, () => {
    try { return sessionStorage.getItem(key); } catch { return unavailable; }
  }, () => loading);
  const state = useMemo(() => {
    if (raw === loading) return { ready: false, pending: null, error: "" };
    try {
      if (raw === unavailable) throw new Error(storageMessage);
      return { ready: true, pending: decodePendingOrder(raw, validate), error: "" };
    } catch (error) {
      return { ready: true, pending: null, error: error instanceof Error ? error.message : storageMessage };
    }
  }, [raw, validate]);

  function save(request: T) {
    if (!state.ready || state.error) throw new Error(state.error || "Loading saved order. Please wait.");
    if (!validate(request)) throw new Error("Check the order details and choose between 1 and 50 different items.");
    savePendingOrder(sessionStorage, key, request);
    window.dispatchEvent(new Event(eventName));
  }
  function clear(requestId: string) {
    clearPendingOrder(sessionStorage, key, requestId);
    window.dispatchEvent(new Event(eventName));
  }
  return { ...state, save, clear };
}

export type PendingOrderState<T extends PendingOrder> = ReturnType<typeof usePendingOrder<T>>;
