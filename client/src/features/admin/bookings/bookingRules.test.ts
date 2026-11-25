import { describe, expect, it } from "vitest";
import { BOOKING_STATUSES } from "../../../shared";
import { availableBookingActions, BOOKING_STATUS_LABEL, hasStarted, isValidBookingMove, needsDeposit } from "./bookingRules";

const now = "2026-11-25T10:00:00+01:00";
const base = { startAt: "2026-12-02T10:00:00+01:00", isBridal: false, depositRequiredKobo: 0, depositPaid: false };

describe("isValidBookingMove", () => {
  it("allows the moves in the diagram", () => {
    expect(isValidBookingMove("pending", "confirmed")).toBe(true);
    expect(isValidBookingMove("pending", "cancelled")).toBe(true);
    expect(isValidBookingMove("confirmed", "completed")).toBe(true);
    expect(isValidBookingMove("confirmed", "no_show")).toBe(true);
    expect(isValidBookingMove("confirmed", "cancelled")).toBe(true);
  });

  it("refuses everything else", () => {
    expect(isValidBookingMove("pending", "completed")).toBe(false); // must be confirmed first
    expect(isValidBookingMove("pending", "no_show")).toBe(false);
    expect(isValidBookingMove("confirmed", "pending")).toBe(false); // no going back
    expect(isValidBookingMove("completed", "cancelled")).toBe(false);
    expect(isValidBookingMove("no_show", "confirmed")).toBe(false);
    expect(isValidBookingMove("cancelled", "confirmed")).toBe(false);
  });
});

describe("needsDeposit", () => {
  it("is only for a bridal booking with a deposit due that is not confirmed", () => {
    expect(needsDeposit({ isBridal: true, depositRequiredKobo: 9000000, depositPaid: false })).toBe(true);
    expect(needsDeposit({ isBridal: true, depositRequiredKobo: 9000000, depositPaid: true })).toBe(false);
    expect(needsDeposit({ isBridal: true, depositRequiredKobo: 0, depositPaid: false })).toBe(false);
    expect(needsDeposit({ isBridal: false, depositRequiredKobo: 0, depositPaid: false })).toBe(false);
  });
});

describe("hasStarted", () => {
  it("is true from the start time on", () => {
    expect(hasStarted({ startAt: "2026-11-25T10:00:00+01:00" }, now)).toBe(true);
    expect(hasStarted({ startAt: "2026-11-25T10:01:00+01:00" }, now)).toBe(false);
  });
});

describe("availableBookingActions", () => {
  it("offers a normal pending booking its confirmation", () => {
    expect(availableBookingActions({ ...base, status: "pending" }, now)).toEqual(["confirm", "reschedule", "cancel"]);
  });

  it("offers a bridal booking its deposit first, and hides Confirm booking", () => {
    const bridal = { ...base, status: "pending", isBridal: true, depositRequiredKobo: 9000000 } as const;
    expect(availableBookingActions(bridal, now)).toEqual(["confirm_deposit", "reschedule", "cancel"]);
    expect(availableBookingActions({ ...bridal, depositPaid: true }, now)).toEqual(["confirm", "reschedule", "cancel"]);
  });

  it("offers completed and no-show only after the start time", () => {
    expect(availableBookingActions({ ...base, status: "confirmed" }, now)).toEqual(["reschedule", "cancel"]);
    expect(availableBookingActions({ ...base, status: "confirmed", startAt: "2026-11-25T07:00:00+01:00" }, now)).toEqual([
      "mark_completed", "mark_no_show", "reschedule", "cancel",
    ]);
  });

  it("offers nothing on a closed booking", () => {
    for (const status of ["completed", "no_show", "cancelled"] as const) {
      expect(availableBookingActions({ ...base, status }, now)).toEqual([]);
    }
  });
});

describe("BOOKING_STATUS_LABEL", () => {
  it("has plain words for every status", () => {
    for (const status of BOOKING_STATUSES) expect(BOOKING_STATUS_LABEL[status]).toBeTruthy();
  });
});