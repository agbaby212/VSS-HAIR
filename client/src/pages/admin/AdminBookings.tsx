import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { BookingCalendar } from "../../features/admin/bookings/BookingCalendar";
import { BookingDetail } from "../../features/admin/bookings/BookingDetail";
import { BookingFilterBar } from "../../features/admin/bookings/BookingFilterBar";
import { BookingList } from "../../features/admin/bookings/BookingList";
import { bookingHref, parseBookingFilters, toSearchParams, type BookingFilters } from "../../features/admin/bookings/bookingFilters";
import { useAdminBookings } from "../../features/admin/bookings/queries";
import { lagosDateString } from "../../lib/lagosDate";
import { useDocumentTitle } from "../../lib/useDocumentTitle";

export default function AdminBookings() {
  useDocumentTitle("Bookings");
  const [params, setParams] = useSearchParams();
  const today = lagosDateString(Date.now()); // Lagos "today", not the phone's
  const filters = useMemo(() => parseBookingFilters(params, today), [params, today]);
  const openId = params.get("booking");

  // The list query only matters when the list or calendar is on screen, but hooks must always run
  const query = useAdminBookings(filters);

  function change(next: Partial<BookingFilters>) {
    setParams(toSearchParams({ ...filters, ...next }, today)); // writes the filters into the address, and closes any open booking
  }

  if (openId) return <BookingDetail id={openId} backHref={bookingHref(filters, today)} />;

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl">Bookings</h1>
      <div className="mt-4">
        <BookingFilterBar filters={filters} onChange={change} />
      </div>
      {filters.view === "calendar" ? (
        <BookingCalendar query={query} filters={filters} today={today} onChange={change} />
      ) : (
        <BookingList query={query} filters={filters} today={today} onPage={(page) => change({ page })} />
      )}
    </div>
  );
}