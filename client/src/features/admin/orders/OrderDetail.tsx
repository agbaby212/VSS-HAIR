import { Link } from "react-router-dom";
import { ErrorNotice } from "../../../components/ui/ErrorNotice";
import { formatDateTime, naira } from "../../../lib/format";
import { OrderActions } from "./OrderActions";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { useAdminOrder } from "./queries";

const linkClass = "text-gold-deep underline underline-offset-4";

export function OrderDetail({ id, backHref }: { id: string; backHref: string }) {
  const query = useAdminOrder(id);

  const back = (
    <p>
      <Link to={backHref} className={linkClass}>
        Back to orders
      </Link>
    </p>
  );

  if (query.isPending) {
    return (
      <div aria-busy="true" className="space-y-4">
        {back}
        <p className="sr-only" role="status">
          Loading the order
        </p>
        <div aria-hidden="true" className="h-64 animate-pulse bg-sand" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="space-y-4">
        {back}
        <ErrorNotice error={query.error} onRetry={() => void query.refetch()} title="We could not load this order" />
      </div>
    );
  }

  const order = query.data;
  const place = [order.address, order.city, order.state].filter((part): part is string => Boolean(part)).join(", ");

  return (
    <div className="max-w-2xl space-y-8">
      {back}

      <header>
        <h1 className="text-3xl">Order {order.orderNumber}</h1>
        <p className="mt-2">
          <OrderStatusBadge status={order.status} />
        </p>
        <p className="mt-2 text-sm">Placed {formatDateTime(order.createdAt)}</p>
      </header>

      <section aria-labelledby="customer-title">
        <h2 id="customer-title" className="text-2xl">
          Customer
        </h2>
        <p className="mt-2 text-lg font-medium">{order.customerName}</p>
        <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
          <a href={`tel:+${order.customerPhone}`} className={linkClass}>
            Call {order.customerPhone}
          </a>
          {/* The phone is stored as 234XXXXXXXXXX (Section 3), which is what wa.me needs */}
          <a href={`https://wa.me/${order.customerPhone}`} target="_blank" rel="noopener noreferrer" className={linkClass}>
            Message on WhatsApp
          </a>
        </p>
        {order.customerEmail && <p className="mt-1">{order.customerEmail}</p>}
      </section>

      <section aria-labelledby="delivery-title">
        <h2 id="delivery-title" className="text-2xl">
          {order.fulfilment === "pickup" ? "Pickup" : "Delivery"}
        </h2>
        <p className="mt-2">{order.fulfilment === "pickup" ? "The customer will collect this order." : place || "No address was given."}</p>
        {order.courierTracking && (
          <p className="mt-2">
            Courier tracking number: <strong>{order.courierTracking}</strong>
          </p>
        )}
      </section>

      <section aria-labelledby="items-title">
        <h2 id="items-title" className="text-2xl">
          Items
        </h2>
        <ul className="mt-2 divide-y divide-gold border-y border-gold">
          {order.items.map((item, index) => (
            <li key={`${item.productName}-${index}`} className="flex flex-wrap items-baseline justify-between gap-x-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{item.productName}</span>
                {item.variantLabel && <span className="block text-sm">{item.variantLabel}</span>}
                <span className="block text-sm">
                  {item.qty} × {naira(item.unitPriceKobo)}
                </span>
              </span>
              <span>{naira(item.qty * item.unitPriceKobo)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-2">
          <div className="flex justify-between gap-4">
            <dt>Items</dt>
            <dd>{naira(order.subtotalKobo)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Delivery fee</dt>
            <dd>{naira(order.deliveryFeeKobo)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t border-gold pt-2 text-lg font-medium">
            <dt>Total</dt>
            <dd className="font-display text-2xl text-gold-deep">{naira(order.totalKobo)}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="payment-title">
        <h2 id="payment-title" className="text-2xl">
          Payment
        </h2>
        <p className="mt-2">
          {order.paidAt
            ? `Payment confirmed on ${formatDateTime(order.paidAt)}.`
            : order.status === "cancelled"
              ? "This order was cancelled before payment."
              : "Not paid yet. The customer pays you by bank transfer."}
        </p>
        {order.status === "pending" && order.holdExpiresAt && (
          <p className="mt-1">The items are held until {formatDateTime(order.holdExpiresAt)}, then they go back in stock.</p>
        )}
      </section>

      {order.notes && (
        <section aria-labelledby="notes-title">
          <h2 id="notes-title" className="text-2xl">
            Note from the customer
          </h2>
          {/* React shows this as plain text. Never put customer text into dangerouslySetInnerHTML */}
          <p className="mt-2 whitespace-pre-wrap">{order.notes}</p>
        </section>
      )}

      {/* key = id: moving to another order starts with fresh buttons and no old messages */}
      <OrderActions key={order.id} order={order} />
    </div>
  );
}