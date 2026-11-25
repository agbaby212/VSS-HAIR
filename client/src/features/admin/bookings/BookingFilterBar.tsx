import { useEffect, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { ChipGroup } from "../../../components/ui/ChipGroup";
import { TextField } from "../../../components/ui/FormFields";
import { BOOKING_STATUSES } from "../../../shared";
import type { BookingFilters, BookingType, BookingView, BookingWhen } from "./bookingFilters";
import { BOOKING_STATUS_LABEL, type BookingStatus } from "./bookingRules";

type Props = { filters: BookingFilters; onChange: (next: Partial<BookingFilters>) => void };

// ChipGroup uses `undefined` for "All"
const STATUS_OPTIONS = [{ value: undefined, label: "All" }, ...BOOKING_STATUSES.map((status) => ({ value: status, label: BOOKING_STATUS_LABEL[status] }))];
const TYPE_OPTIONS: { value: BookingType | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "salon", label: "Salon" },
  { value: "home", label: "Home visit" },
  { value: "bridal", label: "Bridal" },
];
const WHEN_OPTIONS: { value: BookingWhen; label: string }[] = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "all", label: "All dates" },
];
const VIEW_OPTIONS: { value: BookingView; label: string }[] = [
  { value: "list", label: "List" },
  { value: "calendar", label: "Calendar" },
];

export function BookingFilterBar({ filters, onChange }: Props) {
  // The search runs when she presses Search, not on every key
  const [text, setText] = useState(filters.q);
  useEffect(() => setText(filters.q), [filters.q]); // keeps the box right after "Clear" or Back

  return (
    <div className="space-y-4">
      <ChipGroup<BookingView> label="View" options={VIEW_OPTIONS} value={filters.view} onChange={(view) => onChange({ view: view ?? "list", page: 1, day: null })} />

      {/* "Upcoming" and "Past" only make sense in the list. The calendar shows a month */}
      {filters.view === "list" && (
        <ChipGroup<BookingWhen> label="Show" options={WHEN_OPTIONS} value={filters.when} onChange={(when) => onChange({ when: when ?? "upcoming", page: 1 })} />
      )}

      <ChipGroup<BookingType> label="Place" options={TYPE_OPTIONS} value={filters.type === "all" ? undefined : filters.type} onChange={(type) => onChange({ type: type ?? "all", page: 1 })} />

      <ChipGroup<BookingStatus>
        label="Status"
        options={STATUS_OPTIONS}
        value={filters.status === "all" ? undefined : filters.status}
        onChange={(status) => onChange({ status: status ?? "all", page: 1 })}
      />

      <form
        role="search"
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          onChange({ q: text.trim(), page: 1 });
        }}
      >
        <div className="min-w-[14rem] flex-1">
          <TextField label="Search by reference, name or phone" type="search" value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        <Button type="submit">Search</Button>
        {filters.q !== "" && (
          <Button type="button" variant="secondary" onClick={() => onChange({ q: "", page: 1 })}>
            Clear
          </Button>
        )}
      </form>
    </div>
  );
}