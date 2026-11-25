import { describe, expect, it } from "vitest";
import { applyOrderAction, type EngineOrder } from "./orderEngine";

const now = "2026-11-25T10:00:00+01:00";
const pending: EngineOrder = { status: "pending", fulfilment: "delivery", paidAt: null, holdExpiresAt: "2026-11-26T10:00:00+01:00" };

describe("confirm_payment", () => {
  it("makes a pending order paid, records the time and ends the hold", () => {
    const result = applyOrderAction(pending, { action: "confirm_payment" }, now);
    expect(result).toEqual({ ok: true, order: { ...pending, status: "paid", paidAt: now, holdExpiresAt: null } });
  });

  it("changes nothing when confirmed twice", () => {
    const paid: EngineOrder = { ...pending, status: "paid", paidAt: now, holdExpiresAt: null };
    const result = applyOrderAction(paid, { action: "confirm_payment" }, "2026-11-25T12:00:00+01:00");
    expect(result).toEqual({ ok: true, order: paid }); // paidAt keeps its first value
  });

  it("refuses a cancelled order", () => {
    const result = applyOrderAction({ ...pending, status: "cancelled" }, { action: "confirm_payment" }, now);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.httpStatus).toBe(422);
  });
});

describe("set_status", () => {
  it("allows the next step", () => {
    const paid: EngineOrder = { ...pending, status: "paid", paidAt: now };
    const result = applyOrderAction(paid, { action: "set_status", status: "processing" }, now);
    expect(result.ok && result.order.status).toBe("processing");
  });

  it("refuses a skipped step, in words", () => {
    const paid: EngineOrder = { ...pending, status: "paid", paidAt: now };
    const result = applyOrderAction(paid, { action: "set_status", status: "delivered" }, now);
    expect(result).toEqual({
      ok: false, httpStatus: 422, code: "INVALID_STATUS_TRANSITION", message: "This order cannot move from Paid to Delivered.",
    });
  });

  it("refuses to cancel a shipped order and to move a closed order", () => {
    expect(applyOrderAction({ ...pending, status: "shipped" }, { action: "set_status", status: "cancelled" }, now).ok).toBe(false);
    expect(applyOrderAction({ ...pending, status: "delivered" }, { action: "set_status", status: "shipped" }, now).ok).toBe(false);
  });

  it("ends the hold when a pending order is cancelled", () => {
    const result = applyOrderAction(pending, { action: "set_status", status: "cancelled" }, now);
    expect(result.ok && result.order.holdExpiresAt).toBeNull();
  });
});

describe("set_tracking", () => {
  it("saves a number on a delivery order that is processing", () => {
    const result = applyOrderAction({ ...pending, status: "processing" }, { action: "set_tracking", courierTracking: "GIG-123456" }, now);
    expect(result.ok && result.order.courierTracking).toBe("GIG-123456");
  });

  it("refuses it on a pickup order, or before processing", () => {
    expect(applyOrderAction({ ...pending, status: "processing", fulfilment: "pickup" }, { action: "set_tracking", courierTracking: "GIG-1" }, now).ok).toBe(false);
    expect(applyOrderAction(pending, { action: "set_tracking", courierTracking: "GIG-123456" }, now).ok).toBe(false);
  });
});