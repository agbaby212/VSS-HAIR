import { Router } from "express";
import { productListQuerySchema } from "../contracts.js";
import { pool } from "../db/pool.js";
import { parseQuery, sendData, sendPage } from "../lib/http.js";
import { HttpError } from "../middleware/errorHandler.js";
import { expireStaleHolds } from "../services/orders.js";

export const catalogRouter = Router();

function safeNumber(value: number | string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error("Stored catalog value exceeds the safe integer range.");
  return parsed;
}

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  category: string;
  texture: string | null;
  description: string | null;
  media: { url: string; type: "image" | "video" }[];
  isActive: boolean;
  variants: {
    id: string;
    productId: string;
    sku: string | null;
    lengthIn: number | null;
    color: string | null;
    density: string | null;
    size: string | null;
    priceKobo: number;
    stock: number;
    isActive: boolean;
  }[];
};

const productSelect = `
  SELECT p.id, p.slug, p.name, p.category, p.texture, p.description, p.media, p.is_active AS "isActive",
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', v.id, 'productId', v.product_id, 'sku', v.sku, 'lengthIn', v.length_in,
        'color', v.color, 'density', v.density, 'size', v.size, 'priceKobo', v.price_kobo,
        'stock', v.stock, 'isActive', v.is_active
      ) ORDER BY v.id)
      FROM product_variants v
      WHERE v.product_id = p.id AND v.is_active = true
    ), '[]'::jsonb) AS variants
  FROM products p
`;

catalogRouter.get("/products", async (request, response) => {
  await expireStaleHolds();
  const filters = parseQuery(productListQuerySchema, request);
  const values: (string | number)[] = [];
  const conditions = ["p.is_active = true"];
  const add = (value: string | number) => {
    values.push(value);
    return `$${values.length}`;
  };

  if (filters.category) conditions.push(`p.category = ${add(filters.category)}`);
  if (filters.texture) conditions.push(`lower(p.texture) = lower(${add(filters.texture)})`);
  if (filters.q) {
    const term = add(`%${filters.q}%`);
    conditions.push(`(p.name ILIKE ${term} OR COALESCE(p.texture, '') ILIKE ${term} OR COALESCE(p.description, '') ILIKE ${term})`);
  }

  const variantConditions = ["v.is_active = true"];
  if (filters.minPrice !== undefined) variantConditions.push(`v.price_kobo >= ${add(filters.minPrice)}`);
  if (filters.maxPrice !== undefined) variantConditions.push(`v.price_kobo <= ${add(filters.maxPrice)}`);
  if (filters.color) variantConditions.push(`lower(v.color) = lower(${add(filters.color)})`);
  if (filters.length !== undefined) variantConditions.push(`v.length_in = ${add(filters.length)}`);
  const filtersVariants = variantConditions.length > 1;
  if (filtersVariants) {
    conditions.push(`EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND ${variantConditions.join(" AND ")})`);
  }

  const whereSql = conditions.join(" AND ");
  const count = await pool.query<{ total: string }>(
    `SELECT count(*)::text AS total FROM products p WHERE ${whereSql}`,
    values,
  );
  const total = Number(count.rows[0]?.total ?? 0);
  const pageValues = [...values, filters.pageSize, (filters.page - 1) * filters.pageSize];
  const products = await pool.query<ProductRow>(
    `${productSelect} WHERE ${whereSql} ORDER BY p.name ASC LIMIT $${pageValues.length - 1} OFFSET $${pageValues.length}`,
    pageValues,
  );
  sendPage(response, products.rows, {
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
  });
});

catalogRouter.get("/products/:slug", async (request, response) => {
  await expireStaleHolds();
  const product = await pool.query<ProductRow>(`${productSelect} WHERE p.slug = $1 AND p.is_active = true`, [request.params.slug]);
  if (!product.rowCount) throw new HttpError(404, "NOT_FOUND", "We could not find that product.");
  sendData(response, product.rows[0]);
});

