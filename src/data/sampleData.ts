import type {
  ActionTask,
  ActivePostDraft,
  CampaignPost,
  CampaignResultSummary,
  CustomerContact,
  OfferTag,
  OrderItem,
  ProductItem,
  ShopProfile,
  WeekDot,
} from "../types";
import { createProductArtworkDataUrl } from "../utils/productImageGenerator";

export const DESIGN_IMAGES = {
  ownerAvatar:
    "https://lh3.googleusercontent.com/aida/ALJJyrAGPfMmckQC0sjBR6Ke10tf6y8OPLJ5XZ-C6qAVcSBRBvigsXIXugjsb6AoWFpPdCB-GZL3SeESmGgBaBZkZCN2plMxbtuobkwSog72WLpExTjFuns-HIpAg-VZWKDlanW4ES5vrmGEF71y_dUhsCAm6oHURr0if9FwLxjeJnnFhLHe2KEgBzUNNsmPQdUMNrnYwv7baT07kfUXFK6ejsd6HxreXS0JPozLawaJC4qRW7V4ZFni",
  icedCoffee:
    "https://lh3.googleusercontent.com/aida/ALJJyrDJTiJA5WNV-cZwFQeH_dZLfjNn5lH1OO-mGqMvbVwCtF27KqM3pgmR79SazOVs3rciB4svmGSW4CMAMFBLSvshZrMbZpnK--E9hefwF8zZWoDEy3PhrJVv_GOkI-ammwrxZe-K9AyGp-6jlAHNCZ6RTLo-0j6PsRFG6PQZLISD4QxhbmYxAh78iLAt7gDRP6iR6nfacn7oB6HKR6gozxJHah4aEBWUOznzscgE9W8boZr8JDuRjk8cNZalCAc",
  pastryBox:
    "https://lh3.googleusercontent.com/aida/ALJJyrCD7XYUYEPQsmGTl8s_XafI-WNzwJhoP0wJpxTwWJcadEqsk1G8VjmYPUsLY-Syh_4gGIiiSFsaaVUVR6HqSpcvp1JXBja-ir_99Tf4us4mN51-FMRMI9oEWsOvwh3xxMyqFzCTRQIZbijhYimge_jLRJAv_M_Oh6wfwqQOc7fpKmL7hajfkmDzv586NO8vIRH-bAo5LnQ4IWo5Vovzlp5grJILHAH7uZ51DHb5wJiot6NVV3D67U8uLGjp",
};

export const INITIAL_SHOP: ShopProfile = {
  ownerName: "Anita",
  shopName: "Banyan Tree Café",
  businessType: "Bakery & Sweets",
  location: "Indiranagar, Bengaluru",
  whatYouSell: "Coffee, croissants, snacks",
  timings: "8:00 AM – 9:00 PM",
  phone: "+919800000000",
  slug: "banyan-tree",
  avatarUrl: DESIGN_IMAGES.ownerAvatar,
  loyaltyRule: "Buy 5 coffees, get 1 free",
  specialText: "Fresh Iced Caramel Latte & warm Butter Croissants",
};

export const INITIAL_PRODUCTS: ProductItem[] = [
  {
    id: "prod-1",
    name: "Iced Caramel Latte",
    description: "Cold-brewed espresso & caramel",
    price: 180,
    costPrice: 75,
    imageUrl: DESIGN_IMAGES.icedCoffee,
    emoji: "🧋",
    inStock: true,
    enquiries: 14,
  },
  {
    id: "prod-2",
    name: "Butter Croissant Box (4 pcs)",
    description: "Baked fresh every morning",
    price: 440,
    costPrice: 255,
    imageUrl: DESIGN_IMAGES.pastryBox,
    emoji: "🥐",
    inStock: true,
    enquiries: 9,
  },
  {
    id: "prod-3",
    name: "Grilled Masala Sandwich",
    description: "Served hot with mint chutney",
    price: 140,
    costPrice: 55,
    imageUrl: createProductArtworkDataUrl({
      productName: "Grilled Masala Sandwich",
      businessType: "Bakery & Sweets",
      emoji: "🥪",
      price: 140,
      badge: "HOT & CRISP",
    }),
    emoji: "🥪",
    inStock: true,
    enquiries: 6,
  },
  {
    id: "prod-4",
    name: "Masala Chai Combo",
    description: "2 cutting chais with bun maska",
    price: 110,
    costPrice: 40,
    imageUrl: createProductArtworkDataUrl({
      productName: "Masala Chai Combo",
      businessType: "Bakery & Sweets",
      emoji: "☕",
      price: 110,
      badge: "BESTSELLER",
    }),
    emoji: "☕",
    inStock: true,
    enquiries: 6,
  },
];

