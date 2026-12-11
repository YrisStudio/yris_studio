import { Barlow_Condensed } from "next/font/google";

// Police condensée des titres de l'univers Airsoft (voir .theme-airsoft dans globals.css).
export const tactical = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-tactical",
  display: "swap",
});
