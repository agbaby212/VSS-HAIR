import { http, HttpResponse } from "msw";
import { adminBookingActionSchema } from "../../features/admin/bookings/bookingActionRules";
import { BOOKING_TYPES, BOOKING_WHEN } from "../../features/admin/bookings/bookingFilters";
import { lagosDateString } from "../../lib/lagosDate";
import { BOOKING_STATUSES, bookingSchema } from "../../shared";
import { checkAdmin } from "../adminAuth";
import { allBookings, applyEffects, bridalBlocks, busyExcluding, findBooking, saveBooking, type StoredBooking } from "../adminBookingStore";
import { applyBookingAction } from "../bookingEngine";
import { releaseExpiredHolds } from "../db";
import { lagosMs } from "../slots";

// Build the address the same way your other handlers do
const apiUrl = (path: string) => `${import.meta.env.VITE_API_URL}${path}`;

const notFound = () => HttpResponse.json({ error: { code: "NOT_FOUND", message: "We could not find that booking" } }, { status: 404 });

// Removes blockStart and anything else that is not in the contract
const present = (booking: StoredBooking) => bookingSchema.parse(booking);

export const adminBookingsHandlers = [
  http.get(apiUrl("/admin/bookings"), ({ request }) => {
    const denied = checkAdmin(request);
    if (denied) return denied;
    releaseExpiredHolds();

    const url = new URL(request.url);
    const status = BOOKING_STATUSES.find((candidate) => candidate === url.searchParams.get("status"));
    const type = BOOKING_TYPES.find((candidate) => candidate === url.searchParams.get("type"));
    const when = BOOKING_WHEN.find((candidate) => candidate === url.searchParams.get("when")) ?? "all";
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "", 10) || 1);
    const pageSize = Math.min(200, Math.max(1, Number.parseInt(url.searchParams.get("pageSize") ?? "", 10) || 20));

    const todayStart = lagosMs(lagosDateString(Date.now()), "00:00"); // "upcoming" includes today's visits, so she can close them

    const matches = allBookings()
      .filter((booking) => !status || booking.status === status)
      .filter((booking) => {
        if (type === "salon") return booking.locationType === "salon";
        if (type === "home") return booking.locationType === "home";
        if (type === "bridal") return booking.isBridal; // a lens: a bridal booking can also be at home
        return true;
      })
      .filter((booking) => {
        const start = Date.parse(booking.startAt);
        return when === "upcoming" ? start >= todayStart : when === "past" ? start < todayStart : true;
      })
      .filter((booking) => {
        const day = lagosDateString(Date.parse(booking.startAt));
        return (!from || day >= from) && (!to || day <= to);
      })
      .filter((booking) => !q || [booking.bookingRef, booking.customerName, booking.customerPhone, booking.itemName].some((text) => text.toLowerCase().includes(q)))
      // Upcoming and the calendar read soonest first. The past reads newest first
      .sort((a, b) => (when === "past" ? Date.parse(b.startAt) - Date.parse(a.startAt) : Date.parse(a.startAt) - Date.parse(b.startAt)));

    const total = matches.length;
    return HttpResponse.json({
      data: matches.slice((page - 1) * pageSize, page * pageSize).map(present),
      meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  }),

  http.get(apiUrl("/admin/bookings/:id"), ({ request, params }) => {
    const denied = checkAdmin(request);
    if (denied) return denied;
    releaseExpiredHolds();
    const booking = findBooking(String(params.id));
    return booking ? HttpResponse.json({ data: present(booking) }) : notFound();
  }),

  http.patch(apiUrl("/admin/bookings/:id"), async ({ request, params }) => {
    const denied = checkAdmin(request);
    if (denied) return denied;
    releaseExpiredHolds(); // an expired hold may have just cancelled this booking

    // 1. Is the request itself well formed? (400)
    const parsed = adminBookingActionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return HttpResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid request body",
            details: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
          },
        },
        { status: 400 },
      );
    }

    // 2. Does the booking exist? (404)
    const booking = findBooking(String(params.id));
    if (!booking) return notFound();

    // 3. Is this allowed right now? (400, 409 or 422)
    const result = applyBookingAction(booking, parsed.data, {
      now: new Date().toISOString(),
      busy: busyExcluding(booking.id),
      bridalBlocks: [...bridalBlocks()],
    });
    if (!result.ok) {
      return HttpResponse.json(
        { error: { code: result.code, message: result.message, ...(result.details ? { details: result.details } : {}) } },
        { status: result.httpStatus },
      );
    }

    saveBooking(result.booking);
    applyEffects(result.effects); // block or free the bridal date
    return HttpResponse.json({ data: present(result.booking) });
  }),
];