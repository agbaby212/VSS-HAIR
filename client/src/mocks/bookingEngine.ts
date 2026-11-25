import type { BookingAction } from "../features/admin/bookings/bookingActionRules";
import {
  BOOKING_STATUS_LABEL, hasStarted, isValidBookingMove, needsDeposit, type BookingStatus,
} from "../features/admin/bookings/bookingRules";
import { lagosIso } from "./slots";

// Only the fields the rules need. The stored booking fits this
export type EngineBooking = {
  status: BookingStatus;
  startAt: string;
  endAt: string; // the visit plus the travel buffer after it
  blockStart: number; // start minus the travel buffer, in milliseconds
  isBridal: boolean;
  depositRequiredKobo: number;
  depositPaid: boolean;
  eventDate: string | null;
  holdExpiresAt: string | null;
};

export type BusyRange = { start: number; end: number };

// What the engine needs to know about the world. `busy` is every OTHER live booking
export type BookingContext = { now: string; busy: BusyRange[]; bridalBlocks: string[] };

// Things the caller must do after a success. The engine stays pure, so it does not do them itself
export type BookingEffects = { addBridalBlock?: string; removeBridalBlock?: string };

export type BookingResult<T> =
  | { ok: true; booking: T; effects: BookingEffects }
  | {
      ok: false;
      httpStatus: 400 | 409 | 422;
      code: "VALIDATION_ERROR" | "SLOT_TAKEN" | "CONFLICT" | "INVALID_STATUS_TRANSITION";
      message: string;
      details?: { path: string; message: string }[];
    };

function refuse(code: "INVALID_STATUS_TRANSITION", message: string): BookingResult<never>;
function refuse(code: "SLOT_TAKEN" | "CONFLICT", message: string): BookingResult<never>;
function refuse(code: "INVALID_STATUS_TRANSITION" | "SLOT_TAKEN" | "CONFLICT", message: string): BookingResult<never> {
  const httpStatus = code === "INVALID_STATUS_TRANSITION" ? 422 : 409;
  return { ok: false, httpStatus, code, message };
}

const LIVE: readonly BookingStatus[] = ["pending", "confirmed"];

// The rules the REAL server must also follow (BE-T6)
export function applyBookingAction<T extends EngineBooking>(booking: T, action: BookingAction, context: BookingContext): BookingResult<T> {
  switch (action.action) {
    case "confirm_deposit": {
      if (!LIVE.includes(booking.status)) return refuse("INVALID_STATUS_TRANSITION", "Only a pending or confirmed booking can take a deposit.");
      if (booking.depositPaid) return { ok: true, booking, effects: {} }; // confirming twice changes nothing
      if (!needsDeposit(booking)) return refuse("INVALID_STATUS_TRANSITION", "This booking does not need a deposit.");
      // The date is blocked for OTHER brides only once a deposit is confirmed. Two brides may ask, one confirmation wins
      if (booking.eventDate && context.bridalBlocks.includes(booking.eventDate)) {
        return refuse("CONFLICT", "Another bridal booking already holds that date.");
      }
      return {
        ok: true,
        booking: { ...booking, depositPaid: true, holdExpiresAt: null }, // the hold ends: it has been paid
        effects: booking.eventDate ? { addBridalBlock: booking.eventDate } : {},
      };
    }

    case "set_status": {
      const target = action.status;
      if (!isValidBookingMove(booking.status, target)) {
        return refuse("INVALID_STATUS_TRANSITION", `This booking cannot move from ${BOOKING_STATUS_LABEL[booking.status]} to ${BOOKING_STATUS_LABEL[target]}.`);
      }
      if (target === "confirmed" && needsDeposit(booking)) {
        return refuse("INVALID_STATUS_TRANSITION", "Confirm the deposit before you confirm this booking.");
      }
      if ((target === "completed" || target === "no_show") && !hasStarted(booking, context.now)) {
        return refuse("INVALID_STATUS_TRANSITION", "This appointment has not happened yet.");
      }
      const freesBridalDate = target === "cancelled" && booking.isBridal && booking.depositPaid && booking.eventDate;
      return {
        ok: true,
        booking: { ...booking, status: target, holdExpiresAt: null },
        effects: freesBridalDate ? { removeBridalBlock: booking.eventDate ?? undefined } : {},
      };
    }

    case "reschedule": {
      if (!LIVE.includes(booking.status)) return refuse("INVALID_STATUS_TRANSITION", "Only a pending or confirmed booking can be rescheduled.");
      const newStart = Date.parse(action.startAt);
      if (newStart <= Date.parse(context.now)) {
        return {
          ok: false, httpStatus: 400, code: "VALIDATION_ERROR", message: "Invalid request body",
          details: [{ path: "startAt", message: "Choose a time in the future." }],
        };
      }
      // Keep the same length and the same travel time before and after
      const lead = Date.parse(booking.startAt) - booking.blockStart;
      const length = Date.parse(booking.endAt) - Date.parse(booking.startAt);
      const newBlockStart = newStart - lead;
      const newEnd = newStart + length;
      // The job the database exclusion constraint does on the real server: no overlap with another live booking
      if (context.busy.some((other) => newBlockStart < other.end && newEnd > other.start)) {
        return refuse("SLOT_TAKEN", "That time is already taken by another booking.");
      }
      return {
        ok: true,
        booking: { ...booking, startAt: lagosIso(newStart), endAt: lagosIso(newEnd), blockStart: newBlockStart },
        effects: {},
      };
    }
  }
}