catalogRouter.get("/delivery-zones", async (_request, response) => {
  const result = await pool.query<{ id: string; state: string; feeKobo: number | string; etaDaysMin: number; etaDaysMax: number }>(`
    SELECT id, state, fee_kobo AS "feeKobo", eta_days_min AS "etaDaysMin", eta_days_max AS "etaDaysMax"
    FROM delivery_zones WHERE is_active = true ORDER BY state
  `);
  sendData(response, result.rows.map((row) => ({ ...row, feeKobo: safeNumber(row.feeKobo) })));
});

catalogRouter.get("/services", async (_request, response) => {
  const [services, packages] = await Promise.all([
    pool.query<{ priceKobo: number | string } & Record<string, unknown>>(`
      SELECT id, name, category, description, duration_min AS "durationMin", price_kobo AS "priceKobo",
        home_eligible AS "homeEligible", is_bridal AS "isBridal"
      FROM services WHERE is_active = true ORDER BY name
    `),
    pool.query<{ priceKobo: number | string } & Record<string, unknown>>(`
      SELECT id, name, description, includes, duration_min AS "durationMin", price_kobo AS "priceKobo",
        home_eligible AS "homeEligible", is_bridal AS "isBridal"
      FROM service_packages WHERE is_active = true ORDER BY name
    `),
  ]);
  sendData(response, {
    services: services.rows.map((row) => ({ ...row, priceKobo: safeNumber(row.priceKobo) })),
    packages: packages.rows.map((row) => ({ ...row, priceKobo: safeNumber(row.priceKobo) })),
  });
});

catalogRouter.get("/travel-zones", async (_request, response) => {
  const result = await pool.query<{ feeKobo: number | string } & Record<string, unknown>>(`
    SELECT id, name, areas, fee_kobo AS "feeKobo", travel_buffer_min AS "travelBufferMin"
    FROM travel_zones WHERE is_active = true ORDER BY name
  `);
  sendData(response, result.rows.map((row) => ({ ...row, feeKobo: safeNumber(row.feeKobo) })));
});

catalogRouter.get("/reviews", async (_request, response) => {
  const result = await pool.query(`
    SELECT id, author, rating, body, avatar_url AS "avatarUrl", created_at AS "createdAt"
    FROM reviews WHERE is_published = true ORDER BY created_at DESC
  `);
  sendData(response, result.rows);
});

catalogRouter.get("/settings/public", async (_request, response) => {
  const result = await pool.query<{
    businessName: string;
    businessCity: string;
    businessAddress: string;
    hoursText: string;
    awayMode: boolean;
    bridalDepositPercent: number;
    freeCancelHours: number;
    cancellationPolicyText: string;
    slotMinutes: number;
    minNoticeHoursHome: number;
    orderHoldHours: number;
    bookingHoldHours: number;
    bridalHoldHours: number;
  }>(`
    SELECT business_name AS "businessName", business_city AS "businessCity",
      business_address AS "businessAddress", hours_text AS "hoursText", away_mode AS "awayMode",
      bridal_deposit_percent AS "bridalDepositPercent", free_cancel_hours AS "freeCancelHours",
      cancellation_policy_text AS "cancellationPolicyText", slot_minutes AS "slotMinutes",
      min_notice_hours_home AS "minNoticeHoursHome", order_hold_hours AS "orderHoldHours",
      booking_hold_hours AS "bookingHoldHours", bridal_hold_hours AS "bridalHoldHours"
    FROM public_settings WHERE id = true
  `);
  const settings = result.rows[0];
  if (!settings) throw new HttpError(503, "SETTINGS_NOT_CONFIGURED", "Business settings have not been configured.");
  sendData(response, {
    business: {
      name: settings.businessName,
      city: settings.businessCity,
      address: settings.businessAddress,
      hoursText: settings.hoursText,
    },
    awayMode: settings.awayMode,
    deposit: { bridalPercent: settings.bridalDepositPercent },
    cancellationPolicy: { freeCancelHours: settings.freeCancelHours, text: settings.cancellationPolicyText },
    slotMinutes: settings.slotMinutes,
    minNoticeHoursHome: settings.minNoticeHoursHome,
    orderHoldHours: settings.orderHoldHours,
    bookingHoldHours: settings.bookingHoldHours,
    bridalHoldHours: settings.bridalHoldHours,
  });
});
