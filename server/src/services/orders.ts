import type { PoolClient, QueryResultRow } from "pg";
import type { Pool } from "pg";
import { checkoutSchema } from "../contracts.js";
import { config } from "../config/env.js";
import { inTransaction } from "../db/transaction.js";
import { HttpError } from "../middleware/errorHandler.js";
import { formatNaira } from "../lib/time.js";

type CheckoutInput = ReturnType<typeof checkoutSchema.parse>;
type OrderRow = QueryResultRow & {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  fulfilment: "delivery" | "pickup";
  state: string | null;
  city: string | null;
  address: string | null;
  deliveryFeeKobo: number | string;
  subtotalKobo: number | string;
  totalKobo: number | string;
  status: string;
  holdExpiresAt: Date | null;
  paidAt: Date | null;
  courierTracking: string | null;
  notes: string | null;
  createdAt: Date;
};

type OrderItemRow = QueryResultRow & {
  productName: string;
  variantLabel: string | null;
  unitPriceKobo: number | string;
  qty: number;
};

const ORDER_COLUMNS = `
  id, order_number AS "orderNumber", customer_name AS "customerName", customer_phone AS "customerPhone",
  customer_email AS "customerEmail", fulfilment, state, city, address,
  delivery_fee_kobo AS "deliveryFeeKobo", subtotal_kobo AS "subtotalKobo", total_kobo AS "totalKobo",
  status, hold_expires_at AS "holdExpiresAt", paid_at AS "paidAt", courier_tracking AS "courierTracking",
  notes, created_at AS "createdAt"
`;

function number(value: number | string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error("Stored money or stock value exceeds the safe integer range.");
  return parsed;
}

function mapOrder(row: OrderRow, items: OrderItemRow[]) {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    customerEmail: row.customerEmail,
    fulfilment: row.fulfilment,
    state: row.state,
    city: row.city,
    address: row.address,
    deliveryFeeKobo: number(row.deliveryFeeKobo),
    subtotalKobo: number(row.subtotalKobo),
    totalKobo: number(row.totalKobo),
    status: row.status,
    holdExpiresAt: row.holdExpiresAt?.toISOString() ?? null,
    paidAt: row.paidAt?.toISOString() ?? null,
    courierTracking: row.courierTracking,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    items: items.map((item) => ({
      productName: item.productName,
      variantLabel: item.variantLabel,
      unitPriceKobo: number(item.unitPriceKobo),
      qty: item.qty,
    })),
  };
}

