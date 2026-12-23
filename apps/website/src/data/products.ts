export type PackagingType = "RGB Glass" | "PET Plastic" | "Pop Bottle";
export type BeverageBrand = "Coca-Cola" | "Sprite" | "Fanta" | "Ambo Wuha";

export interface ProductVariant {
  size: string;
  packaging: PackagingType;
  volume: string;
  crateBottles?: number;
  popular?: boolean;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: BeverageBrand;
  category: "Sparkling Soft Drink" | "Mineral Water" | "Flavored Soda";
  tagline: string;
  description: string;
  accentColor: string;
  accentBg: string;
  accentBorder: string;
  badgeBg: string;
  badgeText: string;
  sizes: string[];
  packagingTypes: PackagingType[];
  variants: ProductVariant[];
  featured?: boolean;
  servingSuggestion: string;
}

export const PRODUCTS: Product[] = [
  {
    id: "coca-cola-original",
    slug: "coca-cola-original",
    name: "Coca-Cola Original Taste",
    brand: "Coca-Cola",
    category: "Sparkling Soft Drink",
    tagline: "The world's favorite uplifting refreshment",
    description:
      "The timeless, world-renowned classic cola delivering delicious crisp carbonation and signature caramel taste. Distributed in returnable glass bottles and versatile PET formats.",
    accentColor: "#E5192D",
    accentBg: "bg-red-50",
    accentBorder: "border-red-200",
    badgeBg: "bg-red-600",
    badgeText: "text-white",
    sizes: ["350ml", "500ml", "1L", "1.5L", "2L"],
    packagingTypes: ["RGB Glass", "PET Plastic"],
    variants: [
      {
        size: "350ml",
        packaging: "RGB Glass",
        volume: "350 ml",
        crateBottles: 24,
        popular: true,
      },
      {
        size: "500ml",
        packaging: "PET Plastic",
        volume: "500 ml",
        popular: true,
      },
      { size: "1L", packaging: "PET Plastic", volume: "1000 ml" },
      { size: "1.5L", packaging: "PET Plastic", volume: "1500 ml" },
      { size: "2L", packaging: "PET Plastic", volume: "2000 ml" },
    ],
    featured: true,
    servingSuggestion:
      "Best enjoyed ice cold at 3°C with ice or fresh lemon slice.",
  },
  {
    id: "sprite-lemon-lime",
    slug: "sprite-lemon-lime",
    name: "Sprite Lemon-Lime",
    brand: "Sprite",
    category: "Sparkling Soft Drink",
    tagline: "Crisp, clean & intensely refreshing",
    description:
      "A deliciously crisp, crystal-clear lemon and lime sparkling drink that delivers an instant hit of total sensory refreshment. Zero caffeine, maximum zest.",
    accentColor: "#10B981",
    accentBg: "bg-emerald-50",
    accentBorder: "border-emerald-200",
    badgeBg: "bg-emerald-600",
    badgeText: "text-white",
    sizes: ["350ml", "500ml", "1L", "1.5L", "2L"],
    packagingTypes: ["RGB Glass", "PET Plastic"],
    variants: [
      {
        size: "350ml",
        packaging: "RGB Glass",
        volume: "350 ml",
        crateBottles: 24,
        popular: true,
      },
      {
        size: "500ml",
        packaging: "PET Plastic",
        volume: "500 ml",
        popular: true,
      },
      { size: "1L", packaging: "PET Plastic", volume: "1000 ml" },
      { size: "1.5L", packaging: "PET Plastic", volume: "1500 ml" },
      { size: "2L", packaging: "PET Plastic", volume: "2000 ml" },
    ],
    featured: true,
    servingSuggestion:
      "Serve ice-cold with fresh mint or crushed ice for peak thirst-quenching.",
  },
  {
    id: "fanta-orange",
    slug: "fanta-orange",
    name: "Fanta Orange",
    brand: "Fanta",
    category: "Flavored Soda",
    tagline: "Bright, bubbly & bursting with bold fruit flavor",
    description:
      "An energizing, vibrant fruit-flavored soda with tongue-tingling bubbles and juicy orange sweetness. The ultimate playful beverage for social gatherings and active afternoons.",
    accentColor: "#F97316",
    accentBg: "bg-orange-50",
    accentBorder: "border-orange-200",
    badgeBg: "bg-orange-500",
    badgeText: "text-white",
    sizes: ["350ml", "500ml", "1L", "1.5L", "2L"],
    packagingTypes: ["RGB Glass", "PET Plastic"],
    variants: [
      {
        size: "350ml",
        packaging: "RGB Glass",
        volume: "350 ml",
        crateBottles: 24,
        popular: true,
      },
      {
        size: "500ml",
        packaging: "PET Plastic",
        volume: "500 ml",
        popular: true,
      },
      { size: "1L", packaging: "PET Plastic", volume: "1000 ml" },
      { size: "1.5L", packaging: "PET Plastic", volume: "1500 ml" },
      { size: "2L", packaging: "PET Plastic", volume: "2000 ml" },
    ],
    featured: true,
    servingSuggestion: "Pour into a chilled glass over fresh citrus wedges.",
  },
  {
    id: "ambo-wuha-mineral",
    slug: "ambo-wuha-mineral",
    name: "Ambo Mineral Water",
    brand: "Ambo Wuha",
    category: "Mineral Water",
    tagline: "Ethiopia's naturally sparkling highland mineral water",
    description:
      "Sourced from the deep volcanic aquifers of the Ethiopian highlands, Ambo Wuha is naturally carbonated and enriched with essential revitalizing minerals and a clean, refreshing palate.",
    accentColor: "#06B6D4",
    accentBg: "bg-cyan-50",
    accentBorder: "border-cyan-200",
    badgeBg: "bg-cyan-600",
    badgeText: "text-white",
    sizes: ["500ml", "1L", "1.5L"],
    packagingTypes: ["RGB Glass", "PET Plastic"],
    variants: [
      {
        size: "500ml",
        packaging: "RGB Glass",
        volume: "500 ml",
        crateBottles: 24,
        popular: true,
      },
      { size: "1L", packaging: "RGB Glass", volume: "1000 ml" },
      {
        size: "1.5L",
        packaging: "PET Plastic",
        volume: "1500 ml",
        popular: true,
      },
    ],
    featured: true,
    servingSuggestion:
      "Chilled pure hydration with or after traditional Ethiopian meals.",
  },
  {
    id: "coca-cola-zero",
    slug: "coca-cola-zero",
    name: "Coca-Cola Zero Sugar",
    brand: "Coca-Cola",
    category: "Sparkling Soft Drink",
    tagline: "Great Coca-Cola taste with zero sugar & zero calories",
    description:
      "Delivers the legendary Coca-Cola taste profile and refreshing effervescence without any sugar or calories. Crafted for conscious consumers seeking full cola flavor.",
    accentColor: "#18181B",
    accentBg: "bg-slate-100",
    accentBorder: "border-slate-300",
    badgeBg: "bg-slate-900",
    badgeText: "text-white",
    sizes: ["350ml", "500ml"],
    packagingTypes: ["RGB Glass", "PET Plastic"],
    variants: [
      {
        size: "350ml",
        packaging: "RGB Glass",
        volume: "350 ml",
        crateBottles: 24,
      },
      {
        size: "500ml",
        packaging: "PET Plastic",
        volume: "500 ml",
        popular: true,
      },
    ],
    servingSuggestion:
      "Serve thoroughly chilled directly from bottle or highball glass.",
  },
];

