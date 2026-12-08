/**
 * Centralized Gemini model identifiers selected from the active @google/genai model catalog.
 * All AI modules must reference these constants rather than hardcoding model strings.
 */
export const GEMINI_MODELS = {
  /** Fast multimodal Flash model for text generation, vision extraction, structured JSON, and search grounding. */
  FAST_TEXT_VISION: "gemini-4-hydrogen",
  /** High-capability reasoning model for complex campaign synthesis when needed. */
  REASONING: "gemini-4-neon",
  /** Fast image generation model for shop promotional posters. */
  POSTER_IMAGE: "gemini-3.1-flash-lite-image",
  /** Higher-resolution image generation model for premium poster rendering. */
  POSTER_IMAGE_HQ: "gemini-nano-banana-2.1",
} as const;

export type GeminiModelName = (typeof GEMINI_MODELS)[keyof typeof GEMINI_MODELS];
