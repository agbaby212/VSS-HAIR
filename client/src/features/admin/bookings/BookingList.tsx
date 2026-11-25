import { Link } from "react-router-dom";
import { Button } from "../../../components/ui/Button";
import { ErrorNotice } from "../../../components/ui/ErrorNotice";
import { formatDateShort, formatTime, naira } from "../../../lib/format";
import type { Booking } from "../../../shared";
import { bookingHref, type BookingFilters } from "./bookingFilters";
import { needsDeposit } from "./bookingRules";
import { BookingStatusBadge } from "./BookingStatusBadge";
import type { useAdminBookings } from "./queries";

const chip = "inline-flex rounded-full border border-cocoa px-2 py-0.5 text-sm";

export function BookingRow({ booking, href }: { booking: Booking; href: string }) {
  return (
    <li>
      <Link
        to={href}
        className="block min-h-[2.75rem] px-1 py-4 hover:bg-sand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"
      >
        <span className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span className="text-lg font-medium">
            {formatDateShort(booking.startAt)} · {formatTime(booking.startAt)}
          </span>
          <span className="font-display text-xl text-gold-deep">{naira(booking.priceKobo + booking.travelFeeKobo)}</span>
        </span>
        <span className="block">
          {booking.itemName} · {booking.customerName}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-2 text-sm">
          <BookingStatusBadge status={booking.status} />
          {booking.isBridal && <span className={chip}>Bridal</span>}
          {booking.locationType === "home" && <span className={chip}>Home visit</span>}
          {booking.status === "pending" && needsDeposit(booking) && <span className={chip}>Deposit needed</span>}
          <span>{booking.bookingRef}</span>
        </span>
      </Link>
    </li>
  );
}

type Props = {
  query: ReturnType<typeof useAdminBookings>;
  filters: BookingFilters;
  today: string;
  onPage: (page: number) => void;
};

export function BookingList({ query, filters, today, onPage }: Props) {
  if (query.isPending) {
    return (
      <div aria-busy="true" className="mt-6 space-y-3">
        <p className="sr-only" role="status">
          Loading bookings
        </p>
        {[0, 1, 2, 3].map((n) => (
          <div key={n} aria-hidden="true" className="h-20 animate-pulse bg-sand" />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="mt-6">
        <ErrorNotice error={query.error} onRetry={() => void query.refetch()} title="We could not load the bookings" />
      </div>
    );
  }

  const { data: bookings, meta } = query.data;
  const noFilters = filters.status === "all" && filters.type === "all" && filters.q === "" && filters.when === "upcoming";

  if (bookings.length === 0) {
    return (
      <p role="status" className="mt-6 max-w-prose">
        {noFilters ? "No upcoming bookings. When a customer sends a booking, it appears here." : "No bookings match. Try another filter or another search."}
      </p>
    );
  }

  return (
    <div className="mt-6">
      {/* role="status": the count is read aloud when the list changes */}
      <p role="status" className="text-sm">
        {meta.total === 1 ? "1 booking" : `${meta.total} bookings`}
        {query.isFetching ? ". Updating..." : ""}
      </p>

      <ul className="mt-2 divide-y divide-gold border-y border-gold">
        {bookings.map((booking) => (
          <BookingRow key={booking.id} booking={booking} href={bookingHref(filters, today, booking.id)} />
        ))}
      </ul>

      {meta.totalPages > 1 && (
        <nav aria-label="Booking pages" className="mt-6 flex items-center justify-between gap-3">
          <Button variant="secondary" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
            Previous
          </Button>
          <span>
            Page {meta.page} of {meta.totalPages}
          </span>
          <Button variant="secondary" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}