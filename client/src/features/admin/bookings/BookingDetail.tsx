import { Link } from "react-router-dom";
import { ErrorNotice } from "../../../components/ui/ErrorNotice";
import { formatDateLong, formatDateTime, formatTime, naira } from "../../../lib/format";
import { BookingActions } from "./BookingActions";
import { needsDeposit } from "./bookingRules";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { useAdminBooking } from "./queries";

const linkClass = "text-gold-deep underline underline-offset-4";

export function BookingDetail({ id, backHref }: { id: string; backHref: string }) {
  const query = useAdminBooking(id);

  const back = (
    <p>
      <Link to={backHref} className={linkClass}>
        Back to bookings
      </Link>
    </p>
  );

  if (query.isPending) {
    return (
      <div aria-busy="true" className="space-y-4">
        {back}
        <p className="sr-only" role="status">
          Loading the booking
        </p>
        <div aria-hidden="true" className="h-64 animate-pulse bg-sand" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="space-y-4">
        {back}
        <ErrorNotice error={query.error} onRetry={() => void query.refetch()} title="We could not load this booking" />
      </div>
    );
  }

  const booking = query.data;
  const place = [booking.address, booking.city, booking.state].filter((part): part is string => Boolean(part)).join(", ");

  return (
    <div className="max-w-2xl space-y-8">
      {back}

      <header>
        <h1 className="text-3xl">Booking {booking.bookingRef}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-2">
          <BookingStatusBadge status={booking.status} />
          {booking.isBridal && <span className="inline-flex rounded-full border border-cocoa px-2 py-0.5 text-sm">Bridal</span>}
        </p>
        <p className="mt-2 text-sm">Requested {formatDateTime(booking.createdAt)}</p>
      </header>

      <section aria-labelledby="when-title">
        <h2 id="when-title" className="text-2xl">
          When and where
        </h2>
        <p className="mt-2 text-lg font-medium">{formatDateTime(booking.startAt)}</p>
        <p className="mt-1">{booking.locationType === "home" ? "At the customer's place" : "At the salon"}</p>
        {booking.locationType === "home" && (
          <p className="mt-1">
            {place || "No address was given."}
            {booking.landmark ? ` Near ${booking.landmark}.` : ""}
          </p>
        )}
        {booking.status === "pending" && booking.holdExpiresAt && (
          <p className="mt-2">This time is held until {formatDateTime(booking.holdExpiresAt)}, then it becomes free again.</p>
        )}
      </section>

      <section aria-labelledby="customer-title">
        <h2 id="customer-title" className="text-2xl">
          Customer
        </h2>
        <p className="mt-2 text-lg font-medium">{booking.customerName}</p>
        <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
          <a href={`tel:+${booking.customerPhone}`} className={linkClass}>
            Call {booking.customerPhone}
          </a>
          {/* The phone is stored as 234XXXXXXXXXX (Section 3), which is what wa.me needs */}
          <a href={`https://wa.me/${booking.customerPhone}`} target="_blank" rel="noopener noreferrer" className={linkClass}>
            Message on WhatsApp
          </a>
        </p>
      </section>

      <section aria-labelledby="service-title">
        <h2 id="service-title" className="text-2xl">
          Service and price
        </h2>
        <dl className="mt-2 space-y-2">
          <div className="flex justify-between gap-4">
            <dt>{booking.itemName}</dt>
            <dd>{naira(booking.priceKobo)}</dd>
          </div>
          {booking.travelFeeKobo > 0 && (
            <div className="flex justify-between gap-4">
              <dt>Travel fee</dt>
              <dd>{naira(booking.travelFeeKobo)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-4 border-t border-gold pt-2 text-lg font-medium">
            <dt>Total</dt>
            <dd className="font-display text-2xl text-gold-deep">{naira(booking.priceKobo + booking.travelFeeKobo)}</dd>
          </div>
        </dl>
      </section>

      {booking.isBridal && (
        <section aria-labelledby="bridal-title">
          <h2 id="bridal-title" className="text-2xl">
            Bridal details
          </h2>
          <dl className="mt-2 space-y-1">
            <div className="flex flex-wrap gap-x-2">
              <dt className="font-medium">Event date:</dt>
              <dd>{booking.eventDate ? formatDateLong(booking.eventDate) : "Not given"}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="font-medium">Venue:</dt>
              <dd>{booking.venue ?? "Not given"}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="font-medium">Call time:</dt>
              <dd>{booking.callTime ?? "Not given"}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="font-medium">Party size:</dt>
              <dd>{booking.partySize ?? "Not given"}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="font-medium">Trial session:</dt>
              <dd>{booking.trialSession ? "Yes" : "No"}</dd>
            </div>
          </dl>
        </section>
      )}

      {booking.depositRequiredKobo > 0 && (
        <section aria-labelledby="deposit-title">
          <h2 id="deposit-title" className="text-2xl">
            Deposit
          </h2>
          <p className="mt-2">
            {booking.depositPaid
              ? booking.status === "cancelled"
                ? `Deposit of ${naira(booking.depositRequiredKobo)} confirmed before cancellation. The bridal date is now free again.`
                : `Deposit of ${naira(booking.depositRequiredKobo)} confirmed. The bridal date is blocked for other brides.`
              : booking.status === "cancelled"
                ? "This booking was cancelled before the deposit was confirmed."
                : `A deposit of ${naira(booking.depositRequiredKobo)} is due. The customer pays you by bank transfer.`}
          </p>
          {booking.status === "pending" && needsDeposit(booking) && <p className="mt-1">You can confirm this booking after you confirm the deposit.</p>}
        </section>
      )}

      {booking.notes && (
        <section aria-labelledby="notes-title">
          <h2 id="notes-title" className="text-2xl">
            Note from the customer
          </h2>
          {/* React shows this as plain text. Never put customer text into dangerouslySetInnerHTML */}
          <p className="mt-2 whitespace-pre-wrap">{booking.notes}</p>
        </section>
      )}

      <p className="text-sm">The visit lasts until {formatTime(booking.endAt)}, including travel time after it.</p>

      {/* key = id: moving to another booking starts with fresh buttons and no old messages */}
      <BookingActions key={booking.id} booking={booking} />
    </div>
  );
}