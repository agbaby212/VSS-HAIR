import { describe, expect, it } from "vitest";
import {
  actionForBookingButton, adminBookingActionSchema, lagosLocalInput, toLagosIso, validateReschedule,
} from "./bookingActionRules";

describe("actionForBookingButton", () => {
  it("turns each button into one request body", () => {
    expect(actionForBookingButton("confirm_deposit")).toEqual({ action: "confirm_deposit" });
    expect(actionForBookingButton("confirm")).toEqual({ action: "set_status", status: "confirmed" });
    expect(actionForBookingButton("mark_completed")).toEqual({ action: "set_status", status: "completed" });
    expect(actionForBookingButton("mark_no_show")).toEqual({ action: "set_status", status: "no_show" });
    expect(actionForBookingButton("cancel")).toEqual({ action: "set_status", status: "cancelled" });
  });
});

describe("adminBookingActionSchema", () => {
  it("accepts the three actions", () => {
    expect(adminBookingActionSchema.safeParse({ action: "confirm_deposit" }).success).toBe(true);
    expect(adminBookingActionSchema.safeParse({ action: "set_status", status: "confirmed" }).success).toBe(true);
    expect(adminBookingActionSchema.safeParse({ action: "reschedule", startAt: "2026-12-02T10:30:00+01:00" }).success).toBe(true);
  });

  it("cannot move a booking back to pending, and needs a real time with an offset to reschedule", () => {
    expect(adminBookingActionSchema.safeParse({ action: "set_status", status: "pending" }).success).toBe(false);
    expect(adminBookingActionSchema.safeParse({ action: "reschedule", startAt: "2026-12-02T10:30" }).success).toBe(false);
    expect(adminBookingActionSchema.safeParse({ action: "delete" }).success).toBe(false);
  });
});

describe("Lagos time for the reschedule box", () => {
  it("turns a typed time into an ISO time with +01:00", () => {
    expect(toLagosIso("2026-12-02T10:30")).toBe("2026-12-02T10:30:00+01:00");
  });

  it("refuses anything that is not a date and time", () => {
    expect(toLagosIso("")).toBeNull();
    expect(toLagosIso("2026-12-02")).toBeNull();
    expect(toLagosIso("tomorrow at 10")).toBeNull();
  });

  it("writes a moment back in Lagos time", () => {
    expect(lagosLocalInput(Date.parse("2026-12-02T10:30:00+01:00"))).toBe("2026-12-02T10:30");
    // 23:30 UTC on 1 December is 00:30 on 2 December in Lagos
    expect(lagosLocalInput(Date.parse("2026-12-01T23:30:00Z"))).toBe("2026-12-02T00:30");
  });
});

describe("validateReschedule", () => {
  const now = Date.parse("2026-11-25T10:00:00+01:00");

  it("accepts a future time", () => {
    expect(validateReschedule("2026-12-02T10:30", now)).toEqual({ ok: true, startAt: "2026-12-02T10:30:00+01:00" });
  });

  it("explains a past time and an empty box", () => {
    expect(validateReschedule("2026-11-25T09:00", now)).toEqual({ ok: false, message: "Choose a time in the future." });
    expect(validateReschedule("", now)).toEqual({ ok: false, message: "Choose a date and a time." });
  });
});