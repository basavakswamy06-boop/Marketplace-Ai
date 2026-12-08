import jsQR from "jsqr";
import QRCode from "qrcode";

const UPI_VPA_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/;
const SAFE_RASTER_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]{32,94000}$/;

export interface VerifiedUpiQrUpload {
  dataUrl: string;
  extractedUpiId: string;
  payeeName?: string;
  verifiedPayload: string;
}

/**
 * Validates whether a UPI Virtual Payment Address (VPA) matches standard `handle@bank` syntax.
 */
export function isValidUpiId(upiId: string): boolean {
  return UPI_VPA_REGEX.test(upiId.trim());
}

/**
 * Strictly validates an uploaded custom UPI QR image URL (blocks SVG XSS and oversized blobs).
 */
export function isSafeCustomQrDataUrl(url: string): boolean {
  return SAFE_RASTER_DATA_URL_REGEX.test(url.trim());
}

/**
 * Inspects a decoded QR payload string to reject phishing links, web redirects, and non-UPI codes.
 */
export function inspectDecodedQrPayload(rawPayload: string): {
  extractedUpiId: string;
  payeeName?: string;
  verifiedPayload: string;
} {
  const trimmed = (rawPayload || "").trim();
  if (!trimmed) {
    throw new Error("QR image is empty or unreadable.");
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("http://") ||
    lower.startsWith("https://") ||
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    !lower.startsWith("upi://pay")
  ) {
    throw new Error(
      "Security Blocked: This QR code points to an external link or non-payment payload rather than a verified upi://pay merchant code."
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Security Blocked: Malformed UPI QR payload.");
  }

  const pa = (parsed.searchParams.get("pa") || "").trim();
  if (!isValidUpiId(pa)) {
    throw new Error(
      "Security Blocked: UPI QR code does not contain a valid merchant UPI ID (pa parameter)."
    );
  }

  const pn = (parsed.searchParams.get("pn") || "").trim() || undefined;
  return {
    extractedUpiId: pa,
    payeeName: pn,
    verifiedPayload: trimmed,
  };
}

function decodeQrFromCanvas(canvas: HTMLCanvasElement, size: number): string | null {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const imgData = ctx.getImageData(0, 0, size, size);
  const direct = jsQR(imgData.data, size, size, { inversionAttempts: "attemptBoth" });
  if (direct?.data) return direct.data;

  // High-contrast threshold fallback for stylized GPay / PhonePe / Paytm merchant standees
  const contrasted = new Uint8ClampedArray(imgData.data.length);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const lum = 0.299 * imgData.data[i] + 0.587 * imgData.data[i + 1] + 0.114 * imgData.data[i + 2];
    const bw = lum < 145 ? 0 : 255;
    contrasted[i] = bw;
    contrasted[i + 1] = bw;
    contrasted[i + 2] = bw;
    contrasted[i + 3] = 255;
  }
  const second = jsQR(contrasted, size, size, { inversionAttempts: "attemptBoth" });
  return second?.data ?? null;
}

/**
 * Strips metadata via canvas re-encoding, decodes QR pixels with jsQR to reject phishing QRs,
 * and returns a safe raster data URL + verified UPI VPA handle.
 */
