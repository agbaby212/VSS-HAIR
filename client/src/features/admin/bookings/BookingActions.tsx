import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { TextField } from "../../../components/ui/FormFields";
import { formatDateLong, naira } from "../../../lib/format";
import type { Booking } from "../../../shared";
import { describeAdminFailure } from "../adminErrors";
import {
  actionForBookingButton, BOOKING_DONE_MESSAGE, lagosLocalInput, validateReschedule, type BookingAction,
} from "./bookingActionRules";
import { availableBookingActions, BOOKING_ACTION_LABEL, type BookingUiAction } from "./bookingRules";
import { useUpdateBooking } from "./queries";

type Question = "confirm_deposit" | "cancel" | "mark_no_show" | "reschedule";

export function BookingActions({ booking }: { booking: Booking }) {
  const update = useUpdateBooking(booking.id);
  const [asking, setAsking] = useState<Question | null>(null); // which question or form is open
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [local, setLocal] = useState(lagosLocalInput(Date.parse(booking.startAt))); // the new time, typed in Lagos time
  const [timeProblem, setTimeProblem] = useState<string | null>(null);
  const [rescheduleMin, setRescheduleMin] = useState<string>();

  const buttons = availableBookingActions(booking, new Date().toISOString());
  const busy = update.isPending;

  async function run(body: BookingAction, success: string) {
    setProblem(null);
    setDone(null);
    try {
      await update.mutateAsync(body); // on success the booking in the cache changes, and so do the buttons
      setAsking(null);
      setDone(success);
    } catch (error) {
      setProblem(describeAdminFailure(error)); // nothing on screen changes
    }
  }

  function press(button: BookingUiAction) {
    setProblem(null);
    setDone(null);
    if (button === "reschedule") {
      setTimeProblem(null);
      setRescheduleMin(lagosLocalInput(Date.now()));
      setAsking("reschedule");
    } else if (button === "confirm_deposit" || button === "cancel" || button === "mark_no_show") {
      setAsking(button); // money, cancelling and a no-show cannot be undone, so they ask first
    } else {
      void run(actionForBookingButton(button), BOOKING_DONE_MESSAGE[button]);
    }
  }

  async function saveTime() {
    const checked = validateReschedule(local, Date.now());
    if (!checked.ok) {
      setTimeProblem(checked.message);
      return;
    }
    setTimeProblem(null);
    await run({ action: "reschedule", startAt: checked.startAt }, BOOKING_DONE_MESSAGE.reschedule);
  }

  return (
    <section aria-labelledby="actions-title" className="space-y-5 border-2 border-cocoa p-5">
      <h2 id="actions-title" className="text-2xl">
        What next
      </h2>

      {/* role="status": the result is read aloud */}
      <div role="status">{done && <p className="border-l-4 border-gold-deep pl-3 font-medium">{done}</p>}</div>

      {buttons.length === 0 && <p>This booking is closed. There is nothing more to do.</p>}

      {asking === null && buttons.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {buttons.map((button, index) => (
            <Button key={button} variant={index === 0 ? "primary" : "secondary"} disabled={busy} onClick={() => press(button)}>
              {busy ? "Saving..." : BOOKING_ACTION_LABEL[button]}
            </Button>
          ))}
        </div>
      )}

      {asking === "confirm_deposit" && (
        <div className="space-y-3 bg-sand p-4">
          <p className="max-w-prose font-medium">
            Have you seen {naira(booking.depositRequiredKobo)} from {booking.customerName} in your bank account?
          </p>
          <p className="max-w-prose">
            Only confirm after you see the money.
            {booking.eventDate ? ` ${formatDateLong(booking.eventDate)} will then be blocked for other bridal bookings.` : ""}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" disabled={busy} onClick={() => setAsking(null)}>
              Not yet
            </Button>
            <Button disabled={busy} onClick={() => void run(actionForBookingButton("confirm_deposit"), BOOKING_DONE_MESSAGE.confirm_deposit)}>
              {busy ? "Saving..." : "Yes, deposit received"}
            </Button>
          </div>
        </div>
      )}

      {asking === "cancel" && (
        <div className="space-y-3 bg-sand p-4">
          <p className="max-w-prose font-medium">Cancel booking {booking.bookingRef}?</p>
          <p className="max-w-prose">
            The time becomes free for other customers.
            {booking.depositPaid ? " This customer already paid a deposit, so you must return their money yourself, as your cancellation policy says. The bridal date becomes free too." : ""}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button disabled={busy} onClick={() => setAsking(null)}>
              Keep booking
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => void run(actionForBookingButton("cancel"), BOOKING_DONE_MESSAGE.cancel)}>
              {busy ? "Cancelling..." : "Yes, cancel booking"}
            </Button>
          </div>
        </div>
      )}

      {asking === "mark_no_show" && (
        <div className="space-y-3 bg-sand p-4">
          <p className="max-w-prose font-medium">Mark {booking.customerName} as a no-show?</p>
          <p className="max-w-prose">This closes the booking and cannot be undone.</p>
          <div className="flex flex-wrap gap-3">
            <Button disabled={busy} onClick={() => setAsking(null)}>
              Not a no-show
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => void run(actionForBookingButton("mark_no_show"), BOOKING_DONE_MESSAGE.mark_no_show)}>
              {busy ? "Saving..." : "Yes, no-show"}
            </Button>
          </div>
        </div>
      )}

      {asking === "reschedule" && (
        <div className="space-y-3 bg-sand p-4">
          <TextField
            label="New date and time (Lagos time)"
            type="datetime-local"
            min={rescheduleMin}
            value={local}
            error={timeProblem ?? undefined}
            onChange={(event) => setLocal(event.target.value)}
          />
          <p className="max-w-prose text-sm">We check that the new time is free, with travel time before and after a home visit.</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" disabled={busy} onClick={() => setAsking(null)}>
              Keep the old time
            </Button>
            <Button disabled={busy} onClick={() => void saveTime()}>
              {busy ? "Saving..." : "Save new time"}
            </Button>
          </div>
        </div>
      )}

      {problem && (
        <p role="alert" className="border-l-4 border-gold-deep pl-3 font-medium">
          {problem}
        </p>
      )}
    </section>
  );
}