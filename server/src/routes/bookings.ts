import { Router } from "express";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { adminBookingActionSchema, adminBookingsQuerySchema, createBookingSchema, manageBookingActionSchema, slotsQuerySchema } from "../contracts.js";
import { pool } from "../db/pool.js";
import { inTransaction } from "../db/transaction.js";
import { parseBody, parseQuery, sendData, sendPage } from "../lib/http.js";
import { HttpError } from "../middleware/errorHandler.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { config } from "../config/env.js";
import { fetchBooking, getAvailableSlots, createBooking, findBookingByToken, manageBooking, computeSlots } from "../services/bookings.js";
import { releaseExpiredHolds } from "../services/orders.js";

export const bookingsRouter = Router();

bookingsRouter.get("/availability/slots", async (request, response) => {
  const query = parseQuery(slotsQuerySchema, request);
  sendData(response, await getAvailableSlots(query));
});

bookingsRouter.post("/bookings", async (request, response) => {
  const result = await createBooking(parseBody(createBookingSchema, request));
  sendData(response, result, 201);
});

bookingsRouter.get("/bookings/manage/:token", async (request, response) => {
  await inTransaction((client) => releaseExpiredHolds(client));
  const booking = await findBookingByToken(request.params.token!);
  if (!booking) throw new HttpError(404, "NOT_FOUND", "We could not find that booking. Check the link in your message.");
  sendData(response, booking);
});

bookingsRouter.patch("/bookings/manage/:token", async (request, response) => {
  const action = parseBody(manageBookingActionSchema, request);
  sendData(response, await manageBooking(request.params.token!, action));
});

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_request, file, callback) {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new HttpError(400, "VALIDATION_ERROR", "Use a jpg, png or webp photo."));
    }
  },
});

function isSupportedImage(buffer: Buffer): boolean {
  const jpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const png = buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const webp = buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  return jpeg || png || webp;
}

bookingsRouter.post("/uploads/inspiration", uploader.single("file"), async (request, response) => {
  const file = request.file;
  if (!file) throw new HttpError(400, "VALIDATION_ERROR", "Choose a photo to upload.", [{ path: "file", message: "Choose a photo to upload." }]);
  if (!isSupportedImage(file.buffer)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Use a valid jpg, png or webp photo.", [{ path: "file", message: "Choose a valid photo file." }]);
  }
  if (!config.CLOUDINARY_CLOUD_NAME || !config.CLOUDINARY_API_KEY || !config.CLOUDINARY_API_SECRET) {
    throw new HttpError(503, "UPLOADS_NOT_CONFIGURED", "Photo uploads are not configured. You can continue without an inspiration photo.");
  }
  cloudinary.config({
    cloud_name: config.CLOUDINARY_CLOUD_NAME,
    api_key: config.CLOUDINARY_API_KEY,
    api_secret: config.CLOUDINARY_API_SECRET,
  });
  const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "vss-hair/inspiration", resource_type: "image", allowed_formats: ["jpg", "png", "webp"] },
      (error, uploaded) => {
        if (error) {
          reject(error);
          return;
        }
        if (!uploaded?.secure_url) {
          reject(new Error("Cloudinary did not return an image URL."));
          return;
        }
        resolve(uploaded);
      },
    );
    stream.end(file.buffer);
  });
  sendData(response, { url: result.secure_url }, 201);
});

export const adminBookingsRouter = Router();
adminBookingsRouter.use("/admin/bookings", requireAdmin);

