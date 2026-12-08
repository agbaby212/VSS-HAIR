import { z } from "zod";

const phoneSchema = z.string().trim()
  .transform((value) => value.replace(/[^\d+]/g, "").replace(/^\+/, ""))
  .transform((value) => value.startsWith("0") ? `234${value.slice(1)}` : value)
  .refine((value) => /^234[789]\d{9}$/.test(value), "Enter a Nigerian phone number, like 08012345678");

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  email: z.string().trim().toLowerCase().email().optional(),
  fulfilment: z.enum(["delivery", "pickup"]),
  state: z.string().trim().min(2).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  address: z.string().trim().min(5).max(250).optional(),
  notes: z.string().trim().max(500).optional(),
  items: z.array(z.object({ variantId: z.string().uuid(), qty: z.number().int().min(1).max(20) })).min(1),
}).refine((value) => value.fulfilment === "pickup" || (value.state && value.city && value.address), {
  message: "Delivery needs a state, city and address",
  path: ["address"],
});

export const createBookingSchema = z.object({
  serviceId: z.string().uuid().optional(),
  packageId: z.string().uuid().optional(),
  locationType: z.enum(["salon", "home"]),
  startAt: z.string().datetime({ offset: true }),
  customerName: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  notes: z.string().trim().max(500).optional(),
  inspirationUrl: z.string().url().optional(),
  home: z.object({
    travelZoneId: z.string().uuid(),
    state: z.string(),
    city: z.string(),
    address: z.string().min(5).max(250),
    landmark: z.string().max(120).optional(),
  }).optional(),
  bridal: z.object({
    eventDate: z.string().date(),
    venue: z.string().min(2).max(160),
    callTime: z.string().regex(/^\d{2}:\d{2}$/),
    partySize: z.number().int().min(1).max(30),
    trialSession: z.boolean(),
  }).optional(),
}).refine((value) => Boolean(value.serviceId) !== Boolean(value.packageId), {
  message: "Choose a service or a package",
  path: ["serviceId"],
}).refine((value) => value.locationType !== "home" || Boolean(value.home), {
  message: "Home service needs an address",
  path: ["home"],
});

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

export const productListQuerySchema = z.object({
  category: z.enum(["bundles", "frontals_closures", "wigs", "extensions", "hair_care"]).optional(),
  texture: z.string().max(80).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  color: z.string().max(80).optional(),
  length: z.coerce.number().int().min(1).optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});

export const slotsQuerySchema = z.object({
  serviceId: z.string().uuid().optional(),
  packageId: z.string().uuid().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-05"),
  locationType: z.enum(["salon", "home"]),
  travelZoneId: z.string().uuid().optional(),
}).refine((value) => Boolean(value.serviceId) !== Boolean(value.packageId), {
  message: "Choose a service or package",
  path: ["serviceId"],
});

export const manageBookingActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("reschedule"), startAt: z.string().datetime({ offset: true }) }),
]);

export const adminOrderActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm_payment") }),
  z.object({ action: z.literal("set_status"), status: z.enum(["processing", "shipped", "delivered", "cancelled"]) }),
  z.object({ action: z.literal("set_tracking"), courierTracking: z.string().trim().min(3).max(100) }),
]);

export const adminBookingActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm_deposit") }),
  z.object({ action: z.literal("set_status"), status: z.enum(["confirmed", "completed", "no_show", "cancelled"]) }),
  z.object({ action: z.literal("reschedule"), startAt: z.string().datetime({ offset: true }) }),
]);

export const adminOrdersQuerySchema = z.object({
  status: z.enum(["pending", "paid", "processing", "shipped", "delivered", "cancelled"]).optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminBookingsQuerySchema = z.object({
  status: z.enum(["pending", "confirmed", "cancelled", "completed", "no_show"]).optional(),
  type: z.enum(["salon", "home", "bridal"]).optional(),
  when: z.enum(["upcoming", "past", "all"]).default("upcoming"),
  q: z.string().trim().max(80).optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
}).refine((value) => !value.from || !value.to || value.from <= value.to, {
  message: "The from date must be before the to date",
  path: ["from"],
});
