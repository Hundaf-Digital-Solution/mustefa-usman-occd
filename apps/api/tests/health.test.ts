import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app/app.js";

describe("Health Check API (/api/v1/health)", () => {
  const app = createApp();

  it("should return 200 OK with healthy status payload", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBeDefined();
    expect(response.body.data.status).toBe("ok");
    expect(response.body.data.service).toBeDefined();
    expect(response.body.data.version).toBeDefined();
    expect(response.body.data.uptime).toBeTypeOf("number");
    expect(response.body.data.timestamp).toBeTypeOf("string");
    expect(response.headers["x-correlation-id"]).toBeDefined();
  });

  it("should return 404 for unknown route", async () => {
    const response = await request(app).get("/api/v1/unknown-endpoint");

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("ROUTE_NOT_FOUND");
  });
});
