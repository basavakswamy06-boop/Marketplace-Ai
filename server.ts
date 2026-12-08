import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { HTTP_LIMITS, loadEnv, getLogger } from "./src/config";
import { createApp } from "./src/server/createApp";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer(): Promise<void> {
  // Fail fast at boot if required environment configuration is missing or invalid
  const config = loadEnv();
  const logger = getLogger();

  const app = createApp({ config });

  // Serve Vite dev middleware in development or built SPA assets in production
  if (!config.isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).json({
          ok: false,
          data: null,
          error: { code: "NOT_FOUND", message: "Application build not found." },
          warnings: [],
        });
      }
    });
  }

  const server = http.createServer(app);
  server.requestTimeout = HTTP_LIMITS.REQUEST_TIMEOUT_MS;

  server.listen(config.port, "0.0.0.0", () => {
    logger.info({ port: config.port, env: config.nodeEnv }, "MarketMate AI server listening");
  });

  // Graceful shutdown on SIGTERM / SIGINT
  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Received shutdown signal, closing HTTP server");

    const forceExitTimer = setTimeout(() => {
      logger.error("Graceful shutdown timed out; forcing exit");
      process.exit(1);
    }, HTTP_LIMITS.SHUTDOWN_TIMEOUT_MS);
    forceExitTimer.unref();

    server.close((err) => {
      clearTimeout(forceExitTimer);
      if (err) {
        logger.error({ err: err.message }, "Error while closing HTTP server");
        process.exit(1);
      }
      logger.info("HTTP server closed cleanly");
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

startServer().catch((err) => {
  // Boot failure: print safe error message without dumping full env
  console.error("MarketMate AI failed to boot:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