export const INITIAL_DRAFT: ActivePostDraft = {
  id: "draft-1",
  productName: "Iced Caramel Latte",
  priceInr: 180,
  imageUrl: DESIGN_IMAGES.icedCoffee,
  emoji: "🧋",
  posterHeadline: "Weekend Poster Ready",
  posterTagline: "Includes your shop name & ₹180 price tag.",
  channel: "WhatsApp",
  captions: [
    {
      tone: "Friendly & Warm",
      text: "Beat the afternoon heat at Banyan Tree Café! Our fresh Iced Caramel Latte is chilled, creamy, and ₹180 all week. Swing by for a sip!",
    },
    {
      tone: "Weekend Buzz",
      text: "Weekend treat alert! Grab our Iced Caramel Latte for ₹180 — brewed fresh every hour at Banyan Tree Café.",
    },
    {
      tone: "Quick & Crisp",
      text: "Need a cool pick-me-up? Stop by Banyan Tree Café today for a tall glass of Iced Caramel Latte (₹180).",
    },
  ],
};

export const INITIAL_CAMPAIGN_POSTS: CampaignPost[] = [
  {
    id: "camp-1",
    dayLabel: "Wed • Today",
    channel: "WhatsApp",
    title: "Afternoon Cold Coffee Break",
    imageUrl: DESIGN_IMAGES.icedCoffee,
    bgClass: "bg-peach text-on-peach",
    caption:
      "Beat the afternoon heat at Banyan Tree Café! Iced Caramel Latte for ₹180 — chilled & ready now.",
  },
  {
    id: "camp-2",
    dayLabel: "Thu • 4:00 PM",
    channel: "Instagram",
    title: "Fresh Butter Croissant Box",
    imageUrl: DESIGN_IMAGES.pastryBox,
    bgClass: "bg-sky text-on-sky",
    caption:
      "Golden, flaky, straight from our oven! Pick up a 4-piece Butter Croissant Box for ₹440 today.",
  },
  {
    id: "camp-3",
    dayLabel: "Fri • 11:00 AM",
    channel: "WhatsApp",
    title: "Weekend 2-for-₹320 Coffee",
    imageUrl: DESIGN_IMAGES.icedCoffee,
    bgClass: "bg-light-surface text-light-on-surface",
    caption:
      "Bring a friend this Friday! Get 2 Iced Caramel Lattes for ₹320 at Banyan Tree Café.",
  },
  {
    id: "camp-4",
    dayLabel: "Sat • 9:30 AM",
    channel: "Instagram",
    title: "Morning Family Bakery Box",
    imageUrl: DESIGN_IMAGES.pastryBox,
    bgClass: "bg-leaf-soft text-on-leaf-soft",
    caption:
      "Saturday morning plans? Fresh croissants and coffee waiting for your family at Banyan Tree Café.",
  },
];

export const INITIAL_WEEK_STRIP: WeekDot[] = [
  { day: "M", status: "done" },
  { day: "T", status: "done" },
  { day: "W", status: "today" },
  { day: "T", status: "planned", count: 1 },
  { day: "F", status: "planned", count: 1 },
  { day: "S", status: "planned", count: 1 },
  { day: "S", status: "empty" },
];

export const INITIAL_CAMPAIGN_RESULTS: CampaignResultSummary[] = [
  {
    id: "res-1",
    campaignTitle: "Afternoon Cold Coffee Break",
    channel: "WhatsApp",
    targetAudience: "Repeat Regulars",
    impressions: 180,
    enquiries: 19,
    orders: 9,
    revenueInr: 1620,
    spendInr: 0,
    recordedAt: "2026-12-06",
  },
  {
    id: "res-2",
    campaignTitle: "Fresh Butter Croissant Box",
    channel: "Instagram",
    targetAudience: "Nearby Walk-In Neighbours",
    impressions: 640,
    enquiries: 14,
    orders: 3,
    revenueInr: 1320,
    spendInr: 350,
    recordedAt: "2026-12-07",
  },
];

