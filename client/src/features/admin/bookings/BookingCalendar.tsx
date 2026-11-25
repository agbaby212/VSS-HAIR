import { Button } from "../../../components/ui/Button";
import { ErrorNotice } from "../../../components/ui/ErrorNotice";
import { formatDateLong } from "../../../lib/format";
import type { Booking } from "../../../shared";
import { bookingHref, type BookingFilters } from "./bookingFilters";
import { BookingRow } from "./BookingList";
import { daysInMonth, groupByDay, leadingBlanks, monthTitle, shiftMonth } from "./calendar";
import type { useAdminBookings } from "./queries";

type Props = {
  query: ReturnType<typeof useAdminBookings>;
  filters: BookingFilters;
  today: string;
  onChange: (next: Partial<BookingFilters>) => void;
};

const WEEKDAYS = [
  { short: "Mo", long: "Monday" }, { short: "Tu", long: "Tuesday" }, { short: "We", long: "Wednesday" },
  { short: "Th", long: "Thursday" }, { short: "Fr", long: "Friday" }, { short: "Sa", long: "Saturday" }, { short: "Su", long: "Sunday" },
];

export function BookingCalendar({ query, filters, today, onChange }: Props) {
  const { month, day } = filters;

  const goTo = (next: string) => onChange({ month: next, day: null });

  // The month's cells: blanks, then the days, then blanks to finish the last week
  const cells: (string | null)[] = [...Array<null>(leadingBlanks(month)).fill(null), ...daysInMonth(month)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));

  // Cancelled bookings are hidden here unless that is exactly what she asked for
  const visible: Booking[] = (query.data?.data ?? []).filter((booking) => filters.status === "cancelled" || booking.status !== "cancelled");
  const byDay = groupByDay(visible);
  const dayList = day ? (byDay[day] ?? []) : [];

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" aria-label="Previous month" onClick={() => goTo(shiftMonth(month, -1))}>
          ‹
        </Button>
        <h2 className="text-2xl">{monthTitle(month)}</h2>
        <Button variant="secondary" aria-label="Next month" onClick={() => goTo(shiftMonth(month, 1))}>
          ›
        </Button>
        <Button variant="secondary" onClick={() => onChange({ month: today.slice(0, 7), day: today })}>
          Today
        </Button>
      </div>

      {query.isError && (
        <div className="mt-4">
          <ErrorNotice error={query.error} onRetry={() => void query.refetch()} title="We could not load the calendar" />
        </div>
      )}

      {/* role="status": read aloud when the month or filter changes */}
      <p role="status" className="mt-3 text-sm">
        {query.isPending
          ? "Loading the calendar"
          : `${visible.length} ${visible.length === 1 ? "booking" : "bookings"} in ${monthTitle(month)}${query.isFetching ? ". Updating..." : ""}`}
      </p>
      {filters.status !== "cancelled" && <p className="text-sm">Cancelled bookings are hidden here. Choose the Cancelled status to see them.</p>}

      <table className="mt-3 w-full table-fixed border-collapse">
        <caption className="sr-only">{monthTitle(month)}. Choose a day to see its bookings.</caption>
        <thead>
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th key={weekday.long} scope="col" className="py-1 text-sm font-medium">
                <span aria-hidden="true">{weekday.short}</span>
                <span className="sr-only">{weekday.long}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, weekIndex) => (
            <tr key={weekIndex}>
              {week.map((date, cellIndex) => {
                if (!date) return <td key={cellIndex} aria-hidden="true" />;
                const count = byDay[date]?.length ?? 0;
                const selected = date === day;
                const isToday = date === today;
                return (
                  <td key={date} className="p-0.5">
                    <button
                      type="button"
                      aria-pressed={selected}
                      aria-label={`${formatDateLong(date)}, ${count} ${count === 1 ? "booking" : "bookings"}${isToday ? ", today" : ""}`}
                      onClick={() => onChange({ day: selected ? null : date })}
                      className={
                        "flex min-h-[3rem] w-full flex-col items-center justify-center border-2 " +
                        (selected ? "border-cocoa bg-cocoa text-ivory " : isToday ? "border-gold-deep " : "border-sand ") +
                        "hover:bg-sand hover:text-espresso"
                      }
                    >
                      <span className={isToday ? "font-bold" : ""}>{Number(date.slice(8))}</span>
                      {/* The number is the clue, not a colour */}
                      <span className="text-xs">{count > 0 ? count : "\u00a0"}</span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <section aria-labelledby="day-title" className="mt-6">
        <h3 id="day-title" className="text-xl">
          {day ? formatDateLong(day) : "Choose a day"}
        </h3>
        {!day && <p className="mt-2">Tap a day to see its bookings.</p>}
        {day && dayList.length === 0 && <p className="mt-2">No bookings on this day.</p>}
        {dayList.length > 0 && (
          <ul className="mt-2 divide-y divide-gold border-y border-gold">
            {dayList.map((booking) => (
              <BookingRow key={booking.id} booking={booking} href={bookingHref(filters, today, booking.id)} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}