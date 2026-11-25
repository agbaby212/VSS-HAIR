import { bookingHandlers } from "./bookings";
import { catalogHandlers } from "./catalog";
import { orderHandlers } from "./orders";
import { adminHandlers } from "./admin";
import { adminOrdersHandlers } from "./adminOrders";
import { adminBookingsHandlers } from "./adminBookings";

export const handlers = [
  ...catalogHandlers,
  ...orderHandlers,
  ...bookingHandlers,
  ...adminHandlers,
  ...adminOrdersHandlers,
  ...adminBookingsHandlers,
];