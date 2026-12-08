import { afterEach, describe, expect, it } from "vitest";
import { loadEnv, resetEnvForTests } from "../../src/config/env";
import { ConfigurationError } from "../../src/types/errors";

describe("Phase 1: Environment config validation", () => {
  afterEach(() => {
    resetEnvForTests();
  });

  it("loads valid test defaults without requiring live cloud secrets", () => {
    const config = loadEnv({
      NODE_ENV: "test",
      PORT: "3000",
    });

    expect(config.nodeEnv).toBe("test");
    expect(config.isTest).toBe(true);
    expect(config.isProduction).toBe(false);
    expect(config.port).toBe(3000);
    expect(config.logLevel).toBe("silent");
    expect(config.allowDemoMode).toBe(false);
    expect(config.corsAllowedOrigins).toContain("http://localhost:3000");
  });

  it("fails fast in production when GEMINI_API_KEY is missing", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "production",
        FIREBASE_PROJECT_ID: "marketmate-prod",
      })
    ).toThrow(ConfigurationError);
  });

  it("fails fast in production when FIREBASE_PROJECT_ID is missing", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "production",
        GEMINI_API_KEY: "test-placeholder-key",
      })
    ).toThrow(ConfigurationError);
  });

  it("fails fast in production when ALLOW_DEMO_MODE is enabled", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "production",
        GEMINI_API_KEY: "test-placeholder-key",
        FIREBASE_PROJECT_ID: "marketmate-prod",
        ALLOW_DEMO_MODE: "true",
      })
    ).toThrow(ConfigurationError);
  });

  it("accepts complete production config and does not auto-allow localhost origins", () => {
    const config = loadEnv({
      NODE_ENV: "production",
      PORT: "3000",
      APP_URL: "https://app.marketmate.example",
      GEMINI_API_KEY: "test-placeholder-key",
      FIREBASE_PROJECT_ID: "marketmate-prod",
      CORS_ALLOWED_ORIGINS: "https://shop.marketmate.example",
    });

    expect(config.isProduction).toBe(true);
    expect(config.allowDemoMode).toBe(false);
    expect(config.corsAllowedOrigins).toContain("https://app.marketmate.example");
    expect(config.corsAllowedOrigins).toContain("https://shop.marketmate.example");
    expect(config.corsAllowedOrigins).not.toContain("http://localhost:3000");
  });

  it("rejects wildcard '*' in CORS_ALLOWED_ORIGINS in every environment", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "development",
        CORS_ALLOWED_ORIGINS: "https://ok.example, *",
      })
    ).toThrow(ConfigurationError);
  });

  it("rejects invalid PORT and invalid APP_URL values", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "test",
        PORT: "99999",
      })
    ).toThrow(ConfigurationError);

    expect(() =>
      loadEnv({
        NODE_ENV: "test",
        APP_URL: "not-a-url",
      })
    ).toThrow(ConfigurationError);
  });
});
