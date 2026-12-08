import { Router, type Request, type Response } from "express";
import { GoogleGenAI, Type } from "@google/genai";
import { GEMINI_MODELS } from "../config/models";
import type { AppConfig } from "../config/env";
import { BadRequestError, ExternalServiceError } from "../types/errors";

/**
 * Legacy frontend preview routes kept operational during Phase 1–3 so the existing
 * MarketMate AI frontend continues working while Phase 4–5 builds the full v1 AI layer.
 */
export function createLegacyGeminiRouter(config: AppConfig): Router {
  const router = Router();

  function getClient(): GoogleGenAI {
    if (!config.geminiApiKey) {
      throw new BadRequestError(
        "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets."
      );
    }
    return new GoogleGenAI({
      apiKey: config.geminiApiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }

  router.post("/gemini/analyze-product", async (req: Request, res: Response, next) => {
    try {
      const {
        imageBase64,
        mimeType,
        productNameHint,
        shopName = "Banyan Tree Café",
        businessType = "Café",
        language = "English",
      } = req.body ?? {};

      const ai = getClient();
      const promptText = `You are MarketMate AI, a warm, practical marketing assistant for a local Indian shop owner running "${shopName}" (${businessType}).
Write in ${language}, keeping currency in ₹ (INR).
${productNameHint ? `The owner mentioned or selected: "${productNameHint}".` : "Identify the product shown in the image."}
Return productName, priceInr, posterHeadline, posterTagline, and 3 captions with tones "Friendly & Warm", "Weekend Buzz", and "Quick & Crisp".`;

      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
      if (typeof imageBase64 === "string" && imageBase64.length > 50) {
        const cleaned = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;
        parts.push({
          inlineData: {
            mimeType: typeof mimeType === "string" ? mimeType : "image/jpeg",
            data: cleaned,
          },
        });
      }
      parts.push({ text: promptText });

      const response = await ai.models.generateContent({
        model: GEMINI_MODELS.FAST_TEXT_VISION,
        contents: { parts },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              productName: { type: Type.STRING },
              priceInr: { type: Type.NUMBER },
              posterHeadline: { type: Type.STRING },
              posterTagline: { type: Type.STRING },
              captions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    tone: { type: Type.STRING },
                    text: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      res.json(JSON.parse((response.text ?? "{}").trim()));
    } catch (err) {
      next(
        err instanceof BadRequestError
          ? err
          : new ExternalServiceError("Unable to analyze product right now.", String(err), err)
      );
    }
  });

  router.post("/gemini/magic-command", async (req: Request, res: Response, next) => {
    try {
      const {
        command = "",
        shopName = "Banyan Tree Café",
        businessType = "Café",
        language = "English",
        products = [],
      } = req.body ?? {};

      if (!command || typeof command !== "string") {
        throw new BadRequestError("Please enter or speak a request first.");
      }

      const ai = getClient();
      const productSummary = Array.isArray(products)
        ? products
            .slice(0, 6)
            .map((p: { name?: string; price?: number }) => `${p.name ?? "Item"} (₹${p.price ?? 100})`)
            .join(", ")
        : "";

      const response = await ai.models.generateContent({
        model: GEMINI_MODELS.FAST_TEXT_VISION,
        contents: `You are MarketMate AI helping "${shopName}" (${businessType}). Request: "${command}". Menu: ${productSummary}. Language: ${language}.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              intent: { type: Type.STRING },
              productName: { type: Type.STRING },
              priceInr: { type: Type.NUMBER },
              posterHeadline: { type: Type.STRING },
              posterTagline: { type: Type.STRING },
              suggestedChannel: { type: Type.STRING },
              captions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    tone: { type: Type.STRING },
                    text: { type: Type.STRING },
                  },
                },
              },
              weekPosts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayLabel: { type: Type.STRING },
                    channel: { type: Type.STRING },
                    title: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      res.json(JSON.parse((response.text ?? "{}").trim()));
    } catch (err) {
      next(
        err instanceof BadRequestError
          ? err
          : new ExternalServiceError("Unable to process request right now.", String(err), err)
      );
    }
  });

  router.post("/gemini/parse-onboarding", async (req: Request, res: Response, next) => {
    try {
      const { transcript = "", language = "English", businessType = "Café" } = req.body ?? {};
      if (!transcript || typeof transcript !== "string") {
        throw new BadRequestError("Please speak or type your shop details.");
      }

      const ai = getClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODELS.FAST_TEXT_VISION,
        contents: `Extract shop profile details in ${language} for category ${businessType} from: "${transcript}".`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ownerName: { type: Type.STRING },
              shopName: { type: Type.STRING },
              location: { type: Type.STRING },
              whatYouSell: { type: Type.STRING },
              timings: { type: Type.STRING },
            },
          },
        },
      });

      res.json(JSON.parse((response.text ?? "{}").trim()));
    } catch (err) {
      next(
        err instanceof BadRequestError
          ? err
          : new ExternalServiceError("Unable to parse onboarding right now.", String(err), err)
      );
    }
  });

  router.post("/gemini/fix-offer", async (req: Request, res: Response, next) => {
    try {
      const {
        offerTitle = "50% Off Pastry Box",
        originalPrice = 440,
        currentOfferPrice = 220,
        costPrice = 255,
        shopName = "Banyan Tree Café",
        language = "English",
      } = req.body ?? {};

      const ai = getClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODELS.FAST_TEXT_VISION,
        contents: `Shop "${shopName}" proposed "${offerTitle}" at ₹${currentOfferPrice} (normal ₹${originalPrice}, cost ₹${costPrice}). Suggest a safe profitable alternative in ${language}.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              safeOfferTitle: { type: Type.STRING },
              safeOfferPrice: { type: Type.NUMBER },
              profitPerUnit: { type: Type.NUMBER },
              explanation: { type: Type.STRING },
              shareCaption: { type: Type.STRING },
            },
          },
        },
      });

      res.json(JSON.parse((response.text ?? "{}").trim()));
    } catch (err) {
      next(
        err instanceof BadRequestError
          ? err
          : new ExternalServiceError("Unable to fix offer price right now.", String(err), err)
      );
    }
  });

  router.post("/gemini/customer-message", async (req: Request, res: Response, next) => {
    try {
      const {
        shopName = "Banyan Tree Café",
        segment = "Regulars",
        highlightProduct = "Iced Caramel Latte",
        language = "English",
      } = req.body ?? {};

      const ai = getClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODELS.FAST_TEXT_VISION,
        contents: `Write a warm 2-sentence WhatsApp message from "${shopName}" to "${segment}" highlighting "${highlightProduct}" in ${language}.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              message: { type: Type.STRING },
            },
          },
        },
      });

      res.json(JSON.parse((response.text ?? "{}").trim()));
    } catch (err) {
      next(
        err instanceof BadRequestError
          ? err
          : new ExternalServiceError("Unable to draft message right now.", String(err), err)
      );
    }
  });

  router.post("/gemini/generate-product-image", async (req: Request, res: Response, next) => {
    try {
      const {
        productName = "Shop Special",
        businessType = "Local Shop",
        shopName = "MarketMate Shop",
        styleHint = "warm studio product photography, vibrant appetizing lighting, no text",
      } = req.body ?? {};

      if (!productName || typeof productName !== "string") {
        throw new BadRequestError("Product name is required to generate an image.");
      }

      const ai = getClient();
      const prompt = `Create a clean, vibrant, appetizing studio product image for "${productName}" sold at ${businessType} "${shopName}". Style: ${styleHint}. No text, watermarks, or borders.`;

      const response = await ai.models.generateContent({
        model: GEMINI_MODELS.POSTER_IMAGE,
        contents: prompt,
      });

      const candidates = response.candidates ?? [];
      let imageDataUrl: string | null = null;
      for (const candidate of candidates) {
        for (const part of candidate.content?.parts ?? []) {
          if (part.inlineData?.data) {
            const mime = part.inlineData.mimeType ?? "image/png";
            imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
            break;
          }
        }
        if (imageDataUrl) break;
      }

      if (!imageDataUrl) {
        throw new ExternalServiceError("AI image model did not return an image.", "EMPTY_IMAGE");
      }

      res.json({ imageDataUrl });
    } catch (err) {
      next(
        err instanceof BadRequestError
          ? err
          : new ExternalServiceError("Unable to generate product image right now.", String(err), err)
      );
    }
  });

  return router;
}
