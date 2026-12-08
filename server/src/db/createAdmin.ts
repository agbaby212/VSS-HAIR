import bcrypt from "bcryptjs";
import { adminLoginSchema } from "../contracts.js";
import { pool } from "./pool.js";

async function createAdmin(): Promise<void> {
  const parsed = adminLoginSchema.safeParse({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!parsed.success) {
    throw new Error("Set a valid ADMIN_EMAIL and ADMIN_PASSWORD (at least one character) in the environment.");
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  await pool.query(
    `INSERT INTO admins (email, password_hash)
     VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, is_active = true`,
    [parsed.data.email, passwordHash],
  );
  console.info(`Admin account created or updated for ${parsed.data.email}`);
}

createAdmin()
  .catch((error: unknown) => {
    console.error("Could not create admin account", error);
    process.exitCode = 1;
  })
  .finally(async () => pool.end());
