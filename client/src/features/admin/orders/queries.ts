import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiFetchPage } from "../../../lib/api";
import { orderSchema } from "../../../shared";
import { retryUnlessRefused } from "../retry";
import type { OrderAction } from "./orderActionRules";
import { toApiQuery, type OrderFilters } from "./orderFilters";

export function useAdminOrders(filters: OrderFilters) {
  return useQuery({
    queryKey: ["admin", "orders", filters], // Section 9
    queryFn: ({ signal }) => apiFetchPage("/admin/orders", orderSchema, { query: toApiQuery(filters), signal }),
    placeholderData: keepPreviousData, // keep the old list on screen while a new filter loads
    retry: retryUnlessRefused,
  });
}

export function useAdminOrder(id: string) {
  return useQuery({
    queryKey: ["admin", "order", id],
    queryFn: ({ signal }) => apiFetch(`/admin/orders/${encodeURIComponent(id)}`, orderSchema, { signal }),
    retry: retryUnlessRefused,
  });
}

export function useUpdateOrder(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: OrderAction) =>
      apiFetch(`/admin/orders/${encodeURIComponent(id)}`, orderSchema, { method: "PATCH", body }),
    onSuccess: (order) => {
      queryClient.setQueryData(["admin", "order", id], order); // the answer IS the new state
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }); // the list shows the new status
    },
  });
}