export const BRAND_FILTERS: { label: string; value: BeverageBrand | "ALL" }[] =
  [
    { label: "All Beverages", value: "ALL" },
    { label: "Coca-Cola", value: "Coca-Cola" },
    { label: "Sprite", value: "Sprite" },
    { label: "Fanta", value: "Fanta" },
    { label: "Ambo Wuha", value: "Ambo Wuha" },
  ];

export const PACKAGING_SIZES_INFO = [
  {
    size: "350ml",
    format: "RGB Glass Bottle",
    category: "Individual & Dine-In",
    description:
      "The classic returnable glass bottle format, ideal for cafes, restaurants, hotels, and retail grab-and-go.",
    badge: "Eco Glass Return",
  },
  {
    size: "500ml",
    format: "PET On-The-Go",
    category: "Mobile & Everyday",
    description:
      "Portable, lightweight pop bottle format preferred for commuters, outdoor events, and direct retail sales.",
    badge: "Highest Velocity",
  },
  {
    size: "700ml / 1L",
    format: "PET & Glass Shared",
    category: "Dining & Sharing",
    description:
      "Substantial volume for lunch sharing, family dining, and hospitality table service.",
    badge: "Food Service",
  },
  {
    size: "1.5L / 2L",
    format: "PET Family Format",
    category: "Home & Large Gatherings",
    description:
      "Maximum value family containers engineered for household restocking, holiday celebrations, and large banquets.",
    badge: "Family Size",
  },
];