adminBookingsRouter.get("/admin/bookings", async (request, response) => {
  await inTransaction((client) => releaseExpiredHolds(client));
  const filters = parseQuery(adminBookingsQuerySchema, request);
  const values: (string | number | Date)[] = [];
  const conditions: string[] = [];
  const add = (value: string | number | Date) => {
    values.push(value);
    return `$${values.length}`;
  };
  if (filters.status) conditions.push(`b.status = ${add(filters.status)}`);
  if (filters.type === "salon" || filters.type === "home") conditions.push(`b.location_type = ${add(filters.type)}`);
  if (filters.type === "bridal") conditions.push("b.is_bridal = true");
  if (filters.when !== "all") {
    const today = new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date())}T00:00:00+01:00`);
    conditions.push(filters.when === "upcoming" ? `b.start_at >= ${add(today)}` : `b.start_at < ${add(today)}`);
  }
  if (filters.from) conditions.push(`(b.start_at AT TIME ZONE 'Africa/Lagos')::date >= ${add(filters.from)}::date`);
  if (filters.to) conditions.push(`(b.start_at AT TIME ZONE 'Africa/Lagos')::date <= ${add(filters.to)}::date`);
  if (filters.q) {
    const q = add(`%${filters.q}%`);
    conditions.push(`(b.booking_ref ILIKE ${q} OR b.customer_name ILIKE ${q} OR b.customer_phone ILIKE ${q} OR b.item_name ILIKE ${q})`);
  }
  const whereSql = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const count = await pool.query<{ total: string }>(`SELECT count(*)::text AS total FROM bookings b ${whereSql}`, values);
  const total = Number(count.rows[0]?.total ?? 0);
  values.push(filters.pageSize, (filters.page - 1) * filters.pageSize);
  const sort = filters.when === "past" ? "b.start_at DESC" : "b.start_at ASC";
  const rows = await pool.query<{ id: string }>(
    `SELECT b.id FROM bookings b ${whereSql} ORDER BY ${sort} LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );
  const bookings = await Promise.all(rows.rows.map(({ id }) => fetchBooking(id, pool)));
  sendPage(response, bookings.filter((booking) => booking !== null), {
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
  });
});

adminBookingsRouter.get("/admin/bookings/:id", async (request, response) => {
  await inTransaction((client) => releaseExpiredHolds(client));
  const booking = await fetchBooking(request.params.id!, pool);
  if (!booking) throw new HttpError(404, "NOT_FOUND", "We could not find that booking.");
  sendData(response, booking);
});

