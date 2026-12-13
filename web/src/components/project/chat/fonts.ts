import { JetBrains_Mono } from "next/font/google";

/** Monospace face of the tool-call detail code blocks (12px / 500 in the reference). */
export const codeFont = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});
