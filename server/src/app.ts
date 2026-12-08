import cors from "cors";
import express from "express";
import helmet from "helmet";
import { config } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { healthRouter } from "./routes/health.js";
import { catalogRouter } from "./routes/catalog.js";
import { adminAuthRouter } from "./routes/adminAuth.js";
import { ordersRouter } from "./routes/orders.js";
import { adminOrdersRouter } from "./routes/adminOrders.js";
import { bookingsRouter, adminBookingsRouter } from "./routes/bookings.js";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || config.CORS_ORIGINS.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error("Origin is not allowed by CORS."));
  },
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  maxAge: 600,
}));
app.use(express.json({ limit: "1mb" }));

app.use("/api/v1", healthRouter);
app.use("/api/v1", catalogRouter);
app.use("/api/v1", adminAuthRouter);
app.use("/api/v1", ordersRouter);
app.use("/api/v1", adminOrdersRouter);
app.use("/api/v1", bookingsRouter);
app.use("/api/v1", adminBookingsRouter);
app.use(notFound);
app.use(errorHandler);