export const INITIAL_CUSTOMERS: CustomerContact[] = [
  {
    id: "cust-1",
    name: "Priya Nair",
    tag: "Regular",
    whatsappOk: true,
    phone: "919800000001",
  },
  {
    id: "cust-2",
    name: "Karthik Rao",
    tag: "Nearby",
    whatsappOk: true,
    phone: "919800000002",
  },
  {
    id: "cust-3",
    name: "Meena Sharma",
    tag: "Regular",
    whatsappOk: true,
    phone: "919800000003",
  },
];

export const INITIAL_OFFERS: OfferTag[] = [
  {
    id: "offer-1",
    title: "2 Iced Lattes",
    subtitle: "Weekend friend combo",
    originalPrice: 360,
    offerPrice: 320,
    costPrice: 150,
    isSafe: true,
    shareCaption:
      "Weekend friend combo at Banyan Tree Café! Grab 2 Iced Caramel Lattes for ₹320 (save ₹40). Reply here to reserve!",
  },
  {
    id: "offer-2",
    title: "50% Off Pastry Box",
    subtitle: "You lose ₹35 per box at this price",
    originalPrice: 440,
    offerPrice: 220,
    costPrice: 255,
    isSafe: false,
    lossPerUnit: 35,
    shareCaption: "Special treat on our Butter Croissant Box at Banyan Tree Café!",
  },
];

export const INITIAL_ORDERS: OrderItem[] = [
  {
    id: "ord-1",
    customerName: "Priya Nair",
    summary: "2 Iced Caramel Lattes • ₹360 (Pickup 4 PM)",
    totalInr: 360,
    status: "New",
    timeNote: "Pickup 4 PM",
  },
  {
    id: "ord-2",
    customerName: "Karthik Rao",
    summary: "1 Butter Croissant Box • ₹440",
    totalInr: 440,
    status: "Confirmed",
  },
  {
    id: "ord-3",
    customerName: "Meena Sharma",
    summary: "5 Hot Phulkas • ₹45",
    totalInr: 45,
    status: "Done",
  },
];

export const INITIAL_TASKS: ActionTask[] = [
  {
    id: "task-1",
    text: "Post the Weekend Coffee Combo on Friday at 11 AM",
    done: false,
  },
  {
    id: "task-2",
    text: "Reply to 3 WhatsApp messages asking for delivery",
    done: false,
  },
  {
    id: "task-3",
    text: "Snap a fresh photo of the Diwali Gift Box",
    done: true,
  },
];

export interface BusinessPreset {
  id: string;
  label: string;
  sublabel?: string;
  emoji: string;
  cardClass: string;
  sampleShop: Partial<ShopProfile>;
  sampleProducts: ProductItem[];
}

