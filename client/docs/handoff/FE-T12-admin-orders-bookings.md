# FE-T12: Admin orders and bookings

Purpose: the two admin screens the owner uses every day, Orders and Bookings, plus the mock admin API for both.

## What was built
- Routes `/admin/orders` and `/admin/bookings` (a detail opens inside the same page with `?order=<id>` or `?booking=<id>`)
- `features/admin/orders/`: `orderRules`, `orderActions`, `orderFilters` (+ tests), `queries`, `OrderStatusBadge`, `OrderFilterBar`, `OrderList`, `OrderActions`, `OrderDetail`
- `features/admin/bookings/`: `bookingRules`, `bookingActions`, `bookingFilters`, `calendar` (+ tests), `queries`, `BookingStatusBadge`, `BookingFilterBar`, `BookingList` (+ `BookingRow`), `BookingCalendar`, `BookingActions`, `BookingDetail`
- `features/admin/adminErrors.ts`, `features/admin/retry.ts`
- `pages/admin/AdminOrders.tsx`, `pages/admin/AdminBookings.tsx`
- Mock admin API: `mocks/adminAuth.ts`, `mocks/adminStore.ts`, `mocks/orderEngine.ts`, `mocks/adminBookingStore.ts`, `mocks/bookingEngine.ts`, `mocks/handlers/adminOrders.ts`, `mocks/handlers/adminBookings.ts`
- `lib/format.ts`: `formatDateShort`, `formatDateTime`

## How other parts use it
- Status words: `ORDER_STATUS_LABEL[status]`, `BOOKING_STATUS_LABEL[status]`
- What can I do with this? `availableActions(order)` and `availableBookingActions(booking, nowIso)` return the buttons to show, main action first
- The request bodies (`PATCH`):
  - Orders: `{ action: "confirm_payment" }`, `{ action: "set_status", status: "processing" | "shipped" | "delivered" | "cancelled" }`, `{ action: "set_tracking", courierTracking }`
  - Bookings: `{ action: "confirm_deposit" }`, `{ action: "set_status", status: "confirmed" | "completed" | "no_show" | "cancelled" }`, `{ action: "reschedule", startAt }` (ISO with offset)
- List queries: orders `status`, `q`, `page`, `pageSize`. Bookings `status`, `type` (`salon`, `home`, `bridal`), `q`, `when` (`upcoming`, `past`, `all`), `from`, `to`, `page`, `pageSize` (max 200). Both answer `{ data, meta }`
- **What the real server (BE-T6) must do, taken from the mock engines and tests:**
  - `401` without a valid token. Wrong move: `422 INVALID_STATUS_TRANSITION` with a plain message. Missing record: `404`. Bad body: `400 VALIDATION_ERROR`
  - Confirming payment or a deposit twice changes nothing. Only the confirm actions set `paid_at` and `deposit_paid`, and record which admin did it
  - Cancelling an order puts the items back into stock, once
  - A bridal booking cannot be confirmed before its deposit when one is due
  - A booking cannot be completed or marked no-show before its start time
  - Confirming a bridal deposit adds a `bridal_block` for the event date. A second deposit for a blocked date: `409 CONFLICT`. Cancelling a bridal booking with a confirmed deposit frees the date
  - Reschedule keeps the length and the travel buffer, and an overlap with another live booking is `409 SLOT_TAKEN`. A time in the past is `400`
- Calendar: `groupByDay(bookings)`, `monthRange(month)`, `leadingBlanks(month)` (Monday first). One request loads a whole month
- Filters live in the address bar. `parseOrderFilters` and `parseBookingFilters` ignore bad values
- `describeAdminFailure(error)` turns a server error into words. `retryUnlessRefused` stops useless retries on `401` and `404`

## How to test it
`npm run test` for all the rules, then the checklists in both task files. The mock has 7 sample orders (`VSS-90001` to `VSS-90007`) and 9 sample bookings (`BK-90001` to `BK-90009`).

## Assumptions and known limitations
- The `PATCH` body shapes are local to the admin features until CCR-3 and CCR-4 are approved
- The mock does not put items back into stock on cancel, and does not record the confirming admin
- Booking rules that go beyond Section 3 (my reading, see Q49 to Q52): a bridal booking is confirmed only after its deposit, completed and no-show only after the start time, and reschedule only checks overlaps (not opening hours)
- Pickup orders still use the same status words as delivery (Q46)
- `manageToken` is sent to the admin screens because the shared `Booking` has it. The real server may omit it for admin
- Sample data exists only in the mock and disappears with `VITE_USE_MOCKS=false`

## Related tasks
- Previous: [FE-T11](./FE-T11-admin-shell-and-login.md)
- Next: [FE-T13](./FE-T13-admin-products-and-services.md)