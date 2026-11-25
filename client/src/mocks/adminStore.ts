import type { Order } from "../shared";
import { getState } from "./db"; // assumption E3: getState() returns the live store, with an `orders` array

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const hoursAhead = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

function sample(n: number, fields: Partial<Order> & Pick<Order, "status" | "customerName" | "fulfilment">, lines: Order["items"]): Order {
  const subtotalKobo = lines.reduce((sum, line) => sum + line.qty * line.unitPriceKobo, 0);
  const deliveryFeeKobo = fields.fulfilment === "pickup" ? 0 : 700000;
  return {
    id: `00000010-0000-4000-8000-${String(n).padStart(12, "0")}`,
    orderNumber: `VSS-9000${n}`,
    customerPhone: "2348012345678",
    customerEmail: null,
    state: fields.fulfilment === "pickup" ? null : "Lagos",
    city: fields.fulfilment === "pickup" ? null : "Lekki",
    address: fields.fulfilment === "pickup" ? null : "12 Palm Road",
    deliveryFeeKobo,
    subtotalKobo,
    totalKobo: subtotalKobo + deliveryFeeKobo,
    holdExpiresAt: null,
    paidAt: null,
    courierTracking: null,
    notes: null,
    createdAt: hoursAgo(n * 5),
    items: lines,
    ...fields,
  } as Order; // if TypeScript says a field is missing from your Order, add it here
}

const body = (qty: number) => [{ productName: "Brazilian body wave bundle", variantLabel: '18" natural black', unitPriceKobo: 4500000, qty }];
const closure = [{ productName: "Lace closure 5x5", variantLabel: '14" natural black', unitPriceKobo: 2800000, qty: 1 }];

let seeded = false;

// Seven sample orders, one for each situation, added once. Orders from checkout are added by your FE-T6 handler
function ensureSamples(): void {
  if (seeded) return;
  seeded = true;
  const list = getState().orders;
  if (list.some((order) => order.orderNumber.startsWith("VSS-9000"))) return;
  list.push(
    sample(1, { status: "pending", customerName: "Ada Obi", fulfilment: "delivery", holdExpiresAt: hoursAhead(20), notes: "Please call before you come." }, body(1)),
    sample(2, { status: "pending", customerName: "Ngozi Eze", fulfilment: "pickup", holdExpiresAt: hoursAhead(6) }, closure),
    sample(3, { status: "paid", customerName: "Funke Bello", fulfilment: "delivery", paidAt: hoursAgo(10) }, body(2)),
    sample(4, { status: "processing", customerName: "Amaka Obi", fulfilment: "delivery", paidAt: hoursAgo(20) }, [...body(1), ...closure]),
    sample(5, { status: "shipped", customerName: "Tolu Ade", fulfilment: "delivery", paidAt: hoursAgo(40), courierTracking: "GIG-882301" }, body(1)),
    sample(6, { status: "delivered", customerName: "Halima Musa", fulfilment: "delivery", paidAt: hoursAgo(80) }, closure),
    sample(7, { status: "cancelled", customerName: "Chioma Nwosu", fulfilment: "delivery" }, body(3)),
  );
}

// The only functions the admin handlers use
export function allOrders(): Order[] {
  ensureSamples();
  return getState().orders;
}

export function findOrder(id: string): Order | undefined {
  return allOrders().find((order) => order.id === id);
}

export function saveOrder(updated: Order): void {
  const list = allOrders();
  const index = list.findIndex((order) => order.id === updated.id);
  if (index >= 0) list[index] = updated;
}