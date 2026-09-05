import { z } from "zod";

/**
 * Health Check API Response Schema (/api/v1/health)
 */
export const HealthResponseDataSchema = z.object({
  status: z.enum(["ok", "degraded", "down"]),
  service: z.string(),
  version: z.string(),
  environment: z.string(),
  uptime: z.number(),
  timestamp: z.string(),
});

export type HealthResponseData = z.infer<typeof HealthResponseDataSchema>;

export const HealthCheckResponseSchema = z.object({
  success: z.literal(true),
  data: HealthResponseDataSchema,
});

export type HealthCheckResponse = z.infer<typeof HealthCheckResponseSchema>;
