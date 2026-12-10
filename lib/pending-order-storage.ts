export type PendingOrder = {
  cafeId: string;
  requestId: string;
  tableId?: string | null;
  tableNumber: number | null;
  items: { id: string; quantity: number }[];
};

type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPendingOrder(value: unknown): value is PendingOrder {
  if (!value || typeof value !== "object") return false;
  const order = value as PendingOrder;
  return typeof order.cafeId === "string" && uuid.test(order.cafeId)
    && typeof order.requestId === "string" && uuid.test(order.requestId)
    && (order.tableId == null
      ? order.tableNumber === null
      : typeof order.tableId === "string" && uuid.test(order.tableId)
        && Number.isInteger(order.tableNumber) && Number(order.tableNumber) > 0)
    && Array.isArray(order.items) && order.items.length > 0 && order.items.length <= 50
    && order.items.every((item) => item && typeof item.id === "string" && uuid.test(item.id)
      && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 99)
    && new Set(order.items.map((item) => item.id.toLowerCase())).size === order.items.length;
}

export function decodePendingOrder<T>(raw: string | null, validate: (value: unknown) => value is T): T | null {
  if (raw === null) return null;
  const saved = JSON.parse(raw);
  if (saved?.version !== 1 || !validate(saved.request)) {
    throw new Error("The saved order could not be read. Contact the café to confirm your previous attempt before ordering again.");
  }
  return saved.request;
}

// Storage is supplied by the caller so this code is also testable without a browser.
export function savePendingOrder<T extends PendingOrder>(storage: StorageAccess, key: string, request: T) {
  const raw = JSON.stringify({ version: 1, request });
  const existing = storage.getItem(key);
  if (existing !== null && existing !== raw) {
    throw new Error("Another order is awaiting confirmation. Resume it before starting a new one.");
  }
  storage.setItem(key, raw);
  if (storage.getItem(key) !== raw) throw new Error("The order could not be saved for retry.");
}

export function clearPendingOrder(storage: StorageAccess, key: string, requestId: string) {
  const raw = storage.getItem(key);
  if (raw !== null && JSON.parse(raw)?.request?.requestId !== requestId) {
    throw new Error("The saved order changed. Resume its confirmation before ordering again.");
  }
  storage.removeItem(key);
  if (storage.getItem(key) !== null) throw new Error("The confirmed request could not be cleared.");
}
