import { ORDER_STATUS_LABEL, type OrderStatus } from "./orderRules";

// Words first. The border shape also changes (dashed = cancelled), so colour is never the only clue
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const border =
    status === "cancelled" ? "border-dashed border-cocoa" : status === "pending" ? "border-cocoa bg-sand" : "border-gold-deep";
  return <span className={`inline-flex rounded-full border-2 px-3 py-1 text-sm font-medium ${border}`}>{ORDER_STATUS_LABEL[status]}</span>;
}