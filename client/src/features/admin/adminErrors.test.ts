import { describe, expect, it } from "vitest";
import { describeAdminFailure } from "./adminErrors";

describe("describeAdminFailure", () => {
  it("shows the server's own message for a known problem", () => {
    expect(describeAdminFailure({ code: "INVALID_STATUS_TRANSITION", message: "This order cannot move from Paid to Delivered." })).toBe(
      "This order cannot move from Paid to Delivered.",
    );
    expect(describeAdminFailure({ code: "NOT_FOUND", message: "We could not find that order" })).toBe("We could not find that order");
  });

  it("writes its own words for a server crash and a rate limit", () => {
    expect(describeAdminFailure({ code: "INTERNAL_ERROR", message: "boom" })).toContain("Something went wrong");
    expect(describeAdminFailure({ code: "RATE_LIMITED", message: "x" })).toContain("Too many requests");
  });

  it("explains a network failure", () => {
    expect(describeAdminFailure(new Error("Failed to fetch"))).toContain("internet connection");
    expect(describeAdminFailure(undefined)).toContain("internet connection");
  });
});