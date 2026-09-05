import { describe, it, expect } from "vitest";
import { SYSTEM_INFO } from "@occd/config";

describe("Web Application Shell", () => {
  it("should have correct client configuration loaded", () => {
    expect(SYSTEM_INFO.CLIENT_NAME).toBe("Mustefa Usman OCCD");
    expect(SYSTEM_INFO.DEFAULT_CURRENCY).toBe("ETB");
  });
});
