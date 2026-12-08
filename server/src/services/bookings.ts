import { randomBytes, randomUUID } from "node:crypto";
import type { Pool, PoolClient, QueryResultRow } from "pg";
import { createBookingSchema, slotsQuerySchema } from "../contracts.js";
import { config } from "../config/env.js";
import { pool } from "../db/pool.js";
import { inTransaction } from "../db/transaction.js";
import { HttpError } from "../middleware/errorHandler.js";
import { lagosDate, lagosIso } from "../lib/time.js";
import { releaseExpiredHolds } from "./orders.js";

type Db = Pool | PoolClient;
type CreateBookingInput = ReturnType<typeof createBookingSchema.parse>;
type SlotQuery = ReturnType<typeof slotsQuerySchema.parse>;

type Selection = {
  id: string;
  name: string;
  durationMin: number;
  priceKobo: number | string;
  homeEligible: boolean;
  isBridal: boolean;
  serviceId: string | null;
  packageId: string | null;
};

type BookingRow = QueryResultRow & {
  id: string;
  bookingRef: string;
  manageToken: string;
  customerName: string;
  customerPhone: string;
  itemName: string;
  serviceId: string | null;
  packageId: string | null;
  locationType: "salon" | "home";
  address: string | null;
  state: string | null;
  city: string | null;
  landmark: string | null;
  priceKobo: number | string;
  travelFeeKobo: number | string;
  startAt: Date;
  endAt: Date;
  status: string;
  holdExpiresAt: Date | null;
  isBridal: boolean;
  eventDate: string | null;
  venue: string | null;
  callTime: string | null;
  partySize: number | null;
  trialSession: boolean;
  depositRequiredKobo: number | string;
  depositPaid: boolean;
  notes: string | null;
  createdAt: Date;
};

const BOOKING_COLUMNS = `
  id, booking_ref AS "bookingRef", manage_token AS "manageToken",
  customer_name AS "customerName", customer_phone AS "customerPhone", item_name AS "itemName",
  service_id AS "serviceId", package_id AS "packageId", location_type AS "locationType",
  address, state, city, landmark, price_kobo AS "priceKobo", travel_fee_kobo AS "travelFeeKobo",
  start_at AS "startAt", end_at AS "endAt", status, hold_expires_at AS "holdExpiresAt",
  is_bridal AS "isBridal", event_date::text AS "eventDate", venue, call_time AS "callTime",
  party_size AS "partySize", trial_session AS "trialSession",
  deposit_required_kobo AS "depositRequiredKobo", deposit_paid AS "depositPaid",
  notes, created_at AS "createdAt"
`;

function asNumber(value: number | string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error("Stored money value exceeds the safe integer range.");
  return parsed;
}

function present(row: BookingRow) {
  return {
    ...row,
    priceKobo: asNumber(row.priceKobo),
    travelFeeKobo: asNumber(row.travelFeeKobo),
    depositRequiredKobo: asNumber(row.depositRequiredKobo),
    startAt: lagosIso(row.startAt),
    endAt: lagosIso(row.endAt),
    holdExpiresAt: row.holdExpiresAt ? lagosIso(row.holdExpiresAt) : null,
    createdAt: lagosIso(row.createdAt),
  };
}

export async function fetchBooking(id: string, db: Db) {
  const result = await db.query<BookingRow>(`SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1`, [id]);
  return result.rows[0] ? present(result.rows[0]) : null;
}

async function findSelection(db: Db, serviceId?: string, packageId?: string): Promise<Selection> {
  const result = serviceId
    ? await db.query<Selection>(`
        SELECT id, name, duration_min AS "durationMin", price_kobo AS "priceKobo",
          home_eligible AS "homeEligible", is_bridal AS "isBridal", id AS "serviceId",
          NULL::uuid AS "packageId"
        FROM services WHERE id = $1 AND is_active = true
      `, [serviceId])
    : await db.query<Selection>(`
        SELECT id, name, duration_min AS "durationMin", price_kobo AS "priceKobo",
          home_eligible AS "homeEligible", is_bridal AS "isBridal", NULL::uuid AS "serviceId",
          id AS "packageId"
        FROM service_packages WHERE id = $1 AND is_active = true
      `, [packageId]);
  const selection = result.rows[0];
  if (!selection) throw new HttpError(404, "NOT_FOUND", "We could not find that service.");
  return selection;
}

