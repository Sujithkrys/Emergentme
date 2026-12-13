// Shell-only demo data (account placeholder, credit packs).
// Kept here so the shared mock-data/types files stay untouched.

export const ACCOUNT = {
  workspace: "Your workspace",
  email: "you@example.com",
  role: "Owner • 1 member",
  initials: "Y",
  plan: "Standard",
  credits: "0.00",
} as const;

export interface CreditPack {
  credits: number;
  price: string;
}

export const CURRENCY = "$";
/** Price of one credit in CURRENCY units (used for the custom amount box). */
export const PRICE_PER_CREDIT = 0.2;

export const CREDIT_PACKS: CreditPack[] = [
  { credits: 100, price: "$20" },
  { credits: 250, price: "$50" },
  { credits: 500, price: "$100" },
  { credits: 1250, price: "$250" },
  { credits: 2500, price: "$500" },
  { credits: 5000, price: "$1,000" },
];

export const LANGUAGES = ["English", "Español", "Français", "Deutsch", "日本語"] as const;

/** Window event other areas can dispatch to open the Purchase Credits modal. */
export const BUY_CREDITS_EVENT = "mintframe:buy-credits";

export function openBuyCredits() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(BUY_CREDITS_EVENT));
}
