import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: "Valiant AI Search Optimizer",
  description:
    "AI-native search visibility command center for Google, Maps, ChatGPT, Perplexity, Gemini, Claude, and AI Overviews.",
  applicationName: "Valiant AI Search Optimizer",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="font-sans">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