export async function fetchOrder(id: string, client: PoolClient | Pool) {
  const result = await client.query<OrderRow>(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1`, [id]);
  const row = result.rows[0];
  if (!row) return null;
  const items = await client.query<OrderItemRow>(`
    SELECT product_name AS "productName", variant_label AS "variantLabel",
      unit_price_kobo AS "unitPriceKobo", qty
    FROM order_items WHERE order_id = $1 ORDER BY id
  `, [id]);
  return mapOrder(row, items.rows);
}

export async function releaseExpiredHolds(client: PoolClient): Promise<void> {
  const expiredOrders = await client.query<{ id: string }>(`
    SELECT id FROM orders
    WHERE status = 'pending' AND hold_expires_at <= now() AND stock_released = false
    FOR UPDATE
  `);
  for (const { id } of expiredOrders.rows) {
    await client.query(`
      UPDATE product_variants v SET stock = v.stock + released.qty, updated_at = now()
      FROM (
        SELECT variant_id, sum(qty)::integer AS qty FROM order_items
        WHERE order_id = $1 AND variant_id IS NOT NULL GROUP BY variant_id
      ) released
      WHERE v.id = released.variant_id
    `, [id]);
    await client.query("UPDATE orders SET status = 'cancelled', stock_released = true, hold_expires_at = NULL WHERE id = $1", [id]);
  }
  await client.query(`
    UPDATE bookings SET status = 'cancelled', hold_expires_at = NULL
    WHERE status = 'pending' AND hold_expires_at <= now()
  `);
}

export async function expireStaleHolds(): Promise<void> {
  await inTransaction((client) => releaseExpiredHolds(client));
}

export async function createOrder(input: CheckoutInput) {
  return inTransaction(async (client) => {
    await releaseExpiredHolds(client);
    const wanted = new Map<string, number>();
    for (const item of input.items) wanted.set(item.variantId, (wanted.get(item.variantId) ?? 0) + item.qty);

    const lines: {
      variantId: string;
      productName: string;
      variantLabel: string | null;
      unitPriceKobo: number;
      qty: number;
    }[] = [];

    for (const [variantId, qty] of [...wanted.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const found = await client.query<{
        variantId: string;
        productName: string;
        priceKobo: number | string;
        stock: number;
        lengthIn: number | null;
        color: string | null;
        density: string | null;
        size: string | null;
      }>(`
        SELECT v.id AS "variantId", p.name AS "productName", v.price_kobo AS "priceKobo", v.stock,
          v.length_in AS "lengthIn", v.color, v.density, v.size
        FROM product_variants v
        JOIN products p ON p.id = v.product_id
        WHERE v.id = $1 AND v.is_active = true AND p.is_active = true
        FOR UPDATE OF v
      `, [variantId]);
      const variant = found.rows[0];
      if (!variant) {
        throw new HttpError(404, "NOT_FOUND", "One of the items in your bag is no longer sold. Remove it and try again.");
      }

      const variantLabel = [
        variant.lengthIn ? `${variant.lengthIn} inch` : null,
        variant.color,
        variant.density,
        variant.size,
      ].filter(Boolean).join(", ") || null;
      const label = `${variant.productName}${variantLabel ? ` (${variantLabel})` : ""}`;
      if (variant.stock < qty) {
        throw new HttpError(409, "OUT_OF_STOCK", variant.stock === 0 ? `${label} is sold out.` : `Only ${variant.stock} left of ${label}.`);
      }
      lines.push({ variantId, productName: variant.productName, variantLabel, unitPriceKobo: number(variant.priceKobo), qty });
    }

    let deliveryFeeKobo = 0;
    let state: string | null = null;
    if (input.fulfilment === "delivery") {
      const zone = await client.query<{ state: string; feeKobo: number | string }>(
        "SELECT state, fee_kobo AS \"feeKobo\" FROM delivery_zones WHERE lower(state) = lower($1) AND is_active = true",
        [input.state],
      );
      if (!zone.rows[0]) {
        throw new HttpError(422, "AREA_NOT_COVERED", `We do not deliver to ${input.state ?? "that state"} yet. Choose another state or pick up in person.`);
      }
      state = zone.rows[0].state;
      deliveryFeeKobo = number(zone.rows[0].feeKobo);
    }

    for (const line of lines) {
      const updated = await client.query(
        "UPDATE product_variants SET stock = stock - $1, updated_at = now() WHERE id = $2 AND stock >= $1",
        [line.qty, line.variantId],
      );
      if (!updated.rowCount) throw new HttpError(409, "OUT_OF_STOCK", "Stock changed while you were checking out. Please try again.");
    }

    const settings = await client.query<{ orderHoldHours: number }>(
      "SELECT order_hold_hours AS \"orderHoldHours\" FROM public_settings WHERE id = true",
    );
    if (!settings.rows[0]) throw new HttpError(503, "SETTINGS_NOT_CONFIGURED", "Business settings have not been configured.");

    const subtotalKobo = lines.reduce((sum, line) => sum + line.unitPriceKobo * line.qty, 0);
    if (!Number.isSafeInteger(subtotalKobo + deliveryFeeKobo)) throw new Error("Order total exceeds the safe integer range.");
    const inserted = await client.query<{ id: string }>(`
      INSERT INTO orders (
        order_number, customer_name, customer_phone, customer_email, fulfilment, state, city, address,
        delivery_fee_kobo, subtotal_kobo, total_kobo, hold_expires_at, notes
      ) VALUES (
        'VSS-' || nextval('order_number_seq'), $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, now() + ($11::text || ' hours')::interval, $12
      ) RETURNING id
    `, [
      input.customerName,
      input.phone,
      input.email ?? null,
      input.fulfilment,
      state,
      input.fulfilment === "delivery" ? input.city ?? null : null,
      input.fulfilment === "delivery" ? input.address ?? null : null,
      deliveryFeeKobo,
      subtotalKobo,
      subtotalKobo + deliveryFeeKobo,
      settings.rows[0].orderHoldHours,
      input.notes ?? null,
    ]);

    const orderId = inserted.rows[0]!.id;
    for (const line of lines) {
      await client.query(`
        INSERT INTO order_items (order_id, variant_id, product_name, variant_label, unit_price_kobo, qty)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [orderId, line.variantId, line.productName, line.variantLabel, line.unitPriceKobo, line.qty]);
    }

    const order = await fetchOrder(orderId, client);
    if (!order) throw new Error("Created order could not be loaded.");
    return { order, whatsappUrl: orderWhatsappUrl(order) };
  });
}

type OrderResponse = NonNullable<Awaited<ReturnType<typeof fetchOrder>>>;

function orderWhatsappUrl(order: OrderResponse) {
  const items = order.items.map((item) => (
    `- ${item.qty} x ${item.productName}${item.variantLabel ? ` (${item.variantLabel})` : ""}: ${formatNaira(item.unitPriceKobo * item.qty)}`
  ));
  const lines = [
    "Hello VSS Hair, I want to place an order.",
    "",
    `Order: ${order.orderNumber}`,
    "Items:",
    ...items,
    order.fulfilment === "delivery"
      ? `Delivery to ${order.state}: ${formatNaira(order.deliveryFeeKobo)}`
      : "Pickup: I will collect my order",
    `Total: ${formatNaira(order.totalKobo)}`,
    "",
    `Name: ${order.customerName}`,
    `Phone: ${order.customerPhone}`,
    ...(order.fulfilment === "delivery" ? [`Address: ${order.address}, ${order.city}, ${order.state}`] : []),
    "",
    "Please send your account details so I can pay.",
  ];
  return `https://wa.me/${config.WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}
