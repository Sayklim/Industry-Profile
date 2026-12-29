import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Ethiopic, Noto_Serif_Ethiopic, Source_Serif_4 } from "next/font/google";
import { DialogHost } from "@/components/dialog";
import { Shell } from "@/components/shell";
import { AppProvider } from "@/lib/store";
import "./globals.css";

// Fonts are downloaded at build time and served from this site (no request to Google from visitors' browsers).
const inter = Inter({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-inter", display: "swap" });
const sansEth = Noto_Sans_Ethiopic({ subsets: ["ethiopic"], weight: ["400", "600"], variable: "--font-noto-sans-ethiopic", display: "swap" });
const serifEth = Noto_Serif_Ethiopic({ subsets: ["ethiopic"], weight: ["600"], variable: "--font-noto-serif-ethiopic", display: "swap" });
const serif = Source_Serif_4({ subsets: ["latin"], weight: ["600"], variable: "--font-source-serif", display: "swap" });

export const metadata: Metadata = {
  title: "የኢንዱስትሪ ማውጫ · Industry directory",
  description: "የአምራች ኢንዱስትሪዎችን መረጃ በአንድ ቦታ። Manufacturing industry information in one place.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="am" className={`${inter.variable} ${sansEth.variable} ${serifEth.variable} ${serif.variable}`} suppressHydrationWarning>
      <body>
        <AppProvider><DialogHost><Shell>{children}</Shell></DialogHost></AppProvider>
      </body>
    </html>
  );
}
