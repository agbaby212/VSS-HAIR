import { Link } from "react-router-dom";
import { Button } from "../../../components/ui/Button";
import { ErrorNotice } from "../../../components/ui/ErrorNotice";
import { formatDateShort, naira } from "../../../lib/format";
import { DEFAULT_ORDER_FILTERS, orderHref, type OrderFilters } from "./orderFilters";
import { OrderStatusBadge } from "./OrderStatusBadge";
import type { useAdminOrders } from "./queries";

type Props = {
  query: ReturnType<typeof useAdminOrders>;
  filters: OrderFilters;
  onPage: (page: number) => void;
};

export function OrderList({ query, filters, onPage }: Props) {
  if (query.isPending) {
    return (
      <div aria-busy="true" className="mt-6 space-y-3">
        <p className="sr-only" role="status">
          Loading orders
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
        <ErrorNotice error={query.error} onRetry={() => void query.refetch()} title="We could not load the orders" />
      </div>
    );
  }

  const { data: orders, meta } = query.data;
  const noFilters = filters.status === DEFAULT_ORDER_FILTERS.status && filters.q === "";

  if (orders.length === 0) {
    return (
      <p role="status" className="mt-6 max-w-prose">
        {noFilters ? "No orders yet. When a customer sends an order, it appears here." : "No orders match. Try another status or another search."}
      </p>
    );
  }

  return (
    <div className="mt-6">
      {/* role="status": the count is read aloud when the list changes */}
      <p role="status" className="text-sm">
        {meta.total === 1 ? "1 order" : `${meta.total} orders`}
        {query.isFetching ? ". Updating..." : ""}
      </p>

      <ul className="mt-2 divide-y divide-gold border-y border-gold">
        {orders.map((order) => (
          <li key={order.id}>
            <Link
              to={orderHref(filters, order.id)}
              className="block min-h-[2.75rem] px-1 py-4 hover:bg-sand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"
            >
              <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="text-lg font-medium">{order.orderNumber}</span>
                <span className="font-display text-xl text-gold-deep">{naira(order.totalKobo)}</span>
              </span>
              <span className="block">{order.customerName}</span>
              <span className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
                <OrderStatusBadge status={order.status} />
                <span>{formatDateShort(order.createdAt)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {meta.totalPages > 1 && (
        <nav aria-label="Order pages" className="mt-6 flex items-center justify-between gap-3">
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