import { z } from "zod";
import type { BookingUiAction } from "./bookingRules";

// "pending" is not a target: nothing may move back to pending. Reschedule and deposit are their own actions
export const SET_BOOKING_STATUS_TARGETS = ["confirmed", "completed", "no_show", "cancelled"] as const;

// The body of PATCH /admin/bookings/:id.
export const adminBookingActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm_deposit") }),
  z.object({ action: z.literal("set_status"), status: z.enum(SET_BOOKING_STATUS_TARGETS) }),
  z.object({ action: z.literal("reschedule"), startAt: z.string().datetime({ offset: true }) }),
]);

export type BookingAction = z.infer<typeof adminBookingActionSchema>;

// Reschedule needs a time, so it is not here. It is built in the form
export function actionForBookingButton(button: Exclude<BookingUiAction, "reschedule">): BookingAction {
  switch (button) {
    case "confirm_deposit":
      return { action: "confirm_deposit" };
    case "confirm":
      return { action: "set_status", status: "confirmed" };
    case "mark_completed":
      return { action: "set_status", status: "completed" };
    case "mark_no_show":
      return { action: "set_status", status: "no_show" };
    case "cancel":
      return { action: "set_status", status: "cancelled" };
  }
}

export const BOOKING_DONE_MESSAGE: Record<BookingUiAction, string> = {
  confirm_deposit: "Deposit confirmed. The bridal date is now blocked for other brides.",
  confirm: "The booking is confirmed.",
  mark_completed: "The booking is marked as completed.",
  mark_no_show: "The booking is marked as a no-show.",
  reschedule: "The booking has a new time.",
  cancel: "The booking is cancelled and its time is free again.",
};

// Lagos wall-clock time for a moment, in the form a datetime-local box wants: "2026-12-02T10:30"
export function lagosLocalInput(ms: number): string {
  return new Date(ms + 3_600_000).toISOString().slice(0, 16);
}

// "2026-12-02T10:30" (typed in Lagos time) becomes "2026-12-02T10:30:00+01:00". Anything else is null
export function toLagosIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const iso = `${local}:00+01:00`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

export type RescheduleCheck = { ok: true; startAt: string } | { ok: false; message: string };

export function validateReschedule(local: string, nowMs: number): RescheduleCheck {
  const startAt = toLagosIso(local);
  if (!startAt) return { ok: false, message: "Choose a date and a time." };
  if (Date.parse(startAt) <= nowMs) return { ok: false, message: "Choose a time in the future." };
  return { ok: true, startAt };
}
