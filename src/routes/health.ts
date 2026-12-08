import { Router, type Request, type Response } from "express";
import type { AppConfig } from "../config/env";
import { okResponse } from "../types/api";

export function createHealthRouter(config: AppConfig): Router {
  const router = Router();

  router.get("/", (_req: Request, res: Response) => {
    res.status(200).json(
      okResponse({
        status: "healthy",
        service: "marketmate-api",
        environment: config.nodeEnv,
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      })
    );
  });

  return router;
}
