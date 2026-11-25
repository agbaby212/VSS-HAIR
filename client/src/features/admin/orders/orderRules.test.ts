import { describe, expect, it } from "vitest";
import { ORDER_STATUSES } from "../../../shared";
import { availableActions, canSetTracking, isValidStatusMove, ORDER_STATUS_LABEL } from "./orderRules";

describe("isValidStatusMove", () => {
  it("allows the moves in Section 3", () => {
    expect(isValidStatusMove("pending", "paid")).toBe(true);
    expect(isValidStatusMove("pending", "cancelled")).toBe(true);
    expect(isValidStatusMove("paid", "processing")).toBe(true);
    expect(isValidStatusMove("paid", "cancelled")).toBe(true);
    expect(isValidStatusMove("processing", "shipped")).toBe(true);
    expect(isValidStatusMove("processing", "cancelled")).toBe(true);
    expect(isValidStatusMove("shipped", "delivered")).toBe(true);
  });

  it("refuses everything else", () => {
    expect(isValidStatusMove("pending", "shipped")).toBe(false); // cannot skip payment
    expect(isValidStatusMove("paid", "delivered")).toBe(false); // cannot skip steps
    expect(isValidStatusMove("shipped", "cancelled")).toBe(false);
    expect(isValidStatusMove("delivered", "cancelled")).toBe(false);
    expect(isValidStatusMove("cancelled", "paid")).toBe(false); // cannot come back
    expect(isValidStatusMove("paid", "pending")).toBe(false); // cannot go backwards
  });
});

describe("availableActions", () => {
  it("offers only the moves that make sense", () => {
    expect(availableActions({ status: "pending" })).toEqual(["confirm_payment", "cancel"]);
    expect(availableActions({ status: "paid" })).toEqual(["start_processing", "cancel"]);
    expect(availableActions({ status: "processing" })).toEqual(["mark_shipped", "cancel"]);
    expect(availableActions({ status: "shipped" })).toEqual(["mark_delivered"]);
  });

  it("offers nothing on a closed order", () => {
    expect(availableActions({ status: "delivered" })).toEqual([]);
    expect(availableActions({ status: "cancelled" })).toEqual([]);
  });
});

describe("canSetTracking", () => {
  it("is for delivery orders that are processing or shipped", () => {
    expect(canSetTracking({ status: "processing", fulfilment: "delivery" })).toBe(true);
    expect(canSetTracking({ status: "shipped", fulfilment: "delivery" })).toBe(true);
  });

  it("is not for pickup orders or other statuses", () => {
    expect(canSetTracking({ status: "processing", fulfilment: "pickup" })).toBe(false);
    expect(canSetTracking({ status: "pending", fulfilment: "delivery" })).toBe(false);
    expect(canSetTracking({ status: "delivered", fulfilment: "delivery" })).toBe(false);
  });
});

describe("ORDER_STATUS_LABEL", () => {
  it("has plain words for every status", () => {
    for (const status of ORDER_STATUSES) expect(ORDER_STATUS_LABEL[status]).toBeTruthy();
    expect(ORDER_STATUS_LABEL.pending).toBe("Awaiting payment");
  });
});