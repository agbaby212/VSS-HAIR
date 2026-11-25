import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { OrderDetail } from "../../features/admin/orders/OrderDetail";
import { OrderFilterBar } from "../../features/admin/orders/OrderFilterBar";
import { OrderList } from "../../features/admin/orders/OrderList";
import { orderHref, parseOrderFilters, toSearchParams, type OrderFilters } from "../../features/admin/orders/orderFilters";
import { useAdminOrders } from "../../features/admin/orders/queries";
import { useDocumentTitle } from "../../lib/useDocumentTitle";

export default function AdminOrders() {
  useDocumentTitle("Orders");
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseOrderFilters(params), [params]);
  const openId = params.get("order");

  // The list query only matters when the list is on screen, but hooks must always run
  const query = useAdminOrders(filters);

  function change(next: Partial<OrderFilters>) {
    setParams(toSearchParams({ ...filters, ...next })); // writes the filters into the address, and closes any open order
  }

  if (openId) return <OrderDetail id={openId} backHref={orderHref(filters)} />;

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl">Orders</h1>
      <div className="mt-4">
        <OrderFilterBar filters={filters} onChange={change} />
      </div>
      <OrderList query={query} filters={filters} onPage={(page) => change({ page })} />
    </div>
  );
}