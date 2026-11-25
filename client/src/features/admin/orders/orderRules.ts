import { ORDER_STATUSES } from "../../../shared";

export type OrderStatus = (typeof ORDER_STATUSES)[number];

// The words the owner reads. "Awaiting payment" is how Section 3 says a pending order is shown
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Awaiting payment",
  paid: "Paid",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

// Section 3: pending -> paid (owner confirms the transfer), pending -> cancelled,
// paid -> processing -> shipped -> delivered, and paid/processing -> cancelled. Anything else is refused
const MOVES: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["paid", "cancelled"],
  paid: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function isValidStatusMove(from: OrderStatus, to: OrderStatus): boolean {
  return MOVES[from].includes(to);
}

// The buttons the screen can show. "confirm_payment" is not a status you pick: it records who confirmed and when
export type OrderUiAction = "confirm_payment" | "start_processing" | "mark_shipped" | "mark_delivered" | "cancel";

export const ORDER_ACTION_LABEL: Record<OrderUiAction, string> = {
  confirm_payment: "Confirm payment received",
  start_processing: "Start processing",
  mark_shipped: "Mark as shipped",
  mark_delivered: "Mark as delivered",
  cancel: "Cancel order",
};

// What can the owner do with this order right now? The first button is the main next step
export function availableActions(order: { status: OrderStatus }): OrderUiAction[] {
  switch (order.status) {
    case "pending":
      return ["confirm_payment", "cancel"];
    case "paid":
      return ["start_processing", "cancel"];
    case "processing":
      return ["mark_shipped", "cancel"];
    case "shipped":
      return ["mark_delivered"];
    default:
      return []; // delivered and cancelled orders are closed
  }
}

// A courier number only makes sense for a delivery order that is being prepared or is on its way
export function canSetTracking(order: { status: OrderStatus; fulfilment: string }): boolean {
  return order.fulfilment === "delivery" && (order.status === "processing" || order.status === "shipped");
}