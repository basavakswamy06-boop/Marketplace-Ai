export type SocialChannelId = "whatsapp" | "instagram" | "facebook" | "zomato";

export interface ChannelConnection {
  id: SocialChannelId;
  connected: boolean;
  identifier: string; // phone, @handle, Facebook page URL, or Zomato listing URL
  autoCopy: boolean;
}

export type ConnectedChannelsMap = Record<SocialChannelId, ChannelConnection>;

const STORAGE_PREFIX = "marketmate_connected_channels_v1_";

export function getDefaultChannels(shopPhone = "", shopSlug = ""): ConnectedChannelsMap {
  return {
    whatsapp: {
      id: "whatsapp",
      connected: Boolean(shopPhone),
      identifier: shopPhone || "",
      autoCopy: true,
    },
    instagram: {
      id: "instagram",
      connected: Boolean(shopSlug),
      identifier: shopSlug ? `@${shopSlug}` : "",
      autoCopy: true,
    },
    facebook: {
      id: "facebook",
      connected: false,
      identifier: "",
      autoCopy: true,
    },
    zomato: {
      id: "zomato",
      connected: false,
      identifier: "",
      autoCopy: true,
    },
  };
}

export function loadConnectedChannels(
  shopSlug: string,
  shopPhone = ""
): ConnectedChannelsMap {
  const defaults = getDefaultChannels(shopPhone, shopSlug);
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${shopSlug || "default"}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ConnectedChannelsMap>;
    return {
      whatsapp: { ...defaults.whatsapp, ...(parsed.whatsapp ?? {}) },
      instagram: { ...defaults.instagram, ...(parsed.instagram ?? {}) },
      facebook: { ...defaults.facebook, ...(parsed.facebook ?? {}) },
      zomato: { ...defaults.zomato, ...(parsed.zomato ?? {}) },
    };
  } catch {
    return defaults;
  }
}

export function saveConnectedChannels(
  shopSlug: string,
  channels: ConnectedChannelsMap
): void {
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${shopSlug || "default"}`,
      JSON.stringify(channels)
    );
  } catch {
    // ignore storage errors
  }
}

export interface ChannelPostInput {
  mode?: "post" | "reel";
  shopName: string;
  shopUrl?: string;
  productName: string;
  priceInr?: number;
  headline?: string;
  caption: string;
  hashtags?: string;
  reelHook?: string;
  reelScenes?: string[];
}

export function formatChannelCopyText(
  channel: SocialChannelId,
  input: ChannelPostInput
): string {
  const pricePart =
    typeof input.priceInr === "number" && input.priceInr > 0
      ? ` — ₹${input.priceInr}`
      : "";
  const tags = input.hashtags?.trim() || "";
  const linkLine = input.shopUrl ? `\nOrder here: ${input.shopUrl}` : "";

  if (channel === "whatsapp") {
    return `*${input.headline || input.productName}${pricePart}*\n\n${input.caption}${linkLine}`;
  }

  if (channel === "instagram") {
    if (input.mode === "reel") {
      const scenes = input.reelScenes?.length
        ? `\n\n--- REEL SCRIPT ---\nHook: ${input.reelHook || ""}\n${input.reelScenes.join("\n")}`
        : "";
      return `${input.caption}${tags ? `\n\n${tags}` : ""}${scenes}`;
    }
    return `${input.caption}${tags ? `\n\n${tags}` : ""}`;
  }

  if (channel === "facebook") {
    return `${input.headline ? `${input.headline}${pricePart}\n\n` : ""}${input.caption}${linkLine}${
      tags ? `\n\n${tags}` : ""
    }`;
  }

  // zomato
  return `${input.productName}${pricePart}\n${input.caption}\nAvailable at ${input.shopName} for Dine-in & Delivery!`;
}

export function buildChannelLaunchUrl(
  channel: SocialChannelId,
  conn: ChannelConnection,
  copyText: string,
  shopUrl?: string
): string {
  const id = conn.identifier.trim();

  if (channel === "whatsapp") {
    const cleanPhone = id.replace(/\D/g, "");
    return cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(copyText)}`
      : `https://wa.me/?text=${encodeURIComponent(copyText)}`;
  }

  if (channel === "instagram") {
    if (id.startsWith("http")) return id;
    const handle = id.replace(/^@/, "");
    return handle ? `https://www.instagram.com/${encodeURIComponent(handle)}/` : "https://www.instagram.com/";
  }

  if (channel === "facebook") {
    if (id.startsWith("http")) return id;
    if (shopUrl) {
      return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
        shopUrl
      )}&quote=${encodeURIComponent(copyText)}`;
    }
    return id ? `https://www.facebook.com/${encodeURIComponent(id)}` : "https://www.facebook.com/";
  }

  // zomato
  if (id.startsWith("http")) return id;
  return "https://www.zomato.com/partners";
}

export async function copyToClipboardSafe(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}
