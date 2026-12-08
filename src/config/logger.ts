import pino from "pino";
import { getEnv } from "./env";

/**
 * Redaction paths to guarantee PII, secrets, authorization headers, and raw prompts
 * never appear in structured server logs.
 */
export const LOG_REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "req.headers['x-api-key']",
  "*.authorization",
  "*.password",
  "*.token",
  "*.idToken",
  "*.apiKey",
  "*.geminiApiKey",
  "*.phone",
  "*.phoneNumber",
  "*.whatsapp",
  "*.whatsappNumber",
  "*.email",
  "*.prompt",
  "*.fullPrompt",
  "*.transcript",
  "*.customerMessage",
];

let rootLogger: pino.Logger | null = null;

export function getLogger(): pino.Logger {
  if (!rootLogger) {
    const env = getEnv();
    rootLogger = pino({
      level: env.logLevel,
      redact: {
        paths: LOG_REDACT_PATHS,
        censor: "[REDACTED]",
      },
      base: {
        service: "marketmate-api",
        env: env.nodeEnv,
      },
      timestamp: pino.stdTimeFunctions.isoTime,
    });
  }
  return rootLogger;
}

export function resetLoggerForTests(): void {
  rootLogger = null;
}
