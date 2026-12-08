import React, { useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  Instagram,
  Link2,
  MessageCircle,
  Share2,
  UtensilsCrossed,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import {
  loadConnectedChannels,
  saveConnectedChannels,
  type ConnectedChannelsMap,
  type SocialChannelId,
} from "../utils/connectedChannels";

const CHANNEL_META: Array<{
  id: SocialChannelId;
  name: string;
  placeholder: string;
  helper: string;
  badgeClass: string;
  icon: React.ReactNode;
}> = [
  {
    id: "whatsapp",
    name: "WhatsApp Business",
    placeholder: "+91 98765 43210",
    helper: "Auto-copies broadcast text & opens WhatsApp Web / App.",
    badgeClass: "bg-leaf-soft text-on-leaf-soft",
    icon: <MessageCircle className="w-5 h-5" />,
  },
  {
    id: "instagram",
    name: "Instagram (Posts & Reels)",
    placeholder: "@your_shop_handle",
    helper: "Auto-copies caption, hashtags & 15s Reel script when you open Instagram.",
    badgeClass: "bg-peach text-on-peach",
    icon: <Instagram className="w-5 h-5" />,
  },
  {
    id: "facebook",
    name: "Facebook Page",
    placeholder: "https://facebook.com/yourpage",
    helper: "Auto-copies post + shop link & launches Facebook Share / Page.",
    badgeClass: "bg-sky text-on-sky",
    icon: <Share2 className="w-5 h-5" />,
  },
  {
    id: "zomato",
    name: "Zomato Partner / Listing",
    placeholder: "https://zomato.com/your-restaurant",
    helper: "Auto-copies dish title, ₹ price & promo copy for Zomato updates.",
    badgeClass: "bg-chilli-soft text-on-chilli-soft",
    icon: <UtensilsCrossed className="w-5 h-5" />,
  },
];

export const ConnectedChannelsCard: React.FC = () => {
  const { shop, showToast } = useApp();
  const [channels, setChannels] = useState<ConnectedChannelsMap>(() =>
    loadConnectedChannels(shop.slug, shop.phone)
  );

  useEffect(() => {
    setChannels(loadConnectedChannels(shop.slug, shop.phone));
  }, [shop.slug, shop.phone]);

  const updateChannel = (
    id: SocialChannelId,
    patch: Partial<ConnectedChannelsMap[SocialChannelId]>
  ) => {
    setChannels((prev) => {
      const next = {
        ...prev,
        [id]: { ...prev[id], ...patch },
      };
      saveConnectedChannels(shop.slug, next);
      return next;
    });
  };

  const handleSaveChannel = (id: SocialChannelId) => {
    const current = channels[id];
    const hasId = Boolean(current.identifier.trim());
    updateChannel(id, { connected: hasId ? true : !current.connected });
    showToast(
      hasId
        ? `${CHANNEL_META.find((m) => m.id === id)?.name} connected for auto copy-paste!`
        : "Channel preference updated!"
    );
  };

  return (
    <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-full bg-marigold text-on-marigold border-2 border-light-outline flex items-center justify-center shrink-0">
            <Link2 className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold">
              Connected Channels (Auto Copy &amp; Paste)
            </h2>
            <p className="text-xs text-light-on-surface-secondary">
              Connect WhatsApp, Instagram, Facebook &amp; Zomato so 1 tap copies your Post/Reel and opens the app ready to paste.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {CHANNEL_META.map((meta) => {
          const conn = channels[meta.id];
          return (
            <div
              key={meta.id}
              className="rounded-[22px] border-2 border-light-outline bg-light-background p-4 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-full border-2 border-light-outline flex items-center justify-center shrink-0 ${meta.badgeClass}`}
                    >
                      {meta.icon}
                    </span>
                    <span className="font-display font-bold text-base truncate">
                      {meta.name}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border border-light-outline text-[11px] font-bold shrink-0 ${
                      conn.connected
                        ? "bg-leaf text-on-leaf"
                        : "bg-light-surface text-light-on-surface-secondary"
                    }`}
                  >
                    {conn.connected ? "Connected" : "Not linked"}
                  </span>
                </div>
                <p className="text-xs text-light-on-surface-secondary">
                  {meta.helper}
                </p>
              </div>

              <div className="space-y-2.5">
                <input
                  type="text"
                  value={conn.identifier}
                  onChange={(e) =>
                    updateChannel(meta.id, { identifier: e.target.value })
                  }
                  placeholder={meta.placeholder}
                  aria-label={`${meta.name} handle or link`}
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-surface border-2 border-light-outline text-xs font-semibold"
                />

                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={conn.autoCopy}
                      onChange={(e) =>
                        updateChannel(meta.id, { autoCopy: e.target.checked })
                      }
                      className="accent-leaf w-4 h-4"
                    />
                    <span>Auto-copy on open</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => handleSaveChannel(meta.id)}
                    className={`min-h-9 px-3.5 rounded-full border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1 cursor-pointer ${
                      conn.connected
                        ? "bg-leaf-soft text-on-leaf-soft"
                        : "bg-marigold text-on-marigold"
                    }`}
                  >
                    {conn.connected ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </>
                    ) : (
                      <>
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Connect</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
