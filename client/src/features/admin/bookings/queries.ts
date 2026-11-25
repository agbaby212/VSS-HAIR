import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiFetchPage } from "../../../lib/api";
import { bookingSchema } from "../../../shared";
import { retryUnlessRefused } from "../retry";
import type { BookingAction } from "./bookingActionRules";
import { toApiQuery, type BookingFilters } from "./bookingFilters";

export function useAdminBookings(filters: BookingFilters, enabled = true) {
  const query = toApiQuery(filters);
  return useQuery({
    queryKey: ["admin", "bookings", query], // what we ask the server, so picking a day does not refetch
    queryFn: ({ signal }) => apiFetchPage("/admin/bookings", bookingSchema, { query, signal }),
    enabled,
    placeholderData: keepPreviousData, // keep the old list on screen while a new filter loads
    retry: retryUnlessRefused,
  });
}

export function useAdminBooking(id: string) {
  return useQuery({
    queryKey: ["admin", "booking", id],
    queryFn: ({ signal }) => apiFetch(`/admin/bookings/${encodeURIComponent(id)}`, bookingSchema, { signal }),
    retry: retryUnlessRefused,
  });
}

export function useUpdateBooking(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: BookingAction) =>
      apiFetch(`/admin/bookings/${encodeURIComponent(id)}`, bookingSchema, { method: "PATCH", body }),
    onSuccess: (booking) => {
      queryClient.setQueryData(["admin", "booking", id], booking); // the answer IS the new state
      void queryClient.invalidateQueries({ queryKey: ["admin", "bookings"] }); // lists and the calendar show it
      // A cancelled bridal booking frees a date, so the public time pickers must look again
      void queryClient.invalidateQueries({ queryKey: ["slots"] });
    },
  });
}