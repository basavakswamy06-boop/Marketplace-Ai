import React, { useMemo, useState } from "react";
import { Camera, ImagePlus, Plus, Sparkles, Wand2, X } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { ProductImageCreatorModal } from "../components/ProductImageCreatorModal";
import { SafeImage } from "../components/SafeImage";
import { useApp } from "../context/AppContext";
import type { ProductItem } from "../types";
import { createProductArtworkDataUrl, inferProductEmoji } from "../utils/productImageGenerator";

export const ProductsScreen: React.FC = () => {
  const {
    shop,
    products,
    addProduct,
    updateProduct,
    toggleProductStock,
    setPendingAiJob,
    planInfo,
    navigate,
    showToast,
  } = useApp();

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("150");
  const [cost, setCost] = useState("70");
  const [newImageUrl, setNewImageUrl] = useState<string | null>(null);
  const [newEmoji, setNewEmoji] = useState<string | null>(null);
  const [creatingForNew, setCreatingForNew] = useState(false);
  const [editingProductImage, setEditingProductImage] = useState<ProductItem | null>(null);

  const autoNewPreview = useMemo(() => {
    const cleanName = name.trim() || "New Product";
    const emoji = newEmoji || inferProductEmoji(cleanName, shop.businessType, "🛍️");
    return (
      newImageUrl ||
      createProductArtworkDataUrl({
        productName: cleanName,
        description: desc.trim(),
        businessType: shop.businessType,
        emoji,
        price: Number(price) || 150,
      })
    );
  }, [desc, name, newEmoji, newImageUrl, price, shop.businessType]);

  const atProductLimit =
    planInfo.maxProducts !== null && products.length >= planInfo.maxProducts;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (atProductLimit) {
      showToast(`Free plan supports up to ${planInfo.maxProducts} products. Upgrade to add more!`);
      navigate("billing");
      return;
    }
    const cleanName = name.trim();
    const emoji = newEmoji || inferProductEmoji(cleanName, shop.businessType, "🛍️");
    addProduct({
      name: cleanName,
      description: desc.trim() || "Freshly made today",
      price: Number(price) || 150,
      costPrice: Number(cost) || 70,
      imageUrl: newImageUrl || autoNewPreview,
      emoji,
      inStock: true,
    });
    setName("");
    setDesc("");
    setNewImageUrl(null);
    setNewEmoji(null);
    setShowAdd(false);
    showToast("Product added with creative image!");
  };

  return (
    <AppShell activeNav="products" maxWidthClass="max-w-xl lg:max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[32px] leading-[38px] font-bold">
            Products
          </h1>
          <p className="text-sm font-semibold text-light-on-surface-secondary">
            Tap any item to make a post or toggle stock · {products.length}
            {planInfo.maxProducts !== null ? ` / ${planInfo.maxProducts}` : ""} items ({planInfo.name})
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => navigate("snap-camera")}
            className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Snap item</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (atProductLimit) {
                showToast(`You reached ${planInfo.maxProducts} products on ${planInfo.name}. Upgrade to add more!`);
                navigate("billing");
                return;
              }
              setShowAdd(true);
            }}
            className="min-h-11 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span>{atProductLimit ? "Upgrade for more" : "Add product"}</span>
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {products.map((item) => {
          const resolvedImage =
            item.imageUrl ||
            createProductArtworkDataUrl({
              productName: item.name,
              description: item.description,
              businessType: shop.businessType,
              emoji: item.emoji,
              price: item.price,
            });
          return (
          <article
            key={item.id}
            className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_4px_0_rgba(27,31,75,0.1)] p-4 flex flex-col justify-between gap-4"
          >
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setEditingProductImage(item)}
                title="Create or change product image"
                className="relative group shrink-0 cursor-pointer"
              >
                <SafeImage
                  src={resolvedImage}
                  alt={item.name}
                  fallbackEmoji={item.emoji}
                  className="w-20 h-20 rounded-[18px] object-cover border-2 border-light-outline"
                  fallbackClassName="w-20 h-20 rounded-[18px] border-2 border-light-outline"
                />
                <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-marigold text-on-marigold border-2 border-light-outline flex items-center justify-center shadow-sm">
                  <Wand2 className="w-3.5 h-3.5" />
                </span>
              </button>
              <div className="flex-1 min-w-0">
                <h2 className="font-display text-lg font-bold leading-snug">
                  {item.name}
                </h2>
                <p className="text-sm text-light-on-surface-secondary">
                  {item.description}
                </p>
                <p className="font-display text-xl font-bold text-leaf mt-1 tabular-nums">
                  ₹{item.price}{" "}
                  <span className="text-xs font-body font-semibold text-light-on-surface-secondary">
                    · Margin ₹{Math.max(0, item.price - item.costPrice)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => toggleProductStock(item.id)}
                className={`min-h-11 px-3.5 rounded-full border-2 border-light-outline font-semibold text-sm cursor-pointer ${
                  item.inStock
                    ? "bg-leaf-soft text-on-leaf-soft"
                    : "bg-chilli-soft text-on-chilli-soft"
                }`}
              >
                {item.inStock ? "In stock" : "Sold out"}
              </button>
              <button
                type="button"
                onClick={() => setEditingProductImage(item)}
                className="min-h-11 px-3.5 rounded-full bg-sky text-on-sky border-2 border-light-outline font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                <span>Create Image</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingAiJob({
                    mode: "snap",
                    productNameHint: `${item.name} priced at ₹${item.price}`,
                    previewImageUrl: resolvedImage,
                  });
                  navigate("ai-processing");
                }}
                className="flex-1 min-h-11 px-4 rounded-full bg-peach text-on-peach border-2 border-light-outline font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Promote</span>
              </button>
            </div>
          </article>
          );
        })}
      </section>

      {showAdd && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/40 z-50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add product"
        >
          <form
            onSubmit={handleAdd}
            className="max-w-md w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">Add product</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="min-h-10 min-w-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Product name"
              className="w-full min-h-12 px-4 rounded-[18px] bg-light-background border-2 border-light-outline"
            />
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Short description"
              className="w-full min-h-12 px-4 rounded-[18px] bg-light-background border-2 border-light-outline"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Selling Price ₹
                </label>
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full min-h-11 px-3 rounded-[12px] bg-light-background border-2 border-light-outline tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Your Cost ₹
                </label>
                <input
                  type="number"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  className="w-full min-h-11 px-3 rounded-[12px] bg-light-background border-2 border-light-outline tabular-nums"
                />
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-[20px] bg-light-background border-2 border-light-outline">
              <SafeImage
                src={autoNewPreview}
                alt={name || "Product preview"}
                fallbackEmoji={newEmoji || "🛍️"}
                className="w-16 h-16 rounded-[14px] object-cover border-2 border-light-outline shrink-0"
                fallbackClassName="w-16 h-16 rounded-[14px] border-2 border-light-outline shrink-0"
              />
              <div className="flex-1 min-w-0">
                <span className="text-xs font-bold text-leaf block">
                  Auto-styled Product Image
                </span>
                <p className="text-xs text-light-on-surface-secondary">
                  Customize theme, use AI, or upload your own photo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreatingForNew(true)}
                className="min-h-10 px-3 rounded-full bg-sky text-on-sky border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Create Image</span>
              </button>
            </div>

            <button
              type="submit"
              className="w-full min-h-12 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base cursor-pointer"
            >
              Add to menu
            </button>
          </form>
        </div>
      )}

      {creatingForNew && (
        <ProductImageCreatorModal
          isOpen={creatingForNew}
          productName={name.trim() || "New Product"}
          description={desc.trim()}
          price={Number(price) || 150}
          initialEmoji={newEmoji || undefined}
          initialImageUrl={newImageUrl || undefined}
          onClose={() => setCreatingForNew(false)}
          onSave={({ imageUrl, emoji }) => {
            setNewImageUrl(imageUrl);
            if (emoji) setNewEmoji(emoji);
          }}
        />
      )}

      {editingProductImage && (
        <ProductImageCreatorModal
          isOpen={Boolean(editingProductImage)}
          productName={editingProductImage.name}
          description={editingProductImage.description}
          price={editingProductImage.price}
          initialEmoji={editingProductImage.emoji}
          initialImageUrl={editingProductImage.imageUrl}
          onClose={() => setEditingProductImage(null)}
          onSave={({ imageUrl, emoji }) => {
            updateProduct(editingProductImage.id, {
              imageUrl,
              ...(emoji ? { emoji } : {}),
            });
            showToast(`Updated image for ${editingProductImage.name}!`);
          }}
        />
      )}
    </AppShell>
  );
};
