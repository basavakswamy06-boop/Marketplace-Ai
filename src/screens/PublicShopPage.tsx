import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Copy,
  IndianRupee,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  QrCode,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { SafeImage } from "../components/SafeImage";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import {
  fetchPublicShopStorefront,
  submitPublicShopOrder,
  type PublicStorefrontSnapshot,
} from "../services/firestoreSync";
import {
  buildUpiPaymentUri,
  generateQrCodeDataUrl,
  isSafeCustomQrDataUrl,
  isValidUpiId,
} from "../utils/qrAndUpi";

interface PublicShopViewModel {
  slug: string;
  name: string;
  location: string;
  timings: string;
  phone: string;
  avatarUrl: string;
  loyaltyRule: string;
  specialToday: string;
  upiId: string;
  customUpiQrUrl: string;
  isOpen: boolean;
  products: Array<{
    id: string;
    name: string;
    description: string;
    price: number;
    imageUrl?: string;
    emoji: string;
    inStock: boolean;
  }>;
}

export const PublicShopPage: React.FC = () => {
  const {
    shop,
    quickStatus,
    products,
    planInfo,
    publicShopSlug,
    navigate,
    addOrder,
    openWhatsAppSheet,
    showToast,
  } = useApp();
  const { user, demoBypass } = useAuth();

  const targetSlug = (publicShopSlug || shop.slug || "").trim().toLowerCase();
  const isOwnerSession = Boolean(user || demoBypass);
  const matchesOwnerSlug = !publicShopSlug || publicShopSlug === shop.slug;

  const tableParam = useMemo(() => {
    const hashQuery = window.location.hash.includes("?")
      ? window.location.hash.split("?")[1]
      : "";
    const params = new URLSearchParams(hashQuery || window.location.search);
    return (params.get("table") || "").trim().slice(0, 32);
  }, []);

  const [remoteShop, setRemoteShop] = useState<PublicStorefrontSnapshot | null>(null);
  const [loadingRemote, setLoadingRemote] = useState<boolean>(
    Boolean(publicShopSlug && !matchesOwnerSlug)
  );
  const [notFound, setNotFound] = useState(false);

  const [cart, setCart] = useState<Record<string, number>>({});
  const [showDirections, setShowDirections] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutOpenedAt, setCheckoutOpenedAt] = useState<number>(Date.now());
  const [honeypot, setHoneypot] = useState("");
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "Pay at Shop" | "WhatsApp">("UPI");
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    id: string;
    totalInr: number;
    summary: string;
    paymentMethod: "UPI" | "Pay at Shop" | "WhatsApp";
    upiUri?: string;
    upiQrUrl?: string;
  } | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  useEffect(() => {
    if (!targetSlug) return;
    if (isOwnerSession && matchesOwnerSlug) {
      setRemoteShop(null);
      setNotFound(false);
      setLoadingRemote(false);
      return;
    }

    let cancelled = false;
    setLoadingRemote(true);
    setNotFound(false);
    fetchPublicShopStorefront(targetSlug)
      .then((snap) => {
        if (cancelled) return;
        if (!snap) {
          setNotFound(true);
          setRemoteShop(null);
        } else {
          setRemoteShop(snap);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRemote(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOwnerSession, matchesOwnerSlug, targetSlug]);

  const storefront: PublicShopViewModel = useMemo(() => {
    if (remoteShop) {
      return {
        slug: remoteShop.slug,
        name: remoteShop.name,
        location: remoteShop.area || "Local Storefront",
        timings: remoteShop.timings || "9:00 AM – 9:00 PM",
        phone: remoteShop.whatsappNumber || "",
        avatarUrl: remoteShop.avatarUrl || "",
        loyaltyRule: remoteShop.loyaltyRule || "",
        specialToday: remoteShop.specialToday || "",
        upiId: remoteShop.upiId || "",
        customUpiQrUrl:
          remoteShop.customUpiQrUrl && isSafeCustomQrDataUrl(remoteShop.customUpiQrUrl)
            ? remoteShop.customUpiQrUrl
            : "",
        isOpen: remoteShop.isOpen,
        products: remoteShop.products || [],
      };
    }

    return {
      slug: shop.slug,
      name: shop.shopName,
      location: shop.location,
      timings: shop.timings,
      phone: shop.phone,
      avatarUrl: shop.avatarUrl,
      loyaltyRule: shop.loyaltyRule,
      specialToday: shop.specialText,
      upiId: shop.upiId || "",
      customUpiQrUrl:
        shop.customUpiQrUrl && isSafeCustomQrDataUrl(shop.customUpiQrUrl)
          ? shop.customUpiQrUrl
          : "",
      isOpen: quickStatus !== "sold-out",
      products,
    };
  }, [products, quickStatus, remoteShop, shop]);

  const hasValidUpi = Boolean(storefront.upiId && isValidUpiId(storefront.upiId));
  const hasAnyUpi = Boolean(hasValidUpi || storefront.customUpiQrUrl);

  useEffect(() => {
    if (!hasAnyUpi && paymentMethod === "UPI") {
      setPaymentMethod("Pay at Shop");
    } else if (hasAnyUpi && paymentMethod !== "UPI") {
      setPaymentMethod("UPI");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAnyUpi]);

  const visibleProducts = storefront.products.filter((p) => p.inStock);

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  const cartEntries = visibleProducts
    .filter((p) => (cart[p.id] ?? 0) > 0)
    .map((p) => ({ product: p, qty: cart[p.id] }));

  const cartTotal = cartEntries.reduce(
    (sum, item) => sum + item.product.price * item.qty,
    0
  );

  const handleOpenCheckout = () => {
    if (cartEntries.length === 0) {
      openWhatsAppSheet({
        title: `Message ${storefront.name}`,
        message: `Hi ${storefront.name}! I'd like to enquire about today's menu.`,
        recipientPhone: storefront.phone,
      });
      return;
    }
    setCheckoutError(null);
    setCheckoutOpenedAt(Date.now());
    setCheckoutOpen(true);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartEntries.length === 0) return;

    const cleanName = customerName.trim() || (tableParam ? `${tableParam} Guest` : "Walk-in / QR Customer");
    const itemsText = cartEntries
      .map((item) => `${item.qty}x ${item.product.name} (₹${item.product.price * item.qty})`)
      .join(", ");
    const tablePrefix = tableParam ? `[${tableParam}] ` : "";
    const summaryText = `${tablePrefix}${itemsText} • ₹${cartTotal} (${paymentMethod})`;

    setSubmitting(true);
    setCheckoutError(null);
    try {
      const created = await submitPublicShopOrder(storefront.slug, {
        customerName: cleanName,
        customerPhone: customerPhone.trim() || undefined,
        summary: summaryText,
        totalInr: cartTotal,
        paymentMethod,
        items: cartEntries.map((item) => ({ productId: item.product.id, qty: item.qty })),
        honeypot,
        clientRenderedAt: checkoutOpenedAt,
      });

      // When signed in with Firebase, `subscribePublicShopOrders` streams the live Firestore order directly;
      // only mirror locally in offline demo preview mode.
      if (!user && demoBypass && matchesOwnerSlug) {
        addOrder({
          customerName: cleanName,
          customerPhone: customerPhone.trim() || undefined,
          summary: summaryText,
          totalInr: cartTotal,
          status: "New",
          paymentMethod,
          source: "qr_storefront",
        });
      }

      let upiUri: string | undefined;
      let upiQrUrl: string | undefined;
      if (paymentMethod === "UPI" && hasAnyUpi) {
        if (hasValidUpi) {
          upiUri = buildUpiPaymentUri({
            upiId: storefront.upiId,
            shopName: storefront.name,
            amountInr: cartTotal,
            note: `Order ${created.id.slice(-6)}`,
          });
        }
        upiQrUrl =
          storefront.customUpiQrUrl ||
          (upiUri
            ? await generateQrCodeDataUrl(upiUri, {
                width: 280,
                darkColor: "#14532D",
              }).catch(() => undefined)
            : undefined);
      }

      setConfirmedOrder({
        id: created.id,
        totalInr: cartTotal,
        summary: summaryText,
        paymentMethod,
        upiUri,
        upiQrUrl,
      });
      setCart({});
      setCheckoutOpen(false);
      showToast("Order placed with the shop!");

      if (paymentMethod === "WhatsApp") {
        openWhatsAppSheet({
          title: `Confirm Order · ${storefront.name}`,
          message: `Hi ${storefront.name}! Order #${created.id.slice(-5)} from ${cleanName}: ${itemsText}. Total: ₹${cartTotal}.`,
          recipientPhone: storefront.phone,
        });
      }
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : "Could not place order right now. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingRemote) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 className="w-8 h-8 animate-spin text-marigold" />
        <p className="font-semibold text-sm text-light-on-surface-secondary">
          Loading @{targetSlug} storefront...
        </p>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-peach border-2 border-light-outline flex items-center justify-center">
            <QrCode className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-bold">Shop storefront not published yet</h1>
          <p className="text-sm text-light-on-surface-secondary font-medium">
            We couldn&apos;t find an active page for <strong>@{targetSlug}</strong>. Ask the shop owner to open MarketMate AI and publish their shop QR.
          </p>
          {isOwnerSession && (
            <button
              type="button"
              onClick={() => navigate("my-shop")}
              className="min-h-11 px-5 rounded-full bg-marigold text-on-marigold border-2 border-light-outline font-semibold text-sm cursor-pointer"
            >
              Back to My Shop &amp; QR
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-28">
      <main className="max-w-md md:max-w-2xl mx-auto px-5 pt-6 space-y-6">
        {/* Top Bar (Owner return link if logged in, live public badge otherwise) */}
        <div className="flex items-center justify-between gap-2">
          {isOwnerSession ? (
            <button
              type="button"
              onClick={() => navigate("my-shop")}
              className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-2 font-semibold text-sm cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={2} />
              <span>Back to owner view</span>
            </button>
          ) : (
            <span className="px-3 py-1 rounded-full bg-light-surface border-2 border-light-outline text-xs font-bold">
              @{storefront.slug}
            </span>
          )}
          <span className="text-xs font-semibold text-leaf inline-flex items-center gap-1">
            <QrCode className="w-3.5 h-3.5" />
            {tableParam ? `Ordering for ${tableParam}` : "Live public storefront"}
          </span>
        </div>

        {/* Confirmed Order + Dynamic UPI Payment QR Ticket */}
        {confirmedOrder && (
          <section className="bg-leaf-soft text-on-leaf-soft rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <div>
                  <h2 className="font-display text-xl font-bold">
                    Order #{confirmedOrder.id.slice(-5).toUpperCase()} Sent!
                  </h2>
                  <p className="text-xs font-semibold opacity-90">{confirmedOrder.summary}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmedOrder(null)}
                aria-label="Dismiss confirmation"
                className="p-1.5 rounded-full bg-light-surface text-light-on-background border border-light-outline cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(confirmedOrder.upiUri || confirmedOrder.upiQrUrl) && (
              <div className="bg-light-surface text-light-on-background rounded-[22px] border-2 border-light-outline p-4 text-center space-y-3">
                <p className="font-display text-base font-bold">
                  Pay ₹{confirmedOrder.totalInr} directly via UPI
                </p>
                {confirmedOrder.upiQrUrl && (
                  <div className="w-44 h-44 mx-auto bg-white rounded-xl border-2 border-light-outline p-2">
                    <img
                      src={confirmedOrder.upiQrUrl}
                      alt={`UPI QR for ₹${confirmedOrder.totalInr}`}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
                {storefront.upiId && (
                  <p className="text-xs font-bold flex items-center justify-center gap-1.5">
                    <span>UPI ID: {storefront.upiId}</span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(storefront.upiId).catch(() => {});
                        setCopiedUpi(true);
                        setTimeout(() => setCopiedUpi(false), 1500);
                      }}
                      className="inline-flex items-center gap-1 underline cursor-pointer"
                    >
                      {copiedUpi ? <Check className="w-3.5 h-3.5 text-leaf" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedUpi ? "Copied" : "Copy"}
                    </button>
                  </p>
                )}
                <div className="flex flex-wrap gap-2 justify-center">
                  {confirmedOrder.upiUri && (
                    <a
                      href={confirmedOrder.upiUri}
                      className="min-h-11 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_3px_0_#1B1F4B] font-semibold text-sm inline-flex items-center gap-1.5"
                    >
                      <IndianRupee className="w-4 h-4" />
                      <span>Pay ₹{confirmedOrder.totalInr} in UPI App</span>
                    </a>
                  )}
                  {storefront.phone && (
                    <button
                      type="button"
                      onClick={() =>
                        openWhatsAppSheet({
                          title: "Share Payment Screenshot",
                          message: `Hi ${storefront.name}! Just paid ₹${confirmedOrder.totalInr} via UPI for Order #${confirmedOrder.id.slice(-5).toUpperCase()} (${confirmedOrder.summary}).`,
                          recipientPhone: storefront.phone,
                        })
                      }
                      className="min-h-11 px-4 rounded-full bg-light-background border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Confirm on WhatsApp</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Public Shop Header */}
        <header className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <SafeImage
                src={storefront.avatarUrl}
                alt={storefront.name}
                fallbackEmoji="🏪"
                className="w-14 h-14 rounded-full object-cover border-2 border-light-outline shrink-0"
                fallbackClassName="w-14 h-14 rounded-full border-2 border-light-outline shrink-0"
              />
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-bold truncate">
                  {storefront.name}
                </h1>
                <p className="text-sm font-semibold text-light-on-surface-secondary truncate">
                  {storefront.location} · {storefront.timings}
                </p>
              </div>
            </div>
            <span
              className={`px-3 py-1.5 rounded-full border-2 border-light-outline font-semibold text-sm shrink-0 ${
                storefront.isOpen
                  ? "bg-leaf text-on-leaf"
                  : "bg-chilli-soft text-on-chilli-soft"
              }`}
            >
              {storefront.isOpen ? "Open Now" : "Closed"}
            </span>
          </div>

          {storefront.specialToday && (
            <div className="bg-peach/65 rounded-2xl border border-light-outline px-3.5 py-2.5 text-sm font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Today&apos;s Special: {storefront.specialToday}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2 items-center">
            <button
              type="button"
              onClick={() => setShowDirections((d) => !d)}
              className="min-h-11 px-4 rounded-full bg-sky text-on-sky border border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MapPin className="w-4 h-4" strokeWidth={2} />
              <span>Directions</span>
            </button>
            {hasAnyUpi && (
              <span className="px-3 py-1.5 rounded-full bg-leaf-soft text-on-leaf-soft border border-light-outline text-xs font-bold inline-flex items-center gap-1">
                <IndianRupee className="w-3.5 h-3.5" />
                UPI Accepted
              </span>
            )}
            {storefront.loyaltyRule && (
              <span className="text-sm font-semibold text-light-on-surface-secondary inline-flex items-center gap-1.5 px-2">
                <Award className="w-4 h-4 text-marigold" strokeWidth={2} />
                <span>{storefront.loyaltyRule}</span>
              </span>
            )}
          </div>

          {showDirections && (
            <div className="bg-sky/50 rounded-[18px] border border-light-outline p-3 text-sm font-medium">
              Find us at <strong>{storefront.name}</strong>, {storefront.location}. Open{" "}
              {storefront.timings}.
            </div>
          )}
        </header>

        {/* Big Item Catalogue */}
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-bold">Today&apos;s Menu</h2>

          {visibleProducts.length === 0 ? (
            <div className="bg-light-surface rounded-[24px] border-2 border-light-outline p-6 text-center text-sm font-semibold text-light-on-surface-secondary">
              No items currently listed as in stock. Tap WhatsApp below to enquire directly!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {visibleProducts.map((item) => {
                const qty = cart[item.id] ?? 0;
                return (
                  <article
                    key={item.id}
                    className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] p-4 flex items-center gap-4"
                  >
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.name}
                      fallbackEmoji={item.emoji}
                      className="w-20 h-20 rounded-[18px] object-cover border-2 border-light-outline shrink-0"
                      fallbackClassName="w-20 h-20 rounded-[18px] border-2 border-light-outline shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display text-lg font-bold leading-snug">
                        {item.name}
                      </h3>
                      <p className="text-sm text-light-on-surface-secondary">
                        {item.description}
                      </p>
                      <span className="font-display text-2xl font-bold text-leaf block pt-1 tabular-nums">
                        ₹{item.price}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {qty > 0 ? (
                        <>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, -1)}
                            aria-label={`Remove ${item.name}`}
                            className="w-10 h-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-6 text-center font-bold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, 1)}
                            aria-label={`Add ${item.name}`}
                            className="w-10 h-10 rounded-full bg-marigold text-on-marigold border-2 border-light-outline flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateQty(item.id, 1)}
                          className="min-h-11 px-4 rounded-full bg-peach text-on-peach border-2 border-light-outline font-semibold text-sm cursor-pointer"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {!planInfo.whiteLabelShop && (
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => navigate(isOwnerSession ? "billing" : "home")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-surface border border-light-outline text-xs font-semibold text-light-on-surface-secondary hover:bg-peach cursor-pointer"
            >
              <span>Powered by <strong>MarketMate AI</strong></span>
            </button>
          </div>
        )}
      </main>

      {/* Checkout & Dynamic UPI Payment Modal */}
      {checkoutOpen && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/55 z-50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Complete Your Order"
        >
          <form
            onSubmit={handlePlaceOrder}
            className="max-w-md w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold">Checkout · ₹{cartTotal}</h2>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                aria-label="Close checkout"
                className="min-h-10 min-w-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-light-background rounded-2xl border-2 border-light-outline p-3 space-y-1 text-xs font-semibold">
              {cartEntries.map((item) => (
                <div key={item.product.id} className="flex justify-between tabular-nums">
                  <span>
                    {item.qty}x {item.product.name}
                  </span>
                  <span>₹{item.product.price * item.qty}</span>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              {/* Hidden honeypot input to trap automated bot form fillers */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="mm_website_hp">Company Website</label>
                <input
                  id="mm_website_hp"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {checkoutError && (
                <p className="text-xs font-semibold text-on-chilli-soft bg-chilli-soft rounded-xl border border-light-outline p-3">
                  {checkoutError}
                </p>
              )}

              <div>
                <label className="block text-xs font-bold mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Aarav / Table 4"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full min-h-11 px-3.5 rounded-xl bg-light-background border-2 border-light-outline text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  Mobile Number (optional for order updates)
                </label>
                <input
                  type="tel"
                  placeholder="+91 98..."
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full min-h-11 px-3.5 rounded-xl bg-light-background border-2 border-light-outline text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Payment Method</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "UPI" as const, label: "Pay via UPI", disabled: !hasAnyUpi },
                    { id: "Pay at Shop" as const, label: "Pay at Shop", disabled: false },
                    { id: "WhatsApp" as const, label: "WhatsApp", disabled: false },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={opt.disabled}
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`min-h-11 px-2 rounded-xl border-2 border-light-outline text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        paymentMethod === opt.id
                          ? "bg-marigold text-on-marigold"
                          : "bg-light-background text-light-on-background"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {!hasAnyUpi && (
                  <p className="text-[11px] text-light-on-surface-secondary pt-1">
                    UPI option activates as soon as the shop adds its UPI ID or uploads a UPI QR in My Shop &amp; QR.
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-12 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <ShoppingBag className="w-5 h-5" />
              )}
              <span>
                {submitting
                  ? "Sending order..."
                  : paymentMethod === "UPI"
                    ? `Place Order & Pay ₹${cartTotal} via UPI`
                    : `Confirm Order · ₹${cartTotal}`}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* Sticky Bottom Bar */}
      <footer className="fixed bottom-0 inset-x-0 bg-light-surface border-t-2 border-light-outline p-3 z-40">
        <div className="max-w-md md:max-w-2xl mx-auto flex gap-3">
          {storefront.phone && (
            <a
              href={`tel:${storefront.phone}`}
              className="min-h-12 px-5 rounded-full bg-light-background border-2 border-light-outline font-semibold text-base inline-flex items-center justify-center gap-2"
            >
              <Phone className="w-5 h-5" strokeWidth={2} />
              <span>Call</span>
            </a>
          )}
          <button
            type="button"
            onClick={handleOpenCheckout}
            className="flex-1 min-h-12 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {cartTotal > 0 ? (
              <ShoppingBag className="w-5 h-5" strokeWidth={2} />
            ) : (
              <MessageCircle className="w-5 h-5" strokeWidth={2} />
            )}
            <span>
              {cartTotal > 0
                ? `Checkout & Pay · ₹${cartTotal}`
                : "Enquire on WhatsApp"}
            </span>
          </button>
        </div>
      </footer>
    </div>
  );
};
