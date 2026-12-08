import React, { useState } from "react";
import {
  Check,
  ExternalLink,
  Instagram,
  MessageCircle,
  Share2,
  UtensilsCrossed,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import {
  buildChannelLaunchUrl,
  copyToClipboardSafe,
  formatChannelCopyText,
  loadConnectedChannels,
  type ChannelPostInput,
  type SocialChannelId,
} from "../utils/connectedChannels";
import { buildPublicShopUrl } from "../utils/qrAndUpi";

interface ChannelPublishBarProps {
  post: Omit<ChannelPostInput, "shopName" | "shopUrl">;
  compact?: boolean;
}

const BUTTONS: Array<{
  id: SocialChannelId;
  label: string;
  styleClass: string;
  icon: React.ReactNode;
}> = [
  {
    id: "whatsapp",
    label: "WhatsApp",
    styleClass: "bg-leaf text-on-leaf",
    icon: <MessageCircle className="w-4 h-4" />,
  },
  {
    id: "instagram",
    label: "Instagram",
    styleClass: "bg-peach text-on-peach",
    icon: <Instagram className="w-4 h-4" />,
  },
  {
    id: "facebook",
    label: "Facebook",
    styleClass: "bg-sky text-on-sky",
    icon: <Share2 className="w-4 h-4" />,
  },
  {
    id: "zomato",
    label: "Zomato",
    styleClass: "bg-chilli-soft text-on-chilli-soft",
    icon: <UtensilsCrossed className="w-4 h-4" />,
  },
];

export const ChannelPublishBar: React.FC<ChannelPublishBarProps> = ({
  post,
  compact = false,
}) => {
  const { shop, showToast, navigate } = useApp();
  const [lastCopied, setLastCopied] = useState<SocialChannelId | null>(null);
  const channels = loadConnectedChannels(shop.slug, shop.phone);
  const shopUrl = buildPublicShopUrl(shop.slug);

  const handlePublish = async (channelId: SocialChannelId) => {
    const conn = channels[channelId];
    const formatted = formatChannelCopyText(channelId, {
      ...post,
      shopName: shop.shopName,
      shopUrl,
    });

    const copied = conn.autoCopy ? await copyToClipboardSafe(formatted) : false;
    if (copied) {
      setLastCopied(channelId);
      setTimeout(() => setLastCopied(null), 2200);
    }

    const launchUrl = buildChannelLaunchUrl(channelId, conn, formatted, shopUrl);
    window.open(launchUrl, "_blank", "noopener,noreferrer");

    const name = BUTTONS.find((b) => b.id === channelId)?.label ?? channelId;
    if (copied) {
      showToast(`Copied ${post.mode === "reel" ? "Reel" : "Post"} & opened ${name} — just paste!`);
    } else {
      showToast(`Opened ${name}!`);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-light-on-surface-secondary">
          1-Tap Auto Copy &amp; Open Channel
        </span>
        <button
          type="button"
          onClick={() => navigate("settings")}
          className="text-xs font-bold text-leaf underline cursor-pointer"
        >
          Manage links
        </button>
      </div>
      <div className={`grid grid-cols-2 ${compact ? "sm:grid-cols-4" : "sm:grid-cols-4"} gap-2`}>
        {BUTTONS.map((btn) => {
          const isConnected = channels[btn.id].connected;
          const justCopied = lastCopied === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => void handlePublish(btn.id)}
              className={`min-h-11 px-3 rounded-full border-2 border-light-outline font-semibold text-xs inline-flex items-center justify-center gap-1.5 shadow-[0_3px_0_#1B1F4B] active:translate-y-0.5 transition-all cursor-pointer ${btn.styleClass}`}
            >
              {justCopied ? <Check className="w-4 h-4" /> : btn.icon}
              <span className="truncate">{justCopied ? "Copied!" : btn.label}</span>
              {isConnected ? (
                <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
};