const RAW_BUSINESS_PRESETS: BusinessPreset[] = [
  {
    id: "restaurant",
    label: "Restaurant",
    emoji: "🍛",
    cardClass: "bg-peach text-on-peach",
    sampleShop: {
      shopName: "Banyan Tree Kitchen",
      whatYouSell: "South Indian meals, dosas, filter coffee",
      timings: "7:30 AM – 10:30 PM",
      slug: "banyan-kitchen",
    },
    sampleProducts: [
      {
        id: "r-1",
        name: "Ghee Masala Dosa & Coffee",
        description: "Crispy dosa with sambar & chutney",
        price: 150,
        costPrice: 55,
        emoji: "🍛",
        inStock: true,
        enquiries: 16,
      },
      {
        id: "r-2",
        name: "Executive Lunch Thali",
        description: "Fresh rotis, 2 curries, dal, rice & sweet",
        price: 220,
        costPrice: 95,
        emoji: "🍽️",
        inStock: true,
        enquiries: 11,
      },
    ],
  },
  {
    id: "bakery",
    label: "Bakery & Sweets",
    emoji: "🥐",
    cardClass: "bg-light-surface text-light-on-surface",
    sampleShop: {
      shopName: "Banyan Tree Café",
      whatYouSell: "Coffee, croissants, snacks",
      timings: "8:00 AM – 9:00 PM",
      slug: "banyan-tree",
    },
    sampleProducts: INITIAL_PRODUCTS,
  },
  {
    id: "snacks",
    label: "Snacks",
    emoji: "🥨",
    cardClass: "bg-light-surface text-light-on-surface",
    sampleShop: {
      shopName: "Crunch & Chaat Corner",
      whatYouSell: "Samosas, pani puri, masala peanuts",
      timings: "3:00 PM – 9:30 PM",
      slug: "crunch-chaat",
    },
    sampleProducts: [
      {
        id: "s-1",
        name: "Hot Samosa Plate (4 pcs)",
        description: "Crisp punjabi samosas with tamarind chutney",
        price: 80,
        costPrice: 30,
        emoji: "🥟",
        inStock: true,
        enquiries: 18,
      },
      {
        id: "s-2",
        name: "Evening Chaat Combo",
        description: "Dahi puri + masala puri family pack",
        price: 160,
        costPrice: 65,
        emoji: "🥨",
        inStock: true,
        enquiries: 10,
      },
    ],
  },
  {
    id: "flowers",
    label: "Flowers",
    emoji: "💐",
    cardClass: "bg-sky text-on-sky",
    sampleShop: {
      shopName: "Sri Lakshmi Flowers",
      whatYouSell: "Jasmine garlands, marigold strings, puja flowers",
      timings: "6:00 AM – 8:30 PM",
      slug: "lakshmi-flowers",
    },
    sampleProducts: [
      {
        id: "f-1",
        name: "Fresh Jasmine Mala",
        description: "Hand-woven morning mallige garland",
        price: 120,
        costPrice: 50,
        emoji: "🌼",
        inStock: true,
        enquiries: 15,
      },
      {
        id: "f-2",
        name: "Festival Marigold Door Toran",
        description: "Bright orange & yellow genda set",
        price: 250,
        costPrice: 110,
        emoji: "💐",
        inStock: true,
        enquiries: 9,
      },
    ],
  },
  {
    id: "pan-tea",
    label: "Pan & Tea Stall",
    emoji: "☕",
    cardClass: "bg-leaf-soft text-on-leaf-soft",
    sampleShop: {
      shopName: "Raju Chai & Snacks",
      whatYouSell: "Adrak chai, bun maska, filter coffee",
      timings: "6:30 AM – 10:00 PM",
      slug: "raju-chai",
    },
    sampleProducts: [
      {
        id: "t-1",
        name: "Office Chai Flask (6 cups)",
        description: "Piping hot ginger cardamom tea",
        price: 150,
        costPrice: 55,
        emoji: "☕",
        inStock: true,
        enquiries: 21,
      },
      {
        id: "t-2",
        name: "Bun Maska & Chai Combo",
        description: "Soft toasted bun with butter & masala chai",
        price: 60,
        costPrice: 22,
        emoji: "🥐",
        inStock: true,
        enquiries: 13,
      },
    ],
  },
  {
    id: "grocery",
    label: "Grocery",
    emoji: "🛒",
    cardClass: "bg-light-surface text-light-on-surface",
    sampleShop: {
      shopName: "Namma Kirana Store",
      whatYouSell: "Fresh vegetables, staples, daily dairy",
      timings: "7:00 AM – 9:30 PM",
      slug: "namma-kirana",
    },
    sampleProducts: [
      {
        id: "g-1",
        name: "Morning Fresh Veggie Basket",
        description: "Tomatoes, onions, coriander & greens",
        price: 199,
        costPrice: 135,
        emoji: "🥬",
        inStock: true,
        enquiries: 12,
      },
      {
        id: "g-2",
        name: "Monthly Dal & Rice Combo",
        description: "5 kg sona masoori + 1 kg toor dal",
        price: 540,
        costPrice: 440,
        emoji: "🛒",
        inStock: true,
        enquiries: 8,
      },
    ],
  },
  {
    id: "home-kitchen",
    label: "Home Kitchen",
    sublabel: "Rotis, tiffin",
    emoji: "🫓",
    cardClass: "bg-peach text-on-peach",
    sampleShop: {
      shopName: "Annapurna Home Tiffin",
      whatYouSell: "Soft phulkas, homemade dal, daily tiffins",
      timings: "11:00 AM – 9:00 PM",
      slug: "annapurna-tiffin",
    },
    sampleProducts: [
      {
        id: "h-1",
        name: "10 Fresh Wheat Phulkas",
        description: "Zero maida, packed warm in foil",
        price: 90,
        costPrice: 40,
        emoji: "🫓",
        inStock: true,
        enquiries: 19,
      },
      {
        id: "h-2",
        name: "Ghar-ka-Khana Daily Tiffin",
        description: "4 rotis, sabzi, dal, rice & pickle",
        price: 150,
        costPrice: 75,
        emoji: "🍱",
        inStock: true,
        enquiries: 14,
      },
    ],
  },
];

export const BUSINESS_PRESETS: BusinessPreset[] = RAW_BUSINESS_PRESETS.map((preset) => ({
  ...preset,
  sampleProducts: preset.sampleProducts.map((p) => ({
    ...p,
    imageUrl:
      p.imageUrl ||
      createProductArtworkDataUrl({
        productName: p.name,
        description: p.description,
        businessType: preset.label,
        emoji: p.emoji,
        price: p.price,
      }),
  })),
}));

