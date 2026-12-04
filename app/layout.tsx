import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { GeistSerif } from "geist/font/serif";
import { ClerkProvider } from "@clerk/nextjs";
import { TooltipProvider } from "@/components/primitives";
import { Toaster } from "sonner";
import { clerkConfigured } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Brandkin",
  description: "A curated library of B2B ads for Meta and LinkedIn.",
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
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} ${GeistSerif.variable}`}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        {clerk ? <ClerkProvider>{frame}</ClerkProvider> : frame}
      </body>
    </html>
  );
}
