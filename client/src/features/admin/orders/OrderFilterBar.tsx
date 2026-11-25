import { useEffect, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { TextField } from "../../../components/ui/FormFields";
import { ORDER_STATUSES } from "../../../shared";
import type { OrderFilters } from "./orderFilters";
import { ORDER_STATUS_LABEL } from "./orderRules";

type Props = { filters: OrderFilters; onChange: (next: Partial<OrderFilters>) => void };

const OPTIONS = [{ value: "all", label: "All" }, ...ORDER_STATUSES.map((status) => ({ value: status, label: ORDER_STATUS_LABEL[status] }))] as const;

export function OrderFilterBar({ filters, onChange }: Props) {
  // The search runs when she presses Search, not on every key
  const [text, setText] = useState(filters.q);
  useEffect(() => setText(filters.q), [filters.q]); // keeps the box right after "Clear" or Back

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="font-medium">Show</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {OPTIONS.map((option) => (
            <label key={option.value}>
              <input
                type="radio"
                name="order-status"
                value={option.value}
                checked={filters.status === option.value}
                onChange={() => onChange({ status: option.value, page: 1 })}
                className="peer sr-only"
              />
              <span
                className={
                  "flex min-h-[2.75rem] cursor-pointer items-center rounded-full border-2 border-cocoa px-4 " +
                  "peer-checked:bg-cocoa peer-checked:text-ivory " +
                  "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-deep"
                }
              >
                {option.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <form
        role="search"
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          onChange({ q: text.trim(), page: 1 });
        }}
      >
        <div className="min-w-[14rem] flex-1">
          <TextField label="Search by order number, name or phone" type="search" value={text} onChange={(event) => setText(event.target.value)} />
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