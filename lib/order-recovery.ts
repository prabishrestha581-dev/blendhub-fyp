import type { placeOrder } from "@/app/menu/[cafeId]/actions";
import type { createPosOrder } from "@/app/dashboard/cafe/[cafeId]/pos/actions";
import { isPendingOrder } from "./pending-order-storage";

export type OnlineRequest = Parameters<typeof placeOrder>[0] & {
  tableNumber: number | null;
};
export type PosRequest = Parameters<typeof createPosOrder>[0] & {
  tableNumber: number | null;
};

export function isOnlineRequest(value: unknown): value is OnlineRequest {
  if (!isPendingOrder(value)) return false;

  const order = value as OnlineRequest;

  return (
    typeof order.customerName === "string" &&
    typeof order.customerPhone === "string" &&
    (order.paymentMethod === undefined ||
      order.paymentMethod === "cash" ||
      order.paymentMethod === "khalti")
  );
}

export function isPosRequest(value: unknown): value is PosRequest {
  if (!isPendingOrder(value)) return false;

  const order = value as PosRequest;

  return (
    (order.paymentMethod === undefined ||
      order.paymentMethod === "cash" ||
      order.paymentMethod === "khalti") &&
    (order.cashReceived === undefined ||
      typeof order.cashReceived === "boolean") &&
    !(order.paymentMethod === "khalti" && order.cashReceived === true) &&
    (order.cashReceived === true
      ? Number.isSafeInteger(order.confirmedAmountPaisa) &&
        Number(order.confirmedAmountPaisa) > 0
      : order.confirmedAmountPaisa === undefined) &&
    ((order.orderType === "dine_in" && typeof order.tableId === "string") ||
      (order.orderType === "takeaway" && order.tableId === null))
  );
}
