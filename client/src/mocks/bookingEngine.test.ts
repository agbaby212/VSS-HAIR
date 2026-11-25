import { describe, expect, it } from "vitest";
import { applyBookingAction, type BookingContext, type EngineBooking } from "./bookingEngine";

const now = "2026-11-25T10:00:00+01:00";
const ms = (iso: string) => Date.parse(iso);

// A 90-minute salon visit on 2 December (no travel buffer, so blockStart is the start)
const salon: EngineBooking = {
  status: "pending", startAt: "2026-12-02T10:00:00+01:00", endAt: "2026-12-02T11:30:00+01:00", blockStart: ms("2026-12-02T10:00:00+01:00"),
  isBridal: false, depositRequiredKobo: 0, depositPaid: false, eventDate: null, holdExpiresAt: "2026-11-26T10:00:00+01:00",
};
// A bridal home visit: 4 hours plus 90 minutes of travel on each side
const bridal: EngineBooking = {
  status: "pending", startAt: "2027-01-10T08:00:00+01:00", endAt: "2027-01-10T13:30:00+01:00", blockStart: ms("2027-01-10T06:30:00+01:00"),
  isBridal: true, depositRequiredKobo: 9000000, depositPaid: false, eventDate: "2027-01-11", holdExpiresAt: "2026-11-27T10:00:00+01:00",
};
const context: BookingContext = { now, busy: [], bridalBlocks: [] };

describe("confirm_deposit", () => {
  it("records the deposit, ends the hold and asks the caller to block the bridal date", () => {
    const result = applyBookingAction(bridal, { action: "confirm_deposit" }, context);
    expect(result.ok && result.booking).toMatchObject({ depositPaid: true, holdExpiresAt: null, status: "pending" });
    expect(result.ok && result.effects).toEqual({ addBridalBlock: "2027-01-11" });
  });

  it("changes nothing when confirmed twice", () => {
    const paid = { ...bridal, depositPaid: true, holdExpiresAt: null };
    expect(applyBookingAction(paid, { action: "confirm_deposit" }, context)).toEqual({ ok: true, booking: paid, effects: {} });
  });

  it("refuses a booking that needs no deposit (422)", () => {
    const result = applyBookingAction(salon, { action: "confirm_deposit" }, context);
    expect(result).toMatchObject({ ok: false, httpStatus: 422, code: "INVALID_STATUS_TRANSITION" });
  });

  it("refuses a closed booking (422)", () => {
    expect(applyBookingAction({ ...bridal, status: "cancelled" }, { action: "confirm_deposit" }, context)).toMatchObject({ ok: false, httpStatus: 422 });
  });

  it("refuses a second bride when the date is already blocked (409 CONFLICT)", () => {
    const result = applyBookingAction(bridal, { action: "confirm_deposit" }, { ...context, bridalBlocks: ["2027-01-11"] });
    expect(result).toMatchObject({ ok: false, httpStatus: 409, code: "CONFLICT" });
  });
});

describe("set_status", () => {
  it("confirms a normal pending booking and ends its hold", () => {
    const result = applyBookingAction(salon, { action: "set_status", status: "confirmed" }, context);
    expect(result.ok && result.booking).toMatchObject({ status: "confirmed", holdExpiresAt: null });
  });

  it("will not confirm a bridal booking before its deposit (422), but will after", () => {
    const refused = applyBookingAction(bridal, { action: "set_status", status: "confirmed" }, context);
    expect(refused).toMatchObject({ ok: false, httpStatus: 422, message: "Confirm the deposit before you confirm this booking." });
    const after = applyBookingAction({ ...bridal, depositPaid: true }, { action: "set_status", status: "confirmed" }, context);
    expect(after.ok).toBe(true);
  });

  it("refuses a wrong move, in words (422)", () => {
    expect(applyBookingAction(salon, { action: "set_status", status: "completed" }, context)).toEqual({
      ok: false, httpStatus: 422, code: "INVALID_STATUS_TRANSITION", message: "This booking cannot move from Awaiting confirmation to Completed.",
    });
    expect(applyBookingAction({ ...salon, status: "completed" }, { action: "set_status", status: "cancelled" }, context).ok).toBe(false);
  });

  it("will not close a booking that has not happened yet (422), but will after the start time", () => {
    const confirmed = { ...salon, status: "confirmed" } as const;
    expect(applyBookingAction(confirmed, { action: "set_status", status: "completed" }, context)).toMatchObject({
      ok: false, httpStatus: 422, message: "This appointment has not happened yet.",
    });
    const later = { ...context, now: "2026-12-02T12:00:00+01:00" };
    expect(applyBookingAction(confirmed, { action: "set_status", status: "completed" }, later).ok).toBe(true);
    expect(applyBookingAction(confirmed, { action: "set_status", status: "no_show" }, later).ok).toBe(true);
  });

  it("frees the bridal date when a bridal booking with a confirmed deposit is cancelled", () => {
    const paid = { ...bridal, depositPaid: true, status: "confirmed" } as const;
    const result = applyBookingAction(paid, { action: "set_status", status: "cancelled" }, context);
    expect(result.ok && result.effects).toEqual({ removeBridalBlock: "2027-01-11" });
  });

  it("does not touch the bridal blocks when no deposit was confirmed", () => {
    const result = applyBookingAction(bridal, { action: "set_status", status: "cancelled" }, context);
    expect(result.ok && result.effects).toEqual({});
  });
});

describe("reschedule", () => {
  it("moves the booking and keeps its length and its travel time", () => {
    const result = applyBookingAction(bridal, { action: "reschedule", startAt: "2027-01-12T09:00:00+01:00" }, context);
    expect(result.ok && result.booking).toMatchObject({ startAt: "2027-01-12T09:00:00+01:00", endAt: "2027-01-12T14:30:00+01:00" });
    expect(result.ok && result.booking.blockStart).toBe(ms("2027-01-12T07:30:00+01:00")); // still 90 minutes of travel before
  });

  it("refuses a clash with another booking, travel time included (409 SLOT_TAKEN)", () => {
    // Another booking starts at 12:00. The new visit runs 10:00 to 11:30, but a 90-minute buffer after it would not apply here (no buffer)
    const other = { start: ms("2026-12-02T11:00:00+01:00"), end: ms("2026-12-02T12:00:00+01:00") };
    const result = applyBookingAction(salon, { action: "reschedule", startAt: "2026-12-02T10:30:00+01:00" }, { ...context, busy: [other] });
    expect(result).toMatchObject({ ok: false, httpStatus: 409, code: "SLOT_TAKEN" });
  });

  it("allows a time that only touches another booking", () => {
    const other = { start: ms("2026-12-02T11:30:00+01:00"), end: ms("2026-12-02T12:30:00+01:00") };
    expect(applyBookingAction(salon, { action: "reschedule", startAt: "2026-12-02T10:00:00+01:00" }, { ...context, busy: [other] }).ok).toBe(true);
  });

  it("refuses a time in the past (400 VALIDATION_ERROR)", () => {
    const result = applyBookingAction(salon, { action: "reschedule", startAt: "2026-11-24T10:00:00+01:00" }, context);
    expect(result).toMatchObject({ ok: false, httpStatus: 400, code: "VALIDATION_ERROR", details: [{ path: "startAt" }] });
  });

  it("refuses a closed booking (422)", () => {
    expect(applyBookingAction({ ...salon, status: "completed" }, { action: "reschedule", startAt: "2026-12-09T10:00:00+01:00" }, context)).toMatchObject({
      ok: false, httpStatus: 422, code: "INVALID_STATUS_TRANSITION",
    });
  });
});