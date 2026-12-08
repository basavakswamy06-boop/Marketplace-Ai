import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  DoorOpen,
  Download,
  ExternalLink,
  IndianRupee,
  Palette,
  Printer,
  QrCode,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { useApp } from "../context/AppContext";
import {
  buildPublicShopUrl,
  buildUpiPaymentUri,
  generateQrCodeDataUrl,
  isSafeCustomQrDataUrl,
  isValidUpiId,
  processAndVerifyUpiQrUpload,
} from "../utils/qrAndUpi";

export const MyShopQr: React.FC = () => {
  const { shop, updateShop, quickStatus, setQuickStatus, navigate, openPublicShop, showToast } =
    useApp();

  const qrFileInputRef = useRef<HTMLInputElement | null>(null);
  const [showQrPoster, setShowQrPoster] = useState(false);
  const [posterMode, setPosterMode] = useState<"storefront" | "upi">("storefront");
  const [shopQrDataUrl, setShopQrDataUrl] = useState<string>("");
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string>("");
  const [upiInput, setUpiInput] = useState<string>(shop.upiId || "");
  const [qrUploadError, setQrUploadError] = useState<string | null>(null);
  const [verifyingQr, setVerifyingQr] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isOpen = quickStatus !== "sold-out";
  const shopShareUrl = buildPublicShopUrl(shop.slug);
  const activeUpiId = (shop.upiId || "").trim();
  const hasValidUpi = Boolean(activeUpiId && isValidUpiId(activeUpiId));
  const customUpiQr =
    shop.customUpiQrUrl && isSafeCustomQrDataUrl(shop.customUpiQrUrl) ? shop.customUpiQrUrl : "";
  const effectiveUpiQr = customUpiQr || upiQrDataUrl;
  const hasAnyUpiPayment = Boolean(hasValidUpi || customUpiQr);

  useEffect(() => {
    setUpiInput(shop.upiId || "");
  }, [shop.upiId]);

  useEffect(() => {
    let active = true;
    generateQrCodeDataUrl(shopShareUrl, { width: 320 })
      .then((url) => {
        if (active) setShopQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [shopShareUrl]);

  useEffect(() => {
    if (!hasValidUpi) {
      setUpiQrDataUrl("");
      return;
    }
    let active = true;
    const uri = buildUpiPaymentUri({
      upiId: activeUpiId,
      shopName: shop.shopName,
    });
    generateQrCodeDataUrl(uri, { width: 320, darkColor: "#14532D" })
      .then((url) => {
        if (active) setUpiQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeUpiId, hasValidUpi, shop.shopName]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shopShareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
    showToast("Live customer shop link copied!");
  };

  const handleSaveUpi = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = upiInput.trim();
    if (trimmed && !isValidUpiId(trimmed)) {
      showToast("Enter a valid UPI ID (e.g. yourshop@ybl or 9876543210@okicici)");
      return;
    }
    updateShop({ upiId: trimmed });
    showToast(trimmed ? "Merchant UPI ID saved & dynamic QR enabled!" : "UPI ID removed.");
  };

  const handleDownloadQr = (kind: "storefront" | "upi") => {
    const dataUrl = kind === "upi" ? effectiveUpiQr : shopQrDataUrl;
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${shop.slug || "shop"}-${kind}-qr.png`;
    a.click();
    showToast(`Downloaded ${kind === "upi" ? "UPI payment" : "storefront"} QR PNG!`);
  };

  const handleManualQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setQrUploadError(null);
    setVerifyingQr(true);
    try {
      const verified = await processAndVerifyUpiQrUpload(file);
      const nextUpi = activeUpiId || verified.extractedUpiId;
      updateShop({
        customUpiQrUrl: verified.dataUrl,
        ...(activeUpiId ? {} : { upiId: verified.extractedUpiId }),
      });
      if (!activeUpiId) setUpiInput(nextUpi);
      showToast(`Verified manual UPI QR (${verified.extractedUpiId})!`);
    } catch (err) {
      setQrUploadError(
        err instanceof Error ? err.message : "Could not verify uploaded UPI QR image."
      );
    } finally {
      setVerifyingQr(false);
    }
  };

  const renderQrImage = (src: string, alt: string) =>
    src ? (
      <img src={src} alt={alt} className="w-full h-full object-contain rounded-xl" />
    ) : (
      <QrCode className="w-16 h-16 text-light-on-surface-secondary animate-pulse" />
    );

  return (
    <AppShell activeNav="my-shop" maxWidthClass="max-w-xl lg:max-w-6xl">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate("home")}
          className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-2 font-semibold text-sm cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" strokeWidth={2} />
          <span>Home</span>
        </button>
        <span className="text-sm font-semibold text-leaf">Live storefront &amp; UPI QR</span>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold text-leaf block">@{shop.slug}</span>
          <h1 className="font-display text-[32px] leading-[38px] font-bold">
            My Shop &amp; QR Code
          </h1>
        </div>
        <button
          type="button"
          onClick={() => navigate("brand-studio")}
          className="min-h-11 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_3px_0_#1B1F4B] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Palette className="w-4 h-4" />
          <span>Design Logo</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          {/* Open/Closed Status Card */}
          <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold">Shop status</h2>
              <p className="text-sm text-light-on-surface-secondary">
                Synced live to customers scanning your QR.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = isOpen ? "sold-out" : "open";
                setQuickStatus(next);
                showToast(next === "open" ? "Shop marked Open" : "Shop marked Closed");
              }}
              className={`min-h-12 px-4 rounded-full border-2 border-light-outline font-semibold text-base inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                isOpen ? "bg-leaf text-on-leaf" : "bg-chilli-soft text-on-chilli-soft"
              }`}
            >
              <DoorOpen className="w-5 h-5" strokeWidth={2} />
              <span>{isOpen ? "Open" : "Closed"}</span>
            </button>
          </section>

          {/* Dynamic UPI Payment Setup Card */}
          <form
            onSubmit={handleSaveUpi}
            className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-leaf-soft text-on-leaf-soft border-2 border-light-outline flex items-center justify-center">
                  <IndianRupee className="w-4 h-4" />
                </span>
                <h2 className="font-display text-lg font-bold">Dynamic UPI Payments</h2>
              </div>
              {hasAnyUpiPayment && (
                <span className="px-2.5 py-0.5 rounded-full bg-leaf-soft text-on-leaf-soft border border-light-outline text-[11px] font-bold">
                  Active
                </span>
              )}
            </div>
            <p className="text-xs text-light-on-surface-secondary font-medium">
              Add your UPI ID or upload your official GPay/PhonePe/Paytm QR standee image. Uploaded QRs are security-scanned to block phishing links.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={upiInput}
                onChange={(e) => setUpiInput(e.target.value)}
                placeholder="e.g. myshop@ybl"
                aria-label="Shop UPI ID"
                className="flex-1 min-h-11 px-3.5 rounded-full bg-light-background border-2 border-light-outline text-sm font-medium"
              />
              <button
                type="submit"
                className="min-h-11 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-semibold text-sm cursor-pointer shrink-0"
              >
                Save UPI
              </button>
            </div>

            <div className="pt-1 space-y-2 border-t border-light-outline/20">
              <input
                ref={qrFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleManualQrUpload}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={verifyingQr}
                  onClick={() => qrFileInputRef.current?.click()}
                  className="min-h-10 px-3.5 rounded-full bg-light-background border-2 border-light-outline text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-peach/50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {verifyingQr
                      ? "Scanning QR safety..."
                      : customUpiQr
                        ? "Replace Manual UPI QR"
                        : "Upload Manual UPI QR"}
                  </span>
                </button>
                {customUpiQr && (
                  <button
                    type="button"
                    onClick={() => {
                      updateShop({ customUpiQrUrl: "" });
                      showToast("Removed custom uploaded UPI QR.");
                    }}
                    className="min-h-10 px-3 rounded-full bg-chilli-soft text-on-chilli-soft border-2 border-light-outline text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              {qrUploadError && (
                <p className="text-xs font-semibold text-on-chilli-soft bg-chilli-soft rounded-xl border border-light-outline p-2.5">
                  {qrUploadError}
                </p>
              )}

              {customUpiQr && (
                <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-leaf-soft/35 border border-light-outline">
                  <img
                    src={customUpiQr}
                    alt="Uploaded manual UPI QR"
                    className="w-12 h-12 rounded-lg border border-light-outline bg-white object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-on-leaf-soft inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Verified Manual UPI QR
                    </p>
                    <p className="text-[11px] text-light-on-surface-secondary truncate">
                      {activeUpiId ? `Linked handle: ${activeUpiId}` : "Shown on customer UPI checkout"}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {hasAnyUpiPayment && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPosterMode("upi");
                    setShowQrPoster(true);
                  }}
                  className="text-xs font-bold text-leaf underline cursor-pointer"
                >
                  View Merchant UPI Standee QR
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadQr("upi")}
                  className="text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> UPI QR PNG
                </button>
              </div>
            )}
          </form>

          {/* Open Live Public Storefront CTA */}
          <button
            type="button"
            onClick={() => openPublicShop(shop.slug)}
            className="w-full min-h-14 py-3.5 px-6 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_5px_0_#1B1F4B] font-semibold text-base flex items-center justify-center gap-2 hover:brightness-95 active:translate-y-0.5 transition-all cursor-pointer"
          >
            <ExternalLink className="w-5 h-5" strokeWidth={2} />
            <span>Open live customer storefront</span>
          </button>
        </div>

        {/* Real Scannable Storefront QR Card */}
        <section className="lg:col-span-7 bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-6 text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface border-2 border-light-outline text-xs font-bold">
            <QrCode className="w-3.5 h-3.5" />
            <span>Scannable Storefront QR</span>
          </div>

          <div className="w-48 h-48 mx-auto bg-light-surface rounded-[22px] border-2 border-light-outline p-3 flex items-center justify-center shadow-[0_4px_0_rgba(27,31,75,0.12)]">
            {renderQrImage(shopQrDataUrl, `Scannable QR code for ${shop.shopName}`)}
          </div>

          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold">{shop.shopName}</h2>
            <p className="text-xs sm:text-sm font-semibold break-all text-light-on-surface-secondary">
              {shopShareUrl}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPosterMode("storefront");
                setShowQrPoster(true);
              }}
              className="flex-1 min-w-[130px] min-h-12 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" strokeWidth={2} />
              <span>Print poster</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadQr("storefront")}
              className="flex-1 min-w-[130px] min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" strokeWidth={2} />
              <span>Download QR</span>
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex-1 min-w-[130px] min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4 text-leaf" /> : <Share2 className="w-4 h-4" />}
              <span>{copiedLink ? "Copied link" : "Share link"}</span>
            </button>
          </div>
        </section>
      </div>

      {/* Printable Counter QR Poster Modal (Storefront or Merchant UPI) */}
      {showQrPoster && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/50 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Printable Shop QR Poster"
        >
          <div className="max-w-sm w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 text-center space-y-4">
            <div className="no-print flex items-center justify-between gap-2">
              <span className="font-display text-lg font-bold">
                {posterMode === "upi" ? "Counter UPI Pay Standee" : "Counter Storefront Poster"}
              </span>
              <button
                type="button"
                onClick={() => setShowQrPoster(false)}
                className="min-h-10 min-w-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {hasAnyUpiPayment && (
              <div className="no-print grid grid-cols-2 gap-1 p-1 rounded-full bg-light-background border-2 border-light-outline">
                <button
                  type="button"
                  onClick={() => setPosterMode("storefront")}
                  className={`min-h-9 rounded-full text-xs font-bold cursor-pointer ${
                    posterMode === "storefront"
                      ? "bg-marigold text-on-marigold border border-light-outline"
                      : "text-light-on-surface-secondary"
                  }`}
                >
                  Menu + Order QR
                </button>
                <button
                  type="button"
                  onClick={() => setPosterMode("upi")}
                  className={`min-h-9 rounded-full text-xs font-bold cursor-pointer ${
                    posterMode === "upi"
                      ? "bg-leaf text-on-leaf border border-light-outline"
                      : "text-light-on-surface-secondary"
                  }`}
                >
                  UPI Pay QR
                </button>
              </div>
            )}

            <div className="bg-peach rounded-[24px] border-2 border-light-outline p-6 space-y-4">
              <p className="font-display text-2xl font-bold">{shop.shopName}</p>
              <p className="text-sm font-semibold text-light-on-surface-secondary">
                {posterMode === "upi"
                  ? "Scan with GPay, PhonePe, Paytm or any UPI app to pay"
                  : "Scan to browse today's menu, pay via UPI & order"}
              </p>
              <div className="w-48 h-48 mx-auto bg-light-surface rounded-[18px] border-2 border-light-outline p-3 flex items-center justify-center">
                {renderQrImage(
                  posterMode === "upi" ? effectiveUpiQr : shopQrDataUrl,
                  posterMode === "upi" ? `UPI QR for ${shop.shopName}` : `Storefront QR for ${shop.shopName}`
                )}
              </div>
              <p className="text-xs font-bold break-all flex items-center justify-center gap-1">
                {posterMode === "upi" ? (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    <span>{activeUpiId || "Verified Merchant UPI QR"}</span>
                  </>
                ) : (
                  shopShareUrl
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="no-print w-full min-h-12 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-5 h-5" />
              <span>Print now</span>
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
};
