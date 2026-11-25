import { ORDER_STATUSES } from "../../../shared";
import type { OrderStatus } from "./orderRules";

export type OrderFilters = { status: OrderStatus | "all"; q: string; page: number };

export const DEFAULT_ORDER_FILTERS: OrderFilters = { status: "all", q: "", page: 1 };
export const ORDER_PAGE_SIZE = 20;

// Reads the address bar. A wrong status or page number is quietly ignored
export function parseOrderFilters(params: URLSearchParams): OrderFilters {
  const status = params.get("status");
  const page = Number.parseInt(params.get("page") ?? "", 10);
  return {
    status: ORDER_STATUSES.find((candidate) => candidate === status) ?? "all",
    q: (params.get("q") ?? "").trim().slice(0, 80),
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

// Writes the address bar. Defaults are left out. openOrderId is the order whose page is open
export function toSearchParams(filters: OrderFilters, openOrderId?: string): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.q !== "") params.set("q", filters.q);
  if (filters.page > 1) params.set("page", String(filters.page));
  if (openOrderId) params.set("order", openOrderId);
  return params;
}

export function orderHref(filters: OrderFilters, openOrderId?: string): string {
  const text = toSearchParams(filters, openOrderId).toString();
  return text ? `/admin/orders?${text}` : "/admin/orders";
}

// The question we ask the server (the query part of GET /admin/orders)
export function toApiQuery(filters: OrderFilters): Record<string, string | number> {
  const query: Record<string, string | number> = { page: filters.page, pageSize: ORDER_PAGE_SIZE };
  if (filters.status !== "all") query.status = filters.status;
  if (filters.q !== "") query.q = filters.q;
  return query;
}