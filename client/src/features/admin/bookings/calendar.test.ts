import { describe, expect, it } from "vitest";
import { daysInMonth, groupByDay, leadingBlanks, monthRange, monthTitle, parseMonth, shiftMonth } from "./calendar";

describe("parseMonth", () => {
  it("accepts a month and ignores anything else", () => {
    expect(parseMonth("2026-12", "2026-11")).toBe("2026-12");
    expect(parseMonth("2026-13", "2026-11")).toBe("2026-11");
    expect(parseMonth("December", "2026-11")).toBe("2026-11");
    expect(parseMonth(null, "2026-11")).toBe("2026-11");
  });
});

describe("monthRange and daysInMonth", () => {
  it("finds the last day, leap years included", () => {
    expect(monthRange("2026-12")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(monthRange("2026-02").to).toBe("2026-02-28");
    expect(monthRange("2028-02").to).toBe("2028-02-29");
    expect(daysInMonth("2026-11")).toHaveLength(30);
    expect(daysInMonth("2026-11")[0]).toBe("2026-11-01");
  });
});

describe("shiftMonth", () => {
  it("crosses the year end in both directions", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-05", 0)).toBe("2026-05");
  });
});

describe("leadingBlanks", () => {
  it("counts the empty cells before the 1st when the week starts on Monday", () => {
    expect(leadingBlanks("2026-12")).toBe(1); // 1 December 2026 is a Tuesday
    expect(leadingBlanks("2026-11")).toBe(6); // 1 November 2026 is a Sunday
    expect(leadingBlanks("2026-06")).toBe(0); // 1 June 2026 is a Monday
  });
});

describe("monthTitle", () => {
  it("is words", () => {
    expect(monthTitle("2026-12")).toContain("December");
    expect(monthTitle("2026-12")).toContain("2026");
  });
});

describe("groupByDay", () => {
  it("groups by Lagos date and sorts each day by time", () => {
    const groups = groupByDay([
      { id: "late", startAt: "2026-12-02T23:30:00+01:00" },
      { id: "early", startAt: "2026-12-02T09:00:00+01:00" },
      { id: "next", startAt: "2026-12-03T00:30:00+01:00" },
    ]);
    expect(groups["2026-12-02"].map((item) => item.id)).toEqual(["early", "late"]);
    expect(groups["2026-12-03"].map((item) => item.id)).toEqual(["next"]);
  });
});