async function getTravelZone(db: Db, selection: Selection, locationType: "salon" | "home", zoneId?: string) {
  if (locationType === "salon") return null;
  if (!selection.homeEligible) {
    throw new HttpError(422, "AREA_NOT_COVERED", "This service is only available at the salon. Choose a salon appointment.");
  }
  if (!zoneId) throw new HttpError(422, "AREA_NOT_COVERED", "Choose a home-visit area.");
  const zone = await db.query<{ id: string; feeKobo: number | string; travelBufferMin: number }>(`
    SELECT id, fee_kobo AS "feeKobo", travel_buffer_min AS "travelBufferMin"
    FROM travel_zones WHERE id = $1 AND is_active = true
  `, [zoneId]);
  if (!zone.rows[0]) {
    throw new HttpError(422, "AREA_NOT_COVERED", "We do not travel to that area yet. Choose another area or book at the salon.");
  }
  return { ...zone.rows[0], feeKobo: asNumber(zone.rows[0].feeKobo) };
}

function isValidDate(date: string): boolean {
  const parsed = new Date(`${date}T12:00:00+01:00`);
  return Number.isFinite(parsed.getTime()) && lagosDate(parsed) === date;
}

async function computeSlots(db: Db, query: SlotQuery, now = new Date(), excludeBookingId?: string) {
  if (!isValidDate(query.date)) throw new HttpError(400, "VALIDATION_ERROR", "Choose a valid date.");
  const selection = await findSelection(db, query.serviceId, query.packageId);
  const zone = await getTravelZone(db, selection, query.locationType, query.travelZoneId);
  const [settings, hours, closures, bridalBlocks] = await Promise.all([
    db.query<{ slotMinutes: number; minNoticeHoursHome: number }>(
      "SELECT slot_minutes AS \"slotMinutes\", min_notice_hours_home AS \"minNoticeHoursHome\" FROM public_settings WHERE id = true",
    ),
    db.query<{ weekday: number; opensAt: string; closesAt: string }>(`
      SELECT weekday, to_char(opens_at, 'HH24:MI') AS "opensAt", to_char(closes_at, 'HH24:MI') AS "closesAt"
      FROM business_hours WHERE is_open = true
    `),
    db.query<{ closedDate: string }>("SELECT closed_date::text AS \"closedDate\" FROM business_closures"),
    db.query<{ eventDate: string }>(`
      SELECT event_date::text AS "eventDate" FROM bridal_blocks
      WHERE ($1::uuid IS NULL OR booking_id <> $1)
    `, [excludeBookingId ?? null]),
  ]);
  if (!settings.rows[0]) throw new HttpError(503, "SETTINGS_NOT_CONFIGURED", "Business settings have not been configured.");

  const dayStart = new Date(`${query.date}T00:00:00+01:00`);
  const startBound = new Date(dayStart.getTime() - 24 * 60 * 60 * 1000);
  const endBound = new Date(dayStart.getTime() + 48 * 60 * 60 * 1000);
  const busy = await db.query<{ start: Date; end: Date }>(`
    SELECT block_start_at AS start, block_end_at AS end
    FROM bookings
    WHERE status IN ('pending', 'confirmed')
      AND block_start_at < $2 AND block_end_at > $1
      AND ($3::uuid IS NULL OR id <> $3)
  `, [startBound, endBound, excludeBookingId ?? null]);

  const closed = closures.rows.some((row) => row.closedDate === query.date);
  const bridalUnavailable = selection.isBridal && bridalBlocks.rows.some((row) => row.eventDate === query.date);
  if (closed || bridalUnavailable) return [];

  const weekday = new Date(`${query.date}T12:00:00+01:00`).getUTCDay();
  const opening = hours.rows.find((row) => row.weekday === weekday);
  if (!opening) return [];
  const openAt = new Date(`${query.date}T${opening.opensAt}:00+01:00`).getTime();
  const closeAt = new Date(`${query.date}T${opening.closesAt}:00+01:00`).getTime();
  const bufferMs = (zone?.travelBufferMin ?? 0) * 60_000;
  const earliest = now.getTime() + (query.locationType === "home" ? settings.rows[0].minNoticeHoursHome * 3_600_000 : 0);
  const step = settings.rows[0].slotMinutes * 60_000;
  const durationMs = selection.durationMin * 60_000;
  const slots: { startAt: string; endAt: string }[] = [];

  for (let start = openAt; start + durationMs <= closeAt; start += step) {
    const end = start + durationMs;
    const blockStart = start - bufferMs;
    const blockEnd = end + bufferMs;
    if (start < earliest) continue;
    if (busy.rows.some((range) => blockStart < range.end.getTime() && blockEnd > range.start.getTime())) continue;
    slots.push({ startAt: lagosIso(start), endAt: lagosIso(end) });
  }
  return slots;
}

export async function getAvailableSlots(query: SlotQuery) {
  await inTransaction((client) => releaseExpiredHolds(client));
  return computeSlots(pool, query);
}

