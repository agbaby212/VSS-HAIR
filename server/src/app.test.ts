import assert from "node:assert/strict";
import { after, test } from "node:test";

process.env.DATABASE_URL ??= "postgresql://postgres:postgres@localhost:5432/vss_hair";
process.env.CORS_ORIGINS ??= "http://localhost:5173";
process.env.JWT_SECRET ??= "test-only-secret-that-is-at-least-thirty-two-characters";
process.env.WHATSAPP_NUMBER ??= "2348079055526";

const [{ app }, { pool }] = await Promise.all([import("./app.js"), import("./db/pool.js")]);
const server = app.listen(0);
const address = server.address();

if (!address || typeof address === "string") {
  throw new Error("Test HTTP server did not start.");
}

const baseUrl = `http://127.0.0.1:${address.port}`;

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await pool.end();
});

test("unknown API routes use the standard JSON error shape", async () => {
  const response = await fetch(`${baseUrl}/api/v1/not-implemented`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    error: { code: "NOT_FOUND", message: "We could not find that resource." },
  });
});

test("allows configured frontend origins", async () => {
  const response = await fetch(`${baseUrl}/api/v1/not-implemented`, {
    headers: { Origin: "http://localhost:5173" },
  });
  assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:5173");
});

test("validates checkout requests before accessing the database", async () => {
  const response = await fetch(`${baseUrl}/api/v1/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, "VALIDATION_ERROR");
});

test("protects admin order endpoints", async () => {
  const response = await fetch(`${baseUrl}/api/v1/admin/orders`);
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error.code, "UNAUTHORIZED");
});
