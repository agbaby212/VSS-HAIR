import { jwtVerify } from "jose";
import type { RequestHandler } from "express";
import { config } from "../config/env.js";
import { pool } from "../db/pool.js";
import { HttpError } from "./errorHandler.js";

declare global {
  namespace Express {
    interface Request {
      adminId?: string;
    }
  }
}

const jwtKey = new TextEncoder().encode(config.JWT_SECRET);

export const requireAdmin: RequestHandler = async (request, _response, next) => {
  const authorization = request.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    next(new HttpError(401, "UNAUTHORIZED", "Please log in to continue."));
    return;
  }

  let adminId: string;
  try {
    const { payload } = await jwtVerify(authorization.slice(7), jwtKey, {
      issuer: "vss-hair-api",
      audience: "vss-hair-admin",
    });
    if (!payload.sub) throw new Error("Missing admin subject");
    adminId = payload.sub;
  } catch {
    next(new HttpError(401, "UNAUTHORIZED", "Please log in to continue."));
    return;
  }

  const result = await pool.query<{ id: string }>(
    "SELECT id FROM admins WHERE id = $1 AND is_active = true",
    [adminId],
  );
  if (!result.rowCount) {
    next(new HttpError(401, "UNAUTHORIZED", "Please log in to continue."));
    return;
  }

  request.adminId = adminId;
  next();
};

export { jwtKey };
