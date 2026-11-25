import { BOOKING_STATUSES } from "../../../shared";

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

// The words the owner reads
export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: "Awaiting confirmation",
  confirmed: "Confirmed",
  completed: "Completed",
  no_show: "No-show",
  cancelled: "Cancelled",
};

// pending -> confirmed or cancelled. confirmed -> completed, no_show or cancelled. The rest are closed
const MOVES: Record<BookingStatus, readonly BookingStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "no_show", "cancelled"],
  completed: [],
  no_show: [],
  cancelled: [],
};

export function isValidBookingMove(from: BookingStatus, to: BookingStatus): boolean {
  return MOVES[from].includes(to);
}

// A bridal booking with a deposit due that the owner has not confirmed yet
export function needsDeposit(booking: { isBridal: boolean; depositRequiredKobo: number; depositPaid: boolean }): boolean {
  return booking.isBridal && booking.depositRequiredKobo > 0 && !booking.depositPaid;
}

export function hasStarted(booking: { startAt: string }, nowIso: string): boolean {
  return Date.parse(nowIso) >= Date.parse(booking.startAt);
}

export type BookingUiAction = "confirm_deposit" | "confirm" | "mark_completed" | "mark_no_show" | "reschedule" | "cancel";

export const BOOKING_ACTION_LABEL: Record<BookingUiAction, string> = {
  confirm_deposit: "Confirm deposit received",
  confirm: "Confirm booking",
  mark_completed: "Mark as completed",
  mark_no_show: "Mark as no-show",
  reschedule: "Reschedule",
  cancel: "Cancel booking",
};

type ActionInput = { status: BookingStatus; startAt: string; isBridal: boolean; depositRequiredKobo: number; depositPaid: boolean };

// What can the owner do with this booking right now? The first button is the main next step
export function availableBookingActions(booking: ActionInput, nowIso: string): BookingUiAction[] {
  switch (booking.status) {
    case "pending":
      // A bridal booking must have its deposit confirmed before it can be confirmed
      return needsDeposit(booking) ? ["confirm_deposit", "reschedule", "cancel"] : ["confirm", "reschedule", "cancel"];
    case "confirmed":
      // Completed and no-show only make sense once the appointment time has come
      return hasStarted(booking, nowIso)
        ? ["mark_completed", "mark_no_show", "reschedule", "cancel"]
        : ["reschedule", "cancel"];
    default:
      return []; // completed, no-show and cancelled bookings are closed
  }
}