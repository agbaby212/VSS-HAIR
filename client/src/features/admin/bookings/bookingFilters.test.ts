import { describe, expect, it } from "vitest";
import { bookingHref, defaultBookingFilters, parseBookingFilters, toApiQuery, toSearchParams } from "./bookingFilters";

const today = "2026-11-25";
const defaults = defaultBookingFilters(today);

describe("parseBookingFilters", () => {
  it("reads a good list address", () => {
    expect(parseBookingFilters(new URLSearchParams("status=confirmed&type=bridal&when=past&q=%20ada%20&page=3"), today)).toMatchObject({
      view: "list", status: "confirmed", type: "bridal", when: "past", q: "ada", page: 3,
    });
  });

  it("reads a calendar address with a month and a day", () => {
    expect(parseBookingFilters(new URLSearchParams("view=calendar&month=2026-12&day=2026-12-09"), today)).toMatchObject({
      view: "calendar", month: "2026-12", day: "2026-12-09",
    });
  });

  it("ignores nonsense", () => {
    expect(parseBookingFilters(new URLSearchParams("status=hacked&type=x&when=never&page=-2&view=wall"), today)).toEqual(defaults);
    expect(parseBookingFilters(new URLSearchParams("view=calendar&month=2026-12&day=2027-01-05"), today).day).toBeNull(); // not in that month
    expect(parseBookingFilters(new URLSearchParams("month=nope"), today).month).toBe("2026-11");
  });
});

describe("toSearchParams and bookingHref", () => {
  it("leaves defaults out", () => {
    expect(toSearchParams(defaults, today).toString()).toBe("");
    expect(bookingHref(defaults, today)).toBe("/admin/bookings");
  });

  it("keeps the view when a booking is opened", () => {
    const filters = { ...defaults, view: "calendar", month: "2026-12", day: "2026-12-09", status: "confirmed" } as const;
    expect(bookingHref(filters, today, "abc")).toBe("/admin/bookings?view=calendar&month=2026-12&day=2026-12-09&status=confirmed&booking=abc");
  });

  it("leaves out the current month in the calendar", () => {
    expect(toSearchParams({ ...defaults, view: "calendar" }, today).toString()).toBe("view=calendar");
  });
});

describe("toApiQuery", () => {
  it("asks the list for a page, the 'when' and only the filters in use", () => {
    expect(toApiQuery(defaults)).toEqual({ when: "upcoming", page: 1, pageSize: 20 });
    expect(toApiQuery({ ...defaults, type: "home", q: "ada", page: 2 })).toEqual({ when: "upcoming", page: 2, pageSize: 20, type: "home", q: "ada" });
  });

  it("asks the calendar for the whole month, and not for a day", () => {
    const filters = { ...defaults, view: "calendar", month: "2026-12", day: "2026-12-09" } as const;
    expect(toApiQuery(filters)).toEqual({ from: "2026-12-01", to: "2026-12-31", page: 1, pageSize: 200 });
    // choosing another day must not change the question, so it does not send a new request
    expect(toApiQuery({ ...filters, day: "2026-12-10" })).toEqual(toApiQuery(filters));
  });
});