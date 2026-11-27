import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-cormorant",
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Weave — Fashion Idea & Moodboard Studio",
  description:
    "Turn outfit ideas, sketches, and inspiration photos into wearable looks and ready-to-share fashion moodboards.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${cormorant.variable} ${jakarta.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-luxury-ivory text-luxury-espresso font-sans min-h-screen antialiased selection:bg-luxury-burgundy selection:text-luxury-card"
      >
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
