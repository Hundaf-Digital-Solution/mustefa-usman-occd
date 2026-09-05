import { Request, Response } from "express";
import { HealthCheckResponse } from "@occd/contracts";
import { SYSTEM_INFO } from "@occd/config";
import { env } from "../../../config/env.js";
import { AppRequest } from "../../../shared/types/index.js";

export class HealthController {
  public static getHealth(req: Request, res: Response): void {
    const correlationId = (req as AppRequest).correlationId;

    const payload: HealthCheckResponse = {
      success: true,
      data: {
        status: "ok",
        service: SYSTEM_INFO.SYSTEM_TITLE,
        version: SYSTEM_INFO.VERSION,
        environment: env.NODE_ENV,
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    };

    res.status(200).json({
      ...payload,
      meta: {
        timestamp: payload.data.timestamp,
        correlationId,
      },
    });
  }
}