function bookingWhatsappUrl(booking: ReturnType<typeof present>): string {
  const whenFormat = new Intl.DateTimeFormat("en-NG", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  });
  const naira = (kobo: number) => new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(kobo / 100);
  const lines = [
    "Hello VSS Hair, I would like to book an appointment.",
    "",
    `Booking: ${booking.bookingRef}`,
    `Service: ${booking.itemName}`,
    `When: ${whenFormat.format(new Date(booking.startAt))}`,
    booking.locationType === "home"
      ? `Where: my place, ${booking.address}, ${booking.city}, ${booking.state}`
      : "Where: at the salon",
    `Price: ${naira(booking.priceKobo)}`,
    ...(booking.travelFeeKobo > 0 ? [`Travel fee: ${naira(booking.travelFeeKobo)}`] : []),
    ...(booking.isBridal
      ? [
          `Event date: ${booking.eventDate}`,
          `Venue: ${booking.venue}`,
          `Call time: ${booking.callTime}`,
          `Party size: ${booking.partySize}`,
          `Trial session: ${booking.trialSession ? "yes" : "no"}`,
        ]
      : []),
    ...(booking.depositRequiredKobo > 0 ? [`Deposit to pay: ${naira(booking.depositRequiredKobo)}`] : []),
    "",
    `Name: ${booking.customerName}`,
    `Phone: ${booking.customerPhone}`,
    "",
    booking.depositRequiredKobo > 0
      ? "Please send your account details so I can pay the deposit."
      : "Please confirm my appointment.",
  ];
  return `https://wa.me/${config.WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export async function createBooking(input: CreateBookingInput) {
  return inTransaction(async (client) => {
    await releaseExpiredHolds(client);
    const selection = await findSelection(client, input.serviceId, input.packageId);
    const zone = await getTravelZone(client, selection, input.locationType, input.home?.travelZoneId);
    const home = input.locationType === "home" ? input.home : undefined;
    if (selection.isBridal && !input.bridal) {
      throw new HttpError(400, "VALIDATION_ERROR", "Bridal bookings need a few more details.", [
        { path: "bridal", message: "Add the event date, venue, call time and party size" },
      ]);
    }

    const start = new Date(input.startAt);
    const date = lagosDate(start);
    const bridalBlock = selection.isBridal && input.bridal
      ? await client.query("SELECT 1 FROM bridal_blocks WHERE event_date = $1", [input.bridal.eventDate])
      : null;
    if (bridalBlock?.rowCount) {
      throw new HttpError(409, "SLOT_TAKEN", "That bridal date is already booked. Choose another date.");
    }

    const slotQuery: SlotQuery = {
      ...(input.serviceId ? { serviceId: input.serviceId } : { packageId: input.packageId }),
      date,
      locationType: input.locationType,
      ...(home ? { travelZoneId: home.travelZoneId } : {}),
    };
    const available = await computeSlots(client, slotQuery);
    if (!available.some((slot) => Date.parse(slot.startAt) === start.getTime())) {
      throw new HttpError(400, "VALIDATION_ERROR", "That time is not available. Choose another time.", [
        { path: "startAt", message: "Pick one of the times shown" },
      ]);
    }

    const settings = await client.query<{
      bookingHoldHours: number;
      bridalHoldHours: number;
      bridalDepositPercent: number;
    }>(`
      SELECT booking_hold_hours AS "bookingHoldHours", bridal_hold_hours AS "bridalHoldHours",
        bridal_deposit_percent AS "bridalDepositPercent"
      FROM public_settings WHERE id = true
    `);
    if (!settings.rows[0]) throw new HttpError(503, "SETTINGS_NOT_CONFIGURED", "Business settings have not been configured.");
    const itemPrice = asNumber(selection.priceKobo);
    const isBridal = selection.isBridal && Boolean(input.bridal);
    const deposit = isBridal ? Math.round((itemPrice * settings.rows[0].bridalDepositPercent) / 100) : 0;
    const bufferMs = (zone?.travelBufferMin ?? 0) * 60_000;
    const end = start.getTime() + selection.durationMin * 60_000 + bufferMs;
    const id = randomUUID();
    const inserted = await client.query(`
      INSERT INTO bookings (
        id, booking_ref, manage_token, customer_name, customer_phone, item_name,
        service_id, package_id, location_type, address, state, city, landmark, travel_zone_id,
        price_kobo, travel_fee_kobo, start_at, end_at, block_start_at, block_end_at,
        hold_expires_at, is_bridal, event_date, venue, call_time, party_size, trial_session,
        deposit_required_kobo, notes, inspiration_url
      ) VALUES (
        $1, 'BK-' || nextval('booking_reference_seq'), $2, $3, $4, $5,
        $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
        $16, $17, $18, $17, now() + ($19::text || ' hours')::interval, $20,
        $21, $22, $23, $24, $25, $26, $27, $28
      ) RETURNING id
    `, [
      id,
      randomBytes(32).toString("hex"),
      input.customerName,
      input.phone,
      selection.name,
      selection.serviceId,
      selection.packageId,
      input.locationType,
      home?.address ?? null,
      home?.state ?? null,
      home?.city ?? null,
      home?.landmark ?? null,
      zone?.id ?? null,
      itemPrice,
      zone?.feeKobo ?? 0,
      start,
      new Date(end),
      new Date(start.getTime() - bufferMs),
      isBridal && input.bridal ? settings.rows[0].bridalHoldHours : settings.rows[0].bookingHoldHours,
      isBridal,
      isBridal ? input.bridal?.eventDate : null,
      isBridal ? input.bridal?.venue : null,
      isBridal ? input.bridal?.callTime : null,
      isBridal ? input.bridal?.partySize : null,
      isBridal ? input.bridal?.trialSession ?? false : false,
      deposit,
      input.notes ?? null,
      input.inspirationUrl ?? null,
    ]);
    const booking = await fetchBooking(inserted.rows[0]!.id, client);
    if (!booking) throw new Error("Created booking could not be loaded.");
    return { booking, whatsappUrl: bookingWhatsappUrl(booking) };
  });
}

export async function findBookingByToken(token: string) {
  const result = await pool.query<{ id: string }>("SELECT id FROM bookings WHERE manage_token = $1", [token]);
  return result.rows[0] ? fetchBooking(result.rows[0].id, pool) : null;
}

export async function manageBooking(token: string, action: { action: "cancel" } | { action: "reschedule"; startAt: string }) {
  return inTransaction(async (client) => {
    await releaseExpiredHolds(client);
    const found = await client.query<{ id: string }>("SELECT id FROM bookings WHERE manage_token = $1 FOR UPDATE", [token]);
    if (!found.rows[0]) throw new HttpError(404, "NOT_FOUND", "We could not find that booking. Check the link in your message.");
    const booking = await fetchBooking(found.rows[0].id, client);
    if (!booking) throw new HttpError(404, "NOT_FOUND", "We could not find that booking.");
    if (action.action === "cancel") {
      if (!["pending", "confirmed"].includes(booking.status)) {
        throw new HttpError(422, "INVALID_STATUS_TRANSITION", "This booking can no longer be cancelled.");
      }
      await client.query("UPDATE bookings SET status = 'cancelled', hold_expires_at = NULL WHERE id = $1", [booking.id]);
      if (booking.isBridal && booking.depositPaid && booking.eventDate) {
        await client.query("DELETE FROM bridal_blocks WHERE event_date = $1 AND booking_id = $2", [booking.eventDate, booking.id]);
      }
    } else {
      if (!["pending", "confirmed"].includes(booking.status)) {
        throw new HttpError(422, "INVALID_STATUS_TRANSITION", "Only a pending or confirmed booking can be rescheduled.");
      }
      if (Date.parse(action.startAt) <= Date.now()) {
        throw new HttpError(400, "VALIDATION_ERROR", "Choose a time in the future.", [
          { path: "startAt", message: "Choose a time in the future." },
        ]);
      }
      const start = new Date(action.startAt);
      const startDate = lagosDate(start);
      const selectedItem = booking.serviceId
        ? await findSelection(client, booking.serviceId)
        : await findSelection(client, undefined, booking.packageId ?? undefined);
      const zoneIdResult = await client.query<{ travelZoneId: string | null; buffer: number }>(`
        SELECT travel_zone_id AS "travelZoneId", COALESCE(t.travel_buffer_min, 0) AS buffer
        FROM bookings b LEFT JOIN travel_zones t ON t.id = b.travel_zone_id WHERE b.id = $1
      `, [booking.id]);
      const zoneId = zoneIdResult.rows[0]?.travelZoneId ?? undefined;
      const slots = await computeSlots(client, {
        ...(booking.serviceId ? { serviceId: booking.serviceId } : { packageId: booking.packageId! }),
        date: startDate,
        locationType: booking.locationType,
        ...(zoneId ? { travelZoneId: zoneId } : {}),
      }, new Date(), booking.id);
      if (!slots.some((slot) => Date.parse(slot.startAt) === start.getTime())) {
        throw new HttpError(409, "SLOT_TAKEN", "That time is already taken by another booking.");
      }
      const end = new Date(start.getTime() + (selectedItem.durationMin + (zoneIdResult.rows[0]?.buffer ?? 0)) * 60_000);
      const blockStart = new Date(start.getTime() - (zoneIdResult.rows[0]?.buffer ?? 0) * 60_000);
      await client.query(`
        UPDATE bookings SET start_at = $2, end_at = $3, block_start_at = $4, block_end_at = $3
        WHERE id = $1
      `, [booking.id, start, end, blockStart]);
    }
    const updated = await fetchBooking(booking.id, client);
    if (!updated) throw new Error("Updated booking could not be loaded.");
    return updated;
  });
}

export { computeSlots };
