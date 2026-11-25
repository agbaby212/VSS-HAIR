import { ORDER_STATUS_LABEL, canSetTracking, isValidStatusMove, type OrderStatus } from "../features/admin/orders/orderRules";
import type { OrderAction } from "../features/admin/orders/orderActionRules";

// Only the fields the rules need. The shared Order fits this
export type EngineOrder = {
  status: OrderStatus;
  fulfilment: string;
  paidAt?: string | null;
  holdExpiresAt?: string | null;
  courierTracking?: string | null;
};

export type EngineResult<T> =
  | { ok: true; order: T }
  | { ok: false; httpStatus: 422; code: "INVALID_STATUS_TRANSITION"; message: string };

function refuse<T>(message: string): EngineResult<T> {
  return { ok: false, httpStatus: 422, code: "INVALID_STATUS_TRANSITION", message };
}

// The rules the REAL server must also follow (BE-T6). `now` is passed in so a test can fix the time
export function applyOrderAction<T extends EngineOrder>(order: T, action: OrderAction, now: string): EngineResult<T> {
  switch (action.action) {
    case "confirm_payment":
      if (order.status === "cancelled") return refuse("This order is cancelled, so payment cannot be confirmed.");
      if (order.paidAt) return { ok: true, order }; // confirming twice changes nothing
      if (order.status !== "pending") return refuse("This order is not waiting for payment.");
      // paid_at is set ONLY here (Section 3). The real server also records which admin confirmed it
      return { ok: true, order: { ...order, status: "paid", paidAt: now, holdExpiresAt: null } };

    case "set_status":
      if (!isValidStatusMove(order.status, action.status)) {
        return refuse(`This order cannot move from ${ORDER_STATUS_LABEL[order.status]} to ${ORDER_STATUS_LABEL[action.status]}.`);
      }
      // The real server also puts the items back into stock, once, when an order is cancelled. The mock does not
      return { ok: true, order: { ...order, status: action.status, holdExpiresAt: action.status === "cancelled" ? null : order.holdExpiresAt } };

    case "set_tracking":
      if (!canSetTracking(order)) return refuse("A tracking number can only be added to a delivery order that is processing or shipped.");
      return { ok: true, order: { ...order, courierTracking: action.courierTracking } };
  }
}