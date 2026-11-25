import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { TextField } from "../../../components/ui/FormFields";
import { naira } from "../../../lib/format";
import type { Order } from "../../../shared";
import { describeAdminFailure } from "../adminErrors";
import { ACTION_DONE_MESSAGE, actionForButton, validateTracking, type OrderAction } from "./orderActionRules";
import { availableActions, canSetTracking, ORDER_ACTION_LABEL, type OrderUiAction } from "./orderRules";
import { useUpdateOrder } from "./queries";

export function OrderActions({ order }: { order: Order }) {
  const update = useUpdateOrder(order.id);
  const [asking, setAsking] = useState<"confirm_payment" | "cancel" | null>(null); // which question is open
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [tracking, setTracking] = useState(order.courierTracking ?? "");
  const [trackingProblem, setTrackingProblem] = useState<string | null>(null);

  const buttons = availableActions(order);

  async function run(body: OrderAction, success: string) {
    setProblem(null);
    setDone(null);
    try {
      await update.mutateAsync(body); // on success the order in the cache changes, and so do the buttons
      setAsking(null);
      setDone(success);
    } catch (error) {
      setProblem(describeAdminFailure(error)); // nothing on screen changes
    }
  }

  function press(button: OrderUiAction) {
    setProblem(null);
    setDone(null);
    // Money and cancelling ask a second question. The other moves are one tap
    if (button === "confirm_payment" || button === "cancel") setAsking(button);
    else void run(actionForButton(button), ACTION_DONE_MESSAGE[button]);
  }

  async function saveTracking() {
    const checked = validateTracking(tracking);
    if (!checked.ok) {
      setTrackingProblem(checked.message);
      return;
    }
    setTrackingProblem(null);
    await run({ action: "set_tracking", courierTracking: checked.value }, "Tracking number saved.");
  }

  const busy = update.isPending;

  return (
    <section aria-labelledby="actions-title" className="space-y-5 border-2 border-cocoa p-5">
      <h2 id="actions-title" className="text-2xl">
        What next
      </h2>

      {/* role="status": the result is read aloud */}
      <div role="status">{done && <p className="border-l-4 border-gold-deep pl-3 font-medium">{done}</p>}</div>

      {buttons.length === 0 && <p>This order is closed. There is nothing more to do.</p>}

      {asking === null && buttons.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {buttons.map((button, index) => (
            <Button key={button} variant={index === 0 ? "primary" : "secondary"} disabled={busy} onClick={() => press(button)}>
              {busy ? "Saving..." : ORDER_ACTION_LABEL[button]}
            </Button>
          ))}
        </div>
      )}

      {asking === "confirm_payment" && (
        <div className="space-y-3 bg-sand p-4">
          <p className="max-w-prose font-medium">
            Have you seen {naira(order.totalKobo)} from {order.customerName} in your bank account?
          </p>
          <p className="max-w-prose">Only confirm after you see the money. The customer will then see their order as Paid.</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" disabled={busy} onClick={() => setAsking(null)}>
              Not yet
            </Button>
            <Button disabled={busy} onClick={() => void run(actionForButton("confirm_payment"), ACTION_DONE_MESSAGE.confirm_payment)}>
              {busy ? "Saving..." : "Yes, payment received"}
            </Button>
          </div>
        </div>
      )}

      {asking === "cancel" && (
        <div className="space-y-3 bg-sand p-4">
          <p className="max-w-prose font-medium">Cancel order {order.orderNumber}?</p>
          <p className="max-w-prose">
            The items go back into stock.
            {order.paidAt ? " This customer already paid, so you must return their money yourself." : ""}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button disabled={busy} onClick={() => setAsking(null)}>
              Keep order
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => void run(actionForButton("cancel"), ACTION_DONE_MESSAGE.cancel)}>
              {busy ? "Cancelling..." : "Yes, cancel order"}
            </Button>
          </div>
        </div>
      )}

      {canSetTracking(order) && (
        <div className="space-y-3">
          <TextField
            label="Courier tracking number"
            value={tracking}
            error={trackingProblem ?? undefined}
            onChange={(event) => setTracking(event.target.value)}
          />
          <Button variant="secondary" disabled={busy} onClick={() => void saveTracking()}>
            Save tracking number
          </Button>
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