import { describe, expect, it } from "vitest";
import { DEFAULT_ORDER_FILTERS, orderHref, parseOrderFilters, toApiQuery, toSearchParams } from "./orderFilters";

describe("parseOrderFilters", () => {
  it("reads a good address", () => {
    expect(parseOrderFilters(new URLSearchParams("status=paid&q=%20ada%20&page=3"))).toEqual({ status: "paid", q: "ada", page: 3 });
  });

  it("falls back to the defaults for nonsense", () => {
    expect(parseOrderFilters(new URLSearchParams("status=hacked&page=-2"))).toEqual(DEFAULT_ORDER_FILTERS);
    expect(parseOrderFilters(new URLSearchParams("page=abc"))).toEqual(DEFAULT_ORDER_FILTERS);
    expect(parseOrderFilters(new URLSearchParams(""))).toEqual(DEFAULT_ORDER_FILTERS);
  });

  it("limits the search text to 80 characters", () => {
    expect(parseOrderFilters(new URLSearchParams(`q=${"x".repeat(200)}`)).q).toHaveLength(80);
  });
});

describe("toSearchParams and orderHref", () => {
  it("leaves defaults out", () => {
    expect(toSearchParams(DEFAULT_ORDER_FILTERS).toString()).toBe("");
    expect(orderHref(DEFAULT_ORDER_FILTERS)).toBe("/admin/orders");
  });

  it("keeps the filters when an order is opened", () => {
    const filters = { status: "paid", q: "ada", page: 2 } as const;
    expect(orderHref(filters, "abc")).toBe("/admin/orders?status=paid&q=ada&page=2&order=abc");
  });
});

describe("toApiQuery", () => {
  it("always asks for a page and a page size, and adds only the filters in use", () => {
    expect(toApiQuery(DEFAULT_ORDER_FILTERS)).toEqual({ page: 1, pageSize: 20 });
    expect(toApiQuery({ status: "shipped", q: "ada", page: 2 })).toEqual({ page: 2, pageSize: 20, status: "shipped", q: "ada" });
  });
});