export async function processAndVerifyUpiQrUpload(file: File): Promise<VerifiedUpiQrUpload> {
  const allowedMimes = new Set(["image/png", "image/jpeg", "image/webp"]);
  if (!allowedMimes.has(file.type)) {
    throw new Error(
      "Unsupported file type. Please upload a PNG, JPG, or WebP image of your UPI QR code (SVG is blocked for security)."
    );
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("QR image must be under 5 MB.");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Could not read image."));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Corrupt or invalid image file."));
    el.src = rawDataUrl;
  });

  // Pass 1: Decode QR pixels at up to 640px for accurate recognition
  const decodeSize = Math.min(640, Math.max(240, Math.max(img.width || 320, img.height || 320)));
  const decodeCanvas = document.createElement("canvas");
  decodeCanvas.width = decodeSize;
  decodeCanvas.height = decodeSize;
  const decodeCtx = decodeCanvas.getContext("2d");
  if (!decodeCtx) throw new Error("Canvas unavailable in this browser.");
  decodeCtx.fillStyle = "#FFFFFF";
  decodeCtx.fillRect(0, 0, decodeSize, decodeSize);
  const scale = Math.min(decodeSize / (img.width || decodeSize), decodeSize / (img.height || decodeSize));
  const dw = Math.round((img.width || decodeSize) * scale);
  const dh = Math.round((img.height || decodeSize) * scale);
  decodeCtx.drawImage(
    img,
    Math.round((decodeSize - dw) / 2),
    Math.round((decodeSize - dh) / 2),
    dw,
    dh
  );

  const decodedPayload = decodeQrFromCanvas(decodeCanvas, decodeSize);
  if (!decodedPayload) {
    throw new Error(
      "Could not read a valid QR code in this image. Please crop closely around your UPI QR square and upload again."
    );
  }

  const inspection = inspectDecodedQrPayload(decodedPayload);

  // Pass 2: Output metadata-stripped compact raster QR (max 280x280) well under Firestore limits
  const outSize = 280;
  const outCanvas = document.createElement("canvas");
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) throw new Error("Canvas unavailable.");
  outCtx.fillStyle = "#FFFFFF";
  outCtx.fillRect(0, 0, outSize, outSize);
  const outScale = Math.min(outSize / (img.width || outSize), outSize / (img.height || outSize));
  const ow = Math.round((img.width || outSize) * outScale);
  const oh = Math.round((img.height || outSize) * outScale);
  outCtx.drawImage(
    img,
    Math.round((outSize - ow) / 2),
    Math.round((outSize - oh) / 2),
    ow,
    oh
  );

  let finalDataUrl = outCanvas.toDataURL("image/png");
  if (finalDataUrl.length > 90000) {
    finalDataUrl = outCanvas.toDataURL("image/webp", 0.85);
  }
  if (finalDataUrl.length > 90000) {
    finalDataUrl = outCanvas.toDataURL("image/jpeg", 0.82);
  }

  if (!isSafeCustomQrDataUrl(finalDataUrl)) {
    throw new Error("Uploaded QR image exceeded the safe storage size limit.");
  }

  return {
    dataUrl: finalDataUrl,
    extractedUpiId: inspection.extractedUpiId,
    payeeName: inspection.payeeName,
    verifiedPayload: inspection.verifiedPayload,
  };
}

/**
 * Builds an NPCI-compliant `upi://pay` URI for dynamic merchant QR codes and app deep-links.
 */
export function buildUpiPaymentUri(input: {
  upiId: string;
  shopName: string;
  amountInr?: number;
  note?: string;
}): string {
  const pa = input.upiId.trim();
  const pn = input.shopName.trim() || "MarketMate Shop";
  const params = new URLSearchParams({
    pa,
    pn,
    cu: "INR",
  });

  if (typeof input.amountInr === "number" && Number.isFinite(input.amountInr) && input.amountInr > 0) {
    params.set("am", input.amountInr.toFixed(2));
  }
  if (input.note?.trim()) {
    params.set("tn", input.note.trim().slice(0, 60));
  }

  return `upi://pay?${params.toString()}`;
}

/**
 * Builds the live scannable storefront URL using hash routing (`/#/shop/<slug>`).
 */
export function buildPublicShopUrl(slug: string, origin?: string): string {
  const cleanSlug = (slug || "my-shop").trim().toLowerCase();
  const baseOrigin =
    origin ?? (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
  return `${baseOrigin.replace(/\/$/, "")}/#/shop/${cleanSlug}`;
}

/**
 * Generates a high-contrast PNG data URL QR code for any URL or UPI payment URI.
 */
export async function generateQrCodeDataUrl(
  payload: string,
  options?: { width?: number; darkColor?: string }
): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: options?.width ?? 320,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: options?.darkColor ?? "#1B1F4B",
      light: "#FFFFFF",
    },
  });
}
