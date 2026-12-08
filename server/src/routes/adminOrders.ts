import { Router } from "express";
import { adminOrderActionSchema, adminOrdersQuerySchema } from "../contracts.js";
import { pool } from "../db/pool.js";
import { inTransaction } from "../db/transaction.js";
import { parseBody, parseQuery, sendData, sendPage } from "../lib/http.js";
import { HttpError } from "../middleware/errorHandler.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { expireStaleHolds, fetchOrder, releaseExpiredHolds } from "../services/orders.js";

export const adminOrdersRouter = Router();
adminOrdersRouter.use("/admin/orders", requireAdmin);

adminOrdersRouter.get("/admin/orders", async (request, response) => {
  await expireStaleHolds();
  const filters = parseQuery(adminOrdersQuerySchema, request);
  const values: (string | number)[] = [];
  const conditions: string[] = [];
  if (filters.status) {
    values.push(filters.status);
    conditions.push(`status = $${values.length}`);
  }
  if (filters.q) {
    values.push(`%${filters.q}%`);
    const placeholder = `$${values.length}`;
    conditions.push(`(order_number ILIKE ${placeholder} OR customer_name ILIKE ${placeholder} OR customer_phone ILIKE ${placeholder})`);
  }
  const whereSql = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const count = await pool.query<{ total: string }>(`SELECT count(*)::text AS total FROM orders ${whereSql}`, values);
  const total = Number(count.rows[0]?.total ?? 0);
  values.push(filters.pageSize, (filters.page - 1) * filters.pageSize);
  const rows = await pool.query<{ id: string }>(
    `SELECT id FROM orders ${whereSql} ORDER BY created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );
  const orders = await Promise.all(rows.rows.map(({ id }) => fetchOrder(id, pool)));
  sendPage(response, orders.filter((order) => order !== null), {
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
  });
});

adminOrdersRouter.get("/admin/orders/:id", async (request, response) => {
  await expireStaleHolds();
  const order = await fetchOrder(request.params.id!, pool);
  if (!order) throw new HttpError(404, "NOT_FOUND", "We could not find that order.");
  sendData(response, order);
});

adminOrdersRouter.patch("/admin/orders/:id", async (request, response) => {
  const action = parseBody(adminOrderActionSchema, request);
  const adminId = request.adminId;
  if (!adminId) throw new HttpError(401, "UNAUTHORIZED", "Please log in to continue.");

  const order = await inTransaction(async (client) => {
    await releaseExpiredHolds(client);
    const locked = await client.query<{ status: string; fulfilment: string; paidAt: Date | null; stockReleased: boolean }>(`
      SELECT status, fulfilment, paid_at AS "paidAt", stock_released AS "stockReleased"
      FROM orders WHERE id = $1 FOR UPDATE
    `, [request.params.id]);
    const current = locked.rows[0];
    if (!current) throw new HttpError(404, "NOT_FOUND", "We could not find that order.");

    if (action.action === "confirm_payment") {
      if (current.paidAt) return fetchOrder(request.params.id!, client);
      if (current.status !== "pending") {
        throw new HttpError(422, "INVALID_STATUS_TRANSITION", "This order is not waiting for payment.");
      }
      await client.query(`
        UPDATE orders SET status = 'paid', paid_at = now(), paid_confirmed_by = $2, hold_expires_at = NULL
        WHERE id = $1
      `, [request.params.id, adminId]);
    } else if (action.action === "set_tracking") {
      if (current.fulfilment !== "delivery" || !["processing", "shipped"].includes(current.status)) {
        throw new HttpError(422, "INVALID_STATUS_TRANSITION", "A tracking number can only be added to a delivery order that is processing or shipped.");
      }
      await client.query("UPDATE orders SET courier_tracking = $2 WHERE id = $1", [request.params.id, action.courierTracking]);
    } else {
      const moves: Record<string, string[]> = {
        pending: ["cancelled"],
        paid: ["processing", "cancelled"],
        processing: ["shipped", "cancelled"],
        shipped: ["delivered"],
        delivered: [],
        cancelled: [],
      };
      if (!moves[current.status]?.includes(action.status)) {
        throw new HttpError(422, "INVALID_STATUS_TRANSITION", `This order cannot move from ${current.status} to ${action.status}.`);
      }
      if (action.status === "cancelled" && !current.stockReleased) {
        await client.query(`
          UPDATE product_variants v SET stock = v.stock + released.qty, updated_at = now()
          FROM (
            SELECT variant_id, sum(qty)::integer AS qty FROM order_items
            WHERE order_id = $1 AND variant_id IS NOT NULL GROUP BY variant_id
          ) released
          WHERE v.id = released.variant_id
        `, [request.params.id]);
      }
      await client.query(`
        UPDATE orders SET status = $2, hold_expires_at = CASE WHEN $2 = 'cancelled' THEN NULL ELSE hold_expires_at END,
          stock_released = stock_released OR $2 = 'cancelled'
        WHERE id = $1
      `, [request.params.id, action.status]);
    }

    return fetchOrder(request.params.id!, client);
  });

  if (!order) throw new Error("Updated order could not be loaded.");
  sendData(response, order);
});
