import { BOOKING_STATUSES } from "../../../shared";
import { isDateInRange } from "../../../lib/lagosDate";
import type { BookingStatus } from "./bookingRules";
import { monthRange, parseMonth } from "./calendar";

export const BOOKING_TYPES = ["salon", "home", "bridal"] as const; // bridal is a lens: a bridal booking can also be at home
export type BookingType = (typeof BOOKING_TYPES)[number];
export const BOOKING_WHEN = ["upcoming", "past", "all"] as const;
export type BookingWhen = (typeof BOOKING_WHEN)[number];
export type BookingView = "list" | "calendar";

export type BookingFilters = {
  view: BookingView;
  status: BookingStatus | "all";
  type: BookingType | "all";
  when: BookingWhen; // list only
  q: string;
  page: number; // list only
  month: string; // calendar only, "2026-12"
  day: string | null; // calendar only, the selected day
};

export const BOOKING_PAGE_SIZE = 20;
export const CALENDAR_PAGE_SIZE = 200; // one month in one request

export function defaultBookingFilters(today: string): BookingFilters {
  return { view: "list", status: "all", type: "all", when: "upcoming", q: "", page: 1, month: today.slice(0, 7), day: null };
}

// Reads the address bar. Anything wrong is quietly ignored
export function parseBookingFilters(params: URLSearchParams, today: string): BookingFilters {
  const base = defaultBookingFilters(today);
  const page = Number.parseInt(params.get("page") ?? "", 10);
  const month = parseMonth(params.get("month"), base.month);
  const range = monthRange(month);
  const dayText = params.get("day");
  return {
    view: params.get("view") === "calendar" ? "calendar" : "list",
    status: BOOKING_STATUSES.find((candidate) => candidate === params.get("status")) ?? "all",
    type: BOOKING_TYPES.find((candidate) => candidate === params.get("type")) ?? "all",
    when: BOOKING_WHEN.find((candidate) => candidate === params.get("when")) ?? "upcoming",
    q: (params.get("q") ?? "").trim().slice(0, 80),
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    month,
    day: dayText !== null && isDateInRange(dayText, range.from, range.to) ? dayText : null,
  };
}

// Writes the address bar. Defaults are left out. openId is the booking whose page is open
export function toSearchParams(filters: BookingFilters, today: string, openId?: string): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.view === "calendar") {
    params.set("view", "calendar");
    if (filters.month !== today.slice(0, 7)) params.set("month", filters.month);
    if (filters.day) params.set("day", filters.day);
  } else {
    if (filters.when !== "upcoming") params.set("when", filters.when);
    if (filters.page > 1) params.set("page", String(filters.page));
  }
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.type !== "all") params.set("type", filters.type);
  if (filters.q !== "") params.set("q", filters.q);
  if (openId) params.set("booking", openId);
  return params;
}

export function bookingHref(filters: BookingFilters, today: string, openId?: string): string {
  const text = toSearchParams(filters, today, openId).toString();
  return text ? `/admin/bookings?${text}` : "/admin/bookings";
}

// The question we ask the server (the query part of GET /admin/bookings). The calendar asks for the whole month
export function toApiQuery(filters: BookingFilters): Record<string, string | number> {
  const query: Record<string, string | number> = {};
  if (filters.status !== "all") query.status = filters.status;
  if (filters.type !== "all") query.type = filters.type;
  if (filters.q !== "") query.q = filters.q;
  if (filters.view === "calendar") {
    const { from, to } = monthRange(filters.month);
    return { ...query, from, to, page: 1, pageSize: CALENDAR_PAGE_SIZE };
  }
  return { ...query, when: filters.when, page: filters.page, pageSize: BOOKING_PAGE_SIZE };
}