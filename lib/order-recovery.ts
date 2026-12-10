import type { placeOrder } from "@/app/menu/[cafeId]/actions";
import type { createPosOrder } from "@/app/dashboard/cafe/[cafeId]/pos/actions";
import { isPendingOrder } from "./pending-order-storage";

export type OnlineRequest = Parameters<typeof placeOrder>[0] & { tableNumber: number | null };
export type PosRequest = Parameters<typeof createPosOrder>[0] & { tableNumber: number | null };

export function isOnlineRequest(value: unknown): value is OnlineRequest {
  if (!isPendingOrder(value)) return false;
  const order = value as OnlineRequest;
  return typeof order.customerName === "string" && typeof order.customerPhone === "string";
}

export function isPosRequest(value: unknown): value is PosRequest {
  if (!isPendingOrder(value)) return false;
  const order = value as PosRequest;
  return (order.orderType === "dine_in" && typeof order.tableId === "string")
    || (order.orderType === "takeaway" && order.tableId === null);
}
