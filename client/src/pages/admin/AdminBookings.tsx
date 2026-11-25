import { useEffect, useMemo, useState } from "react";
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
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setToday(lagosDateString(Date.now())), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const todayForParsing = today ?? "1970-01-01";
  const filters = useMemo(() => parseBookingFilters(params, todayForParsing), [params, todayForParsing]);
  const openId = params.get("booking");

  // The list query only matters when the list or calendar is on screen, but hooks must always run
  const query = useAdminBookings(filters, today !== null);

  if (today === null) {
    return (
      <div aria-busy="true" className="max-w-3xl">
        <p role="status">Loading bookings...</p>
      </div>
    );
  }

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