import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import { adminLoginSchema } from "../contracts.js";
import { pool } from "../db/pool.js";
import { parseBody, sendData } from "../lib/http.js";
import { HttpError } from "../middleware/errorHandler.js";
import { jwtKey } from "../middleware/requireAdmin.js";

export const adminAuthRouter = Router();

const invalidCredentials = () => new HttpError(401, "UNAUTHORIZED", "Wrong email or password");
const dummyHash = bcrypt.hash(crypto.randomUUID(), 12);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_request, response) => {
    response.status(429).json({ error: { code: "RATE_LIMITED", message: "Too many login attempts. Please try again later." } });
  },
});

adminAuthRouter.post("/admin/login", loginLimiter, async (request, response) => {
  const input = parseBody(adminLoginSchema, request);
  const result = await pool.query<{ id: string; password_hash: string }>(
    "SELECT id, password_hash FROM admins WHERE email = $1 AND is_active = true",
    [input.email],
  );
  const storedHash = result.rows[0]?.password_hash ?? await dummyHash;
  const validPassword = await bcrypt.compare(input.password, storedHash);
  const adminId = result.rows[0]?.id;

  if (!validPassword || !adminId) throw invalidCredentials();

  await pool.query("UPDATE admins SET last_login_at = now() WHERE id = $1", [adminId]);
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(adminId)
    .setIssuer("vss-hair-api")
    .setAudience("vss-hair-admin")
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(jwtKey);
  sendData(response, { token });
});
