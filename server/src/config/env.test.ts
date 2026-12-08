import assert from "node:assert/strict";
import test from "node:test";
import { serverEnvSchema } from "./envSchema.js";

test("requires a valid database URL and applies safe local defaults", () => {
  const result = serverEnvSchema.safeParse({
    DATABASE_URL: "postgresql://user:pass@localhost:5432/vss",
    JWT_SECRET: "a-development-secret-that-is-long-enough",
    WHATSAPP_NUMBER: "2348079055526",
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.PORT, 4000);
    assert.equal(result.data.DATABASE_SSL, false);
    assert.equal(result.data.NODE_ENV, "development");
  }
});

test("rejects malformed configuration instead of silently starting", () => {
  assert.equal(serverEnvSchema.safeParse({
    DATABASE_URL: "not-a-url",
    PORT: "0",
    JWT_SECRET: "too-short",
    WHATSAPP_NUMBER: "phone",
  }).success, false);
});
