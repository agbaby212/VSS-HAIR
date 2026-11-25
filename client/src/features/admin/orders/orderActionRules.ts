import { z } from "zod";
import type { OrderUiAction } from "./orderRules";

// "paid" is not here on purpose: only confirm_payment can make an order paid (Section 3)
export const SET_STATUS_TARGETS = ["processing", "shipped", "delivered", "cancelled"] as const;

// The body of PATCH /admin/orders/:id.
export const adminOrderActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm_payment") }),
  z.object({ action: z.literal("set_status"), status: z.enum(SET_STATUS_TARGETS) }),
  z.object({ action: z.literal("set_tracking"), courierTracking: z.string().trim().min(3).max(100) }),
]);

export type OrderAction = z.infer<typeof adminOrderActionSchema>;

// A button becomes a request body
export function actionForButton(button: OrderUiAction): OrderAction {
  switch (button) {
    case "confirm_payment":
      return { action: "confirm_payment" };
    case "start_processing":
      return { action: "set_status", status: "processing" };
    case "mark_shipped":
      return { action: "set_status", status: "shipped" };
    case "mark_delivered":
      return { action: "set_status", status: "delivered" };
    case "cancel":
      return { action: "set_status", status: "cancelled" };
  }
}

// The words the owner sees after an action worked
export const ACTION_DONE_MESSAGE: Record<OrderUiAction, string> = {
  confirm_payment: "Payment confirmed. The customer now sees the order as Paid.",
  start_processing: "The order is now Processing.",
  mark_shipped: "The order is now Shipped.",
  mark_delivered: "The order is now Delivered.",
  cancel: "The order is cancelled.",
};

export type TrackingCheck = { ok: true; value: string } | { ok: false; message: string };

export function validateTracking(text: string): TrackingCheck {
  const value = text.trim();
  if (value.length < 3) return { ok: false, message: "Enter the courier tracking number, at least 3 characters." };
  if (value.length > 100) return { ok: false, message: "Keep the tracking number under 100 characters." };
  return { ok: true, value };
}
