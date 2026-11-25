import type { Booking } from "../shared";
import { addDaysToDate, lagosDateString } from "../lib/lagosDate";
import { getState } from "./db"; // assumption B2: getState() returns the live store
import type { BusyRange } from "./bookingEngine";
import { seedId } from "./seed";
import { lagosIso, lagosMs } from "./slots";

// A stored booking is the shared Booking plus a private blockStart (start minus travel buffer, in ms)
export type StoredBooking = Booking & { blockStart: number };

let seeded = false;

type SampleFields = Partial<StoredBooking> &
  Pick<StoredBooking, "status" | "customerName" | "itemName" | "locationType" | "startAt" | "priceKobo">;

function sample(n: number, fields: SampleFields, durationMin: number, bufferMin = 0): StoredBooking {
  const start = Date.parse(fields.startAt);
  return {
    id: `00000011-0000-4000-8000-${String(n).padStart(12, "0")}`,
    bookingRef: `BK-9000${n}`,
    manageToken: `sample-token-${n}`,
    customerPhone: `234801234567${n}`,
    serviceId: null, packageId: null,
    address: null, state: null, city: null, landmark: null,
    travelFeeKobo: 0,
    holdExpiresAt: null,
    isBridal: false, eventDate: null, venue: null, callTime: null, partySize: null, trialSession: false,
    depositRequiredKobo: 0, depositPaid: false,
    notes: null,
    createdAt: new Date(Date.now() - n * 5 * 3_600_000).toISOString(),
    endAt: lagosIso(start + (durationMin + bufferMin) * 60_000), // includes the buffer after, as the schema says
    blockStart: start - bufferMin * 60_000,
    ...fields,
  } as StoredBooking; // if TypeScript says a field is missing from your Booking, add it here
}

// Nine sample bookings, one for each situation, added once. Bookings from the public wizard are added by your FE-T9 handler
function ensureSamples(): void {
  if (seeded) return;
  seeded = true;
  const state = getState();
  if (state.bookings.some((booking) => booking.bookingRef.startsWith("BK-9000"))) return;

  const today = lagosDateString(Date.now());
  const at = (days: number, time: string) => lagosIso(lagosMs(addDaysToDate(today, days), time));
  const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
  const bridalDate = addDaysToDate(today, 60);

  state.bookings.push(
    // 1. A normal request waiting for her answer
    sample(1, { status: "pending", customerName: "Ada Obi", itemName: "Silk press", serviceId: seedId(4, 1), locationType: "salon", startAt: at(1, "10:00"), priceKobo: 2500000, holdExpiresAt: inHours(20), notes: "I have 4c hair." }, 90),
    // 2. A bridal request with a deposit due and not yet confirmed, at the customer's place
    sample(2, {
      status: "pending", customerName: "Ngozi Eze", itemName: "Bridal glam package", packageId: seedId(5, 1), locationType: "home", startAt: at(44, "08:00"),
      priceKobo: 18000000, travelFeeKobo: 1000000, address: "5 Admiralty Way", city: "Lekki", state: "Lagos", landmark: "the roundabout",
      isBridal: true, eventDate: addDaysToDate(today, 45), venue: "Eko Hotel, Victoria Island", callTime: "06:00", partySize: 5, trialSession: true,
      depositRequiredKobo: 9000000, holdExpiresAt: inHours(40),
    }, 240, 90),
    // 3. Confirmed home visit
    sample(3, { status: "confirmed", customerName: "Funke Bello", itemName: "Knotless braids", serviceId: seedId(4, 2), locationType: "home", startAt: at(2, "14:00"), priceKobo: 4500000, travelFeeKobo: 800000, address: "14 Awolowo Road", city: "Ikoyi", state: "Lagos" }, 240, 60),
    // 4. Confirmed salon visit, the same day, earlier
    sample(4, { status: "confirmed", customerName: "Amaka Obi", itemName: "Silk press", serviceId: seedId(4, 1), locationType: "salon", startAt: at(2, "09:00"), priceKobo: 2500000 }, 90),
    // 5. Bridal, confirmed, deposit already confirmed (so its date is blocked)
    sample(5, {
      status: "confirmed", customerName: "Tolu Ade", itemName: "Bridal makeup", serviceId: seedId(4, 5), locationType: "salon", startAt: at(59, "09:00"), priceKobo: 8000000,
      isBridal: true, eventDate: bridalDate, venue: "Oriental Hotel, Lagos", callTime: "07:00", partySize: 3, depositRequiredKobo: 4000000, depositPaid: true,
    }, 120),
    // 6. Completed, in the past
    sample(6, { status: "completed", customerName: "Halima Musa", itemName: "Manicure and pedicure", serviceId: seedId(4, 8), locationType: "salon", startAt: at(-3, "11:00"), priceKobo: 1800000 }, 90),
    // 7. No-show, in the past
    sample(7, { status: "no_show", customerName: "Chioma Nwosu", itemName: "Soft glam makeup", serviceId: seedId(4, 7), locationType: "salon", startAt: at(-2, "15:00"), priceKobo: 3000000 }, 75),
    // 8. Cancelled
    sample(8, { status: "cancelled", customerName: "Bisi Alabi", itemName: "Silk press", serviceId: seedId(4, 1), locationType: "salon", startAt: at(3, "10:00"), priceKobo: 2500000 }, 90),
    // 9. Confirmed, and the visit started three hours ago, so she can now mark it completed or no-show
    sample(9, { status: "confirmed", customerName: "Kemi Ola", itemName: "Wig install and styling", serviceId: seedId(4, 3), locationType: "salon", startAt: lagosIso(Date.now() - 3 * 3_600_000), priceKobo: 1500000 }, 60),
  );

  // Booking 5 has a confirmed deposit, so its bridal date is already blocked
  if (!state.availability.bridalBlocks.includes(bridalDate)) state.availability.bridalBlocks.push(bridalDate);
}

// The only functions the admin booking handlers use
export function allBookings(): StoredBooking[] {
  ensureSamples();
  return getState().bookings as StoredBooking[];
}

export function findBooking(id: string): StoredBooking | undefined {
  return allBookings().find((booking) => booking.id === id);
}

export function saveBooking(updated: StoredBooking): void {
  const list = allBookings();
  const index = list.findIndex((booking) => booking.id === updated.id);
  if (index >= 0) list[index] = updated;
}

// Every OTHER live booking, as a busy range that includes its travel time before and after
export function busyExcluding(id: string): BusyRange[] {
  return allBookings()
    .filter((booking) => booking.id !== id && (booking.status === "pending" || booking.status === "confirmed"))
    .map((booking) => ({ start: booking.blockStart, end: Date.parse(booking.endAt) }));
}

export function bridalBlocks(): string[] {
  return getState().availability.bridalBlocks;
}

export function applyEffects(effects: { addBridalBlock?: string; removeBridalBlock?: string }): void {
  const blocks = bridalBlocks();
  if (effects.addBridalBlock && !blocks.includes(effects.addBridalBlock)) blocks.push(effects.addBridalBlock);
  if (effects.removeBridalBlock) {
    const index = blocks.indexOf(effects.removeBridalBlock);
    if (index >= 0) blocks.splice(index, 1);
  }
}