adminBookingsRouter.patch("/admin/bookings/:id", async (request, response) => {
  const action = parseBody(adminBookingActionSchema, request);
  const adminId = request.adminId;
  if (!adminId) throw new HttpError(401, "UNAUTHORIZED", "Please log in to continue.");

  const updated = await inTransaction(async (client) => {
    await releaseExpiredHolds(client);
    const found = await client.query<{ id: string; status: string; isBridal: boolean; priceKobo: number | string; depositRequiredKobo: number | string; depositPaid: boolean; eventDate: string | null; startAt: Date; serviceId: string | null; packageId: string | null; locationType: "salon" | "home"; travelZoneId: string | null }>(`
      SELECT id, status, is_bridal AS "isBridal", price_kobo AS "priceKobo",
        deposit_required_kobo AS "depositRequiredKobo", deposit_paid AS "depositPaid",
        event_date::text AS "eventDate", start_at AS "startAt", service_id AS "serviceId",
        package_id AS "packageId", location_type AS "locationType", travel_zone_id AS "travelZoneId"
      FROM bookings WHERE id = $1 FOR UPDATE
    `, [request.params.id]);
    const booking = found.rows[0];
    if (!booking) throw new HttpError(404, "NOT_FOUND", "We could not find that booking.");
    const live = ["pending", "confirmed"].includes(booking.status);
    const needsDeposit = booking.isBridal && asSafeInteger(booking.depositRequiredKobo) > 0 && !booking.depositPaid;

    if (action.action === "confirm_deposit") {
      if (!live) throw new HttpError(422, "INVALID_STATUS_TRANSITION", "Only a pending or confirmed booking can take a deposit.");
      if (!needsDeposit) {
        if (booking.depositPaid) return fetchBooking(booking.id, client);
        throw new HttpError(422, "INVALID_STATUS_TRANSITION", "This booking does not need a deposit.");
      }
      if (booking.eventDate) {
        const conflict = await client.query("SELECT 1 FROM bridal_blocks WHERE event_date = $1 AND booking_id <> $2", [booking.eventDate, booking.id]);
        if (conflict.rowCount) throw new HttpError(409, "CONFLICT", "Another bridal booking already holds that date.");
        await client.query(
          "INSERT INTO bridal_blocks (event_date, booking_id) VALUES ($1, $2) ON CONFLICT (event_date) DO NOTHING",
          [booking.eventDate, booking.id],
        );
        const ownsBlock = await client.query("SELECT 1 FROM bridal_blocks WHERE event_date = $1 AND booking_id = $2", [booking.eventDate, booking.id]);
        if (!ownsBlock.rowCount) throw new HttpError(409, "CONFLICT", "Another bridal booking already holds that date.");
      }
      await client.query("UPDATE bookings SET deposit_paid = true, deposit_confirmed_by = $2, hold_expires_at = NULL WHERE id = $1", [booking.id, adminId]);
    } else if (action.action === "set_status") {
      const moves: Record<string, string[]> = {
        pending: ["confirmed", "cancelled"],
        confirmed: ["completed", "no_show", "cancelled"],
        completed: [],
        no_show: [],
        cancelled: [],
      };
      if (!moves[booking.status]?.includes(action.status)) {
        throw new HttpError(422, "INVALID_STATUS_TRANSITION", `This booking cannot move from ${booking.status} to ${action.status}.`);
      }
      if (action.status === "confirmed" && needsDeposit) {
        throw new HttpError(422, "INVALID_STATUS_TRANSITION", "Confirm the deposit before you confirm this booking.");
      }
      if (["completed", "no_show"].includes(action.status) && booking.startAt.getTime() > Date.now()) {
        throw new HttpError(422, "INVALID_STATUS_TRANSITION", "This appointment has not happened yet.");
      }
      await client.query("UPDATE bookings SET status = $2, hold_expires_at = NULL WHERE id = $1", [booking.id, action.status]);
      if (action.status === "cancelled" && booking.isBridal && booking.depositPaid && booking.eventDate) {
        await client.query("DELETE FROM bridal_blocks WHERE event_date = $1 AND booking_id = $2", [booking.eventDate, booking.id]);
      }
    } else {
      if (!live) throw new HttpError(422, "INVALID_STATUS_TRANSITION", "Only a pending or confirmed booking can be rescheduled.");
      const start = new Date(action.startAt);
      if (start.getTime() <= Date.now()) {
        throw new HttpError(400, "VALIDATION_ERROR", "Invalid request body", [{ path: "startAt", message: "Choose a time in the future." }]);
      }
      const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(start);
      const [zone, selection] = await Promise.all([
        booking.travelZoneId
          ? client.query<{ travelBufferMin: number }>("SELECT travel_buffer_min AS \"travelBufferMin\" FROM travel_zones WHERE id = $1", [booking.travelZoneId])
          : Promise.resolve({ rows: [] as { travelBufferMin: number }[] }),
        booking.serviceId
          ? client.query<{ durationMin: number }>("SELECT duration_min AS \"durationMin\" FROM services WHERE id = $1", [booking.serviceId])
          : client.query<{ durationMin: number }>("SELECT duration_min AS \"durationMin\" FROM service_packages WHERE id = $1", [booking.packageId]),
      ]);
      const query = {
        ...(booking.serviceId ? { serviceId: booking.serviceId } : { packageId: booking.packageId! }),
        date,
        locationType: booking.locationType,
        ...(booking.travelZoneId ? { travelZoneId: booking.travelZoneId } : {}),
      };
      const slots = await computeSlots(client, query, new Date(), booking.id);
      if (!slots.some((slot) => Date.parse(slot.startAt) === start.getTime())) {
        throw new HttpError(409, "SLOT_TAKEN", "That time is already taken by another booking.");
      }
      const end = new Date(start.getTime() + ((selection.rows[0]?.durationMin ?? 0) + (zone.rows[0]?.travelBufferMin ?? 0)) * 60_000);
      const blockStart = new Date(start.getTime() - (zone.rows[0]?.travelBufferMin ?? 0) * 60_000);
      await client.query("UPDATE bookings SET start_at = $2, end_at = $3, block_start_at = $4, block_end_at = $3 WHERE id = $1", [
        booking.id, start, end, blockStart,
      ]);
    }
    return fetchBooking(booking.id, client);
  });
  if (!updated) throw new Error("Updated booking could not be loaded.");
  sendData(response, updated);
});

function asSafeInteger(value: number | string): number {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error("Stored money value exceeds the safe integer range.");
  return number;
}
