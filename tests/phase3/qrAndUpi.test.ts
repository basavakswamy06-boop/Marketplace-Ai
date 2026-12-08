import { describe, expect, it } from "vitest";
import {
  buildPublicShopUrl,
  buildUpiPaymentUri,
  generateQrCodeDataUrl,
  inspectDecodedQrPayload,
  isSafeCustomQrDataUrl,
  isValidUpiId,
} from "../../src/utils/qrAndUpi";

describe("QR & UPI Storefront Utilities", () => {
  it("validates UPI VPAs accurately", () => {
    expect(isValidUpiId("banyantree@ybl")).toBe(true);
    expect(isValidUpiId("9876543210.shop@okicici")).toBe(true);
    expect(isValidUpiId("not-a-upi-id")).toBe(false);
    expect(isValidUpiId("bad@")).toBe(false);
  });

  it("blocks phishing URLs and non-UPI payloads inside decoded QRs while accepting genuine UPI QRs", () => {
    const valid = inspectDecodedQrPayload("upi://pay?pa=swamy@ybl&pn=Swamy%20Shop&cu=INR");
    expect(valid.extractedUpiId).toBe("swamy@ybl");
    expect(valid.payeeName).toBe("Swamy Shop");

    expect(() => inspectDecodedQrPayload("https://evil-phishing.example/pay")).toThrow(
      /Security Blocked/i
    );
    expect(() => inspectDecodedQrPayload("javascript:alert(1)")).toThrow(/Security Blocked/i);
    expect(() => inspectDecodedQrPayload("upi://pay?pa=bad-vpa")).toThrow(/valid merchant UPI ID/i);

    expect(isSafeCustomQrDataUrl("data:image/png;base64," + "A".repeat(48))).toBe(true);
    expect(isSafeCustomQrDataUrl("data:image/svg+xml;base64," + "A".repeat(48))).toBe(false);
  });

  it("builds NPCI UPI payment URIs and public storefront URLs", () => {
    const uri = buildUpiPaymentUri({
      upiId: "swamy@ybl",
      shopName: "Swamy Business",
      amountInr: 245,
      note: "Order 123",
    });
    expect(uri.startsWith("upi://pay?")).toBe(true);
    const params = new URLSearchParams(uri.split("?")[1]);
    expect(params.get("pa")).toBe("swamy@ybl");
    expect(params.get("pn")).toBe("Swamy Business");
    expect(params.get("am")).toBe("245.00");
    expect(params.get("cu")).toBe("INR");
    expect(params.get("tn")).toBe("Order 123");

    expect(buildPublicShopUrl("Swamy-Shop", "https://marketmate.app")).toBe(
      "https://marketmate.app/#/shop/swamy-shop"
    );
  });

  it("generates real PNG QR data URLs", async () => {
    const dataUrl = await generateQrCodeDataUrl("https://marketmate.app/#/shop/swamy-shop");
    expect(dataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(dataUrl.length).toBeGreaterThan(200);
  });
});
