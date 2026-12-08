import { app } from "./app.js";
import { config } from "./config/env.js";
import { pool } from "./db/pool.js";

const server = app.listen(config.PORT, () => {
  console.info(`VSS Hair API listening on port ${config.PORT}`);
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.info(`${signal} received; shutting down.`);

  try {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  } catch (error) {
    console.error("Failed to close HTTP server cleanly", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

process.on("SIGTERM", () => void shutdown("SIGTERM").catch((error: unknown) => {
  console.error("Failed to shut down cleanly", error);
  process.exitCode = 1;
}));
process.on("SIGINT", () => void shutdown("SIGINT").catch((error: unknown) => {
  console.error("Failed to shut down cleanly", error);
  process.exitCode = 1;
}));
