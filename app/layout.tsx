import "@wideset/react/styles";
import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { Inter } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { TooltipProvider } from "@/components/primitives";
import { Toaster } from "sonner";
import { clerkConfigured } from "@/lib/auth";
import { brandkinClerkLocalization } from "@/lib/clerk-appearance";
import "./globals.css";

/** Opens the sidebar before paint when it was left open, so the page does not jump on load. */
const SIDEBAR_SCRIPT = `try{if(localStorage.getItem("adkin.sidebar")==="open")document.documentElement.dataset.sidebar="open"}catch(e){}`;

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Adkin",
  description: "A curated library of B2B ads for Meta and LinkedIn.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const clerk = clerkConfigured();
  const frame = (
    <TooltipProvider>
      {children}
      <Toaster position="top-center" />
    </TooltipProvider>
  );
  return (
    <html lang="en" className={`${inter.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-ws-static-background font-sans text-ws-static-strong antialiased">
        {clerk ? <ClerkProvider localization={brandkinClerkLocalization}>{frame}</ClerkProvider> : frame}
      </body>
    </html>
  );
}