export const LANGUAGE_LABELS: Record<
  string,
  {
    greeting: string;
    whatPromote: string;
    todaysPostReady: string;
    promote: string;
    orders: string;
    customers: string;
    home: string;
    askAi: string;
    spokenGreeting: string;
  }
> = {
  English: {
    greeting: "Good morning",
    whatPromote: "What should we promote today?",
    todaysPostReady: "Today's post is ready",
    promote: "Promote",
    orders: "Orders",
    customers: "Customers",
    home: "Home",
    askAi: "Ask AI",
    spokenGreeting: "Hello! Welcome to MarketMate AI. Let us help you grow your shop today.",
  },
  Hindi: {
    greeting: "नमस्ते",
    whatPromote: "आज क्या प्रमोट करें?",
    todaysPostReady: "आज की पोस्ट तैयार है",
    promote: "प्रमोट",
    orders: "ऑर्डर",
    customers: "ग्राहक",
    home: "होम",
    askAi: "AI से पूछें",
    spokenGreeting: "नमस्ते! मार्केटमेट में आपका स्वागत है। आइए आज आपकी दुकान के लिए पोस्ट बनाते हैं।",
  },
  Kannada: {
    greeting: "ಶುಭೋದಯ",
    whatPromote: "ಇಂದು ಏನು ಪ್ರಮೋಟ್ ಮಾಡೋಣ?",
    todaysPostReady: "ಇಂದಿನ ಪೋಸ್ಟ್ ಸಿದ್ಧವಾಗಿದೆ",
    promote: "ಪ್ರಮೋಟ್",
    orders: "ಆರ್ಡರ್ಸ್",
    customers: "ಗ್ರಾಹಕರು",
    home: "ಹೋಮ್",
    askAi: "AI ಕೇಳಿ",
    spokenGreeting: "ನಮಸ್ಕಾರ! ಮಾರ್ಕೆಟ್‌ಮೇಟ್‌ಗೆ ಸ್ವಾಗತ. ಇಂದು ನಿಮ್ಮ ಅಂಗಡಿಗಾಗಿ ಹೊಸ ಪೋಸ್ಟ್ ಮಾಡೋಣ.",
  },
  Tamil: {
    greeting: "வணக்கம்",
    whatPromote: "இன்று எதை விளம்பரப்படுத்தலாம்?",
    todaysPostReady: "இன்றைய பதிவு தயார்",
    promote: "விளம்பரம்",
    orders: "ஆர்டர்கள்",
    customers: "வாடிக்கையாளர்கள்",
    home: "முகப்பு",
    askAi: "AI கேள்",
    spokenGreeting: "வணக்கம்! மார்க்கெட்மேட் AI-க்கு வரவேற்கிறோம்.",
  },
  Telugu: {
    greeting: "నమస్కారం",
    whatPromote: "ఈరోజు ఏం ప్రమోట్ చేద్దాం?",
    todaysPostReady: "ఈరోజు పోస్ట్ సిద్ధంగా ఉంది",
    promote: "ప్రమోట్",
    orders: "ఆర్డర్లు",
    customers: "కస్టమర్లు",
    home: "హోమ్",
    askAi: "AI ని అడగండి",
    spokenGreeting: "నమస్కారం! మార్కెట్‌మేట్‌కు స్వాగతం.",
  },
  Marathi: {
    greeting: "नमस्कार",
    whatPromote: "आज काय प्रमोट करायचे?",
    todaysPostReady: "आजची पोस्ट तयार आहे",
    promote: "प्रमोट",
    orders: "ऑर्डर्स",
    customers: "ग्राहक",
    home: "होम",
    askAi: "AI ला विचारा",
    spokenGreeting: "नमस्कार! मार्केटमेटमध्ये आपले स्वागत आहे.",
  },
  Bengali: {
    greeting: "নমস্কার",
    whatPromote: "আজ কী প্রচার করব?",
    todaysPostReady: "আজকের পোস্ট তৈরি",
    promote: "প্রচার",
    orders: "অর্ডার",
    customers: "গ্রাহক",
    home: "হোম",
    askAi: "AI জিজ্ঞাসা",
    spokenGreeting: "নমস্কার! মার্কেটমেট এআই-তে স্বাগতম।",
  },
};
