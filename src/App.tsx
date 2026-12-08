import React from "react";
import { Check, Loader2 } from "lucide-react";
import { AiAssistantDrawer } from "./components/AiAssistantDrawer";
import { InstagramSheet } from "./components/InstagramSheet";
import { WhatsAppSheet } from "./components/WhatsAppSheet";
import { AppProvider, useApp } from "./context/AppContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AiProcessing } from "./screens/AiProcessing";
import { AuthScreen } from "./screens/AuthScreen";
import { AutomationStudioScreen } from "./screens/AutomationStudioScreen";
import { BillingScreen } from "./screens/BillingScreen";
import { BrandStudioScreen } from "./screens/BrandStudioScreen";
import { BusinessTypePicker } from "./screens/BusinessTypePicker";
import { CampaignPlanner } from "./screens/CampaignPlanner";
import { CustomerSegments } from "./screens/CustomerSegments";
import { HomeDashboard } from "./screens/HomeDashboard";
import { InsightsAnalytics } from "./screens/InsightsAnalytics";
import { LanguagePicker } from "./screens/LanguagePicker";
import { MagicCommandSheet } from "./screens/MagicCommandSheet";
import { MyShopQr } from "./screens/MyShopQr";
import { OffersMargin } from "./screens/OffersMargin";
import { Onboarding } from "./screens/Onboarding";
import { OrdersEnquiries } from "./screens/OrdersEnquiries";
import { ProductsScreen } from "./screens/ProductsScreen";
import { PromoteHub } from "./screens/PromoteHub";
import { PublicShopPage } from "./screens/PublicShopPage";
import { RestaurantPromoStudio } from "./screens/RestaurantPromoStudio";
import { SettingsScreen } from "./screens/SettingsScreen";
import { SimpleMode } from "./screens/SimpleMode";
import { SnapCamera } from "./screens/SnapCamera";
import { SnapResult } from "./screens/SnapResult";
import { TemplatesScreen } from "./screens/TemplatesScreen";

const ScreenRouter: React.FC = () => {
  const {
    route,
    shop,
    planInfo,
    incrementUsage,
    toastMessage,
    whatsappSheet,
    closeWhatsAppSheet,
    instagramSheet,
    closeInstagramSheet,
    publishFeedPost,
    showToast,
    workspaceLoading,
    needsOnboarding,
  } = useApp();
  const { user, authLoading, demoBypass } = useAuth();

  const renderScreen = () => {
    if (route === "public-shop") {
      return <PublicShopPage />;
    }

    if (authLoading || (user && workspaceLoading)) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-marigold" />
          <p className="font-semibold text-sm text-light-on-surface-secondary">
            {authLoading ? "Checking your MarketMate session..." : "Loading your shop workspace..."}
          </p>
        </div>
      );
    }

    if (!user && !demoBypass) {
      return <AuthScreen />;
    }

    if (user && needsOnboarding && route !== "language" && route !== "business-type") {
      return <Onboarding />;
    }

    switch (route) {
      case "language":
        return <LanguagePicker />;
      case "business-type":
        return <BusinessTypePicker />;
      case "onboarding":
        return <Onboarding />;
      case "magic-command":
        return <MagicCommandSheet />;
      case "templates":
        return <TemplatesScreen />;
      case "brand-studio":
        return <BrandStudioScreen />;
      case "automations":
        return <AutomationStudioScreen />;
      case "billing":
        return <BillingScreen />;
      case "simple-mode":
        return <SimpleMode />;
      case "snap-camera":
        return <SnapCamera />;
      case "ai-processing":
        return <AiProcessing />;
      case "snap-result":
        return <SnapResult />;
      case "campaign-planner":
        return <CampaignPlanner />;
      case "customers":
        return <CustomerSegments />;
      case "offers":
        return <OffersMargin />;
      case "insights":
        return <InsightsAnalytics />;
      case "my-shop":
        return <MyShopQr />;
      case "public-shop":
        return <PublicShopPage />;
      case "orders":
        return <OrdersEnquiries />;
      case "promote":
        return <PromoteHub />;
      case "restaurant-promo":
        return <RestaurantPromoStudio />;
      case "products":
        return <ProductsScreen />;
      case "settings":
        return <SettingsScreen />;
      case "home":
      default:
        return <HomeDashboard />;
    }
  };

  return (
    <>
      {renderScreen()}

      {/* Global Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 inset-x-4 z-50 flex justify-center pointer-events-none"
        >
          <div className="bg-light-primary text-light-on-primary border-2 border-light-outline shadow-[0_4px_0_#FF9F1C] px-4 py-2.5 rounded-full font-semibold text-sm inline-flex items-center gap-2 pointer-events-auto">
            <Check className="w-4 h-4 text-marigold shrink-0" strokeWidth={3} />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Global WhatsApp Share Sheet */}
      <WhatsAppSheet
        isOpen={whatsappSheet.isOpen}
        onClose={closeWhatsAppSheet}
        title={whatsappSheet.title}
        message={whatsappSheet.message}
        recipientPhone={whatsappSheet.recipientPhone}
        onShared={() => showToast("Ready in WhatsApp!")}
      />

      {/* Global Instagram Post & Reel Studio Sheet */}
      <InstagramSheet
        isOpen={instagramSheet.isOpen}
        onClose={closeInstagramSheet}
        initialMode={instagramSheet.mode}
        shopName={shop.shopName}
        shopHandle={shop.slug}
        location={shop.location}
        productName={instagramSheet.productName}
        priceInr={instagramSheet.priceInr}
        headline={instagramSheet.headline}
        caption={instagramSheet.caption}
        hashtags={instagramSheet.hashtags}
        reelHook={instagramSheet.reelHook}
        reelScenes={instagramSheet.reelScenes}
        emoji={instagramSheet.emoji}
        watermarkFree={planInfo.watermarkFree}
        onExported={() => incrementUsage("export")}
        onPublished={(post) => publishFeedPost(post)}
      />

      {/* Floating In-App AI Guide */}
      {(user || demoBypass) && route !== "public-shop" && !authLoading && !workspaceLoading && (
        <AiAssistantDrawer />
      )}
    </>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <ScreenRouter />
      </AppProvider>
    </AuthProvider>
  );
}
