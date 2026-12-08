import { app } from "./app";
import { connectDatabase, disconnectDatabase } from "./config/database";
import { env } from "./config/env";

await connectDatabase();

const server = Bun.serve({
  port: env.API_PORT,
  fetch: app.fetch,
});

console.info(`Univeil API listening on http://localhost:${server.port}`);

let shutdownPromise: Promise<void> | undefined;

function shutdown(signal: NodeJS.Signals) {
  if (shutdownPromise) return shutdownPromise;

  console.info(`Received ${signal}; shutting down API`);
  shutdownPromise = (async () => {
    server.stop(true);
    await disconnectDatabase();
  })().catch((error: unknown) => {
    console.error("API shutdown failed", error);
    process.exitCode = 1;
  });

  return shutdownPromise;
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
