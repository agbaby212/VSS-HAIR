import { describe, expect, it } from "vitest";
import { actionForButton, adminOrderActionSchema, validateTracking } from "./orderActionRules";

describe("actionForButton", () => {
  it("turns each button into one request body", () => {
    expect(actionForButton("confirm_payment")).toEqual({ action: "confirm_payment" });
    expect(actionForButton("start_processing")).toEqual({ action: "set_status", status: "processing" });
    expect(actionForButton("mark_shipped")).toEqual({ action: "set_status", status: "shipped" });
    expect(actionForButton("mark_delivered")).toEqual({ action: "set_status", status: "delivered" });
    expect(actionForButton("cancel")).toEqual({ action: "set_status", status: "cancelled" });
  });
});

describe("adminOrderActionSchema", () => {
  it("accepts the three actions", () => {
    expect(adminOrderActionSchema.safeParse({ action: "confirm_payment" }).success).toBe(true);
    expect(adminOrderActionSchema.safeParse({ action: "set_status", status: "shipped" }).success).toBe(true);
    expect(adminOrderActionSchema.safeParse({ action: "set_tracking", courierTracking: "GIG-123456" }).success).toBe(true);
  });

  it("cannot set 'paid' through set_status", () => {
    expect(adminOrderActionSchema.safeParse({ action: "set_status", status: "paid" }).success).toBe(false);
    expect(adminOrderActionSchema.safeParse({ action: "set_status", status: "pending" }).success).toBe(false);
  });

  it("rejects an unknown action and a too-short tracking number", () => {
    expect(adminOrderActionSchema.safeParse({ action: "delete" }).success).toBe(false);
    expect(adminOrderActionSchema.safeParse({ action: "set_tracking", courierTracking: "ab" }).success).toBe(false);
  });
});

describe("validateTracking", () => {
  it("trims a good number", () => {
    expect(validateTracking("  GIG-123456 ")).toEqual({ ok: true, value: "GIG-123456" });
  });

  it("explains what is wrong", () => {
    expect(validateTracking("  ")).toEqual({ ok: false, message: "Enter the courier tracking number, at least 3 characters." });
    expect(validateTracking("x".repeat(101))).toEqual({ ok: false, message: "Keep the tracking number under 100 characters." });
  });
});