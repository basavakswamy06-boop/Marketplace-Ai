import { z } from "zod";
import { ConfigurationError } from "../types/errors";

const booleanString = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === "boolean") return val;
    const normalized = val.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "yes";
  });

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    APP_URL: z.string().url().optional(),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(1),

    GEMINI_API_KEY: z.string().trim().optional(),

    FIREBASE_PROJECT_ID: z.string().trim().optional(),
    FIREBASE_DATABASE_ID: z.string().trim().default("(default)"),
    FIREBASE_STORAGE_BUCKET: z.string().trim().optional(),

    FIRESTORE_EMULATOR_HOST: z.string().trim().optional(),
    FIREBASE_AUTH_EMULATOR_HOST: z.string().trim().optional(),
    FIREBASE_STORAGE_EMULATOR_HOST: z.string().trim().optional(),

    CORS_ALLOWED_ORIGINS: z.string().trim().default(""),
    CSP_FRAME_ANCESTORS: z
      .string()
      .trim()
      .default("'self' https://aistudio.google.com https://*.run.app"),

    ALLOW_DEMO_MODE: booleanString.default(false),
  })
  .superRefine((data, ctx) => {
    // Reject wildcard CORS entries in all environments
    const origins = parseOrigins(data.CORS_ALLOWED_ORIGINS);
    if (origins.includes("*")) {
      ctx.addIssue({
        code: "custom",
        path: ["CORS_ALLOWED_ORIGINS"],
        message: "Wildcard '*' is forbidden in CORS_ALLOWED_ORIGINS. Use explicit origins.",
      });
    }

    if (data.NODE_ENV === "production") {
      if (!data.GEMINI_API_KEY) {
        ctx.addIssue({
          code: "custom",
          path: ["GEMINI_API_KEY"],
          message: "GEMINI_API_KEY is required in production.",
        });
      }
      if (!data.FIREBASE_PROJECT_ID) {
        ctx.addIssue({
          code: "custom",
          path: ["FIREBASE_PROJECT_ID"],
          message: "FIREBASE_PROJECT_ID is required in production.",
        });
      }
      if (data.ALLOW_DEMO_MODE) {
        ctx.addIssue({
          code: "custom",
          path: ["ALLOW_DEMO_MODE"],
          message: "ALLOW_DEMO_MODE must be false in production.",
        });
      }
    }
  });

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  isProduction: boolean;
  isTest: boolean;
  port: number;
  appUrl?: string;
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  trustProxy: number;
  geminiApiKey?: string;
  firebaseProjectId?: string;
  firebaseDatabaseId: string;
  firebaseStorageBucket?: string;
  corsAllowedOrigins: string[];
  cspFrameAncestors: string[];
  allowDemoMode: boolean;
}

function parseOrigins(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

let cachedConfig: AppConfig | null = null;

/**
 * Validates environment variables at boot and fails fast with a typed ConfigurationError
 * when required variables are missing or invalid. Never includes secret values in error messages.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".") || "env"}: ${i.message}`)
      .join("; ");
    throw new ConfigurationError(`Invalid environment configuration: ${issues}`);
  }

  const d = parsed.data;
  const defaultOrigins = new Set<string>(parseOrigins(d.CORS_ALLOWED_ORIGINS));
  if (d.APP_URL) {
    try {
      defaultOrigins.add(new URL(d.APP_URL).origin);
    } catch {
      // already validated as URL
    }
  }
  if (d.NODE_ENV !== "production") {
    defaultOrigins.add(`http://localhost:${d.PORT}`);
    defaultOrigins.add(`http://127.0.0.1:${d.PORT}`);
  }

  const config: AppConfig = {
    nodeEnv: d.NODE_ENV,
    isProduction: d.NODE_ENV === "production",
    isTest: d.NODE_ENV === "test",
    port: d.PORT,
    appUrl: d.APP_URL,
    logLevel: d.NODE_ENV === "test" && !source.LOG_LEVEL ? "silent" : d.LOG_LEVEL,
    trustProxy: d.TRUST_PROXY,
    geminiApiKey: d.GEMINI_API_KEY || undefined,
    firebaseProjectId: d.FIREBASE_PROJECT_ID || undefined,
    firebaseDatabaseId: d.FIREBASE_DATABASE_ID || "(default)",
    firebaseStorageBucket: d.FIREBASE_STORAGE_BUCKET || undefined,
    corsAllowedOrigins: Array.from(defaultOrigins),
    cspFrameAncestors: d.CSP_FRAME_ANCESTORS.split(/\s+/).filter(Boolean),
    allowDemoMode: d.NODE_ENV === "production" ? false : d.ALLOW_DEMO_MODE,
  };

  cachedConfig = config;
  return config;
}

export function getEnv(): AppConfig {
  if (!cachedConfig) {
    return loadEnv();
  }
  return cachedConfig;
}

export function resetEnvForTests(): void {
  cachedConfig = null;
}
