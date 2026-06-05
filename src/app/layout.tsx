import type { Metadata } from "next";

import { RootFrame } from "@/components/layout/root-frame";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://aegiscloud.example"),
  title: {
    default: "AegisCloud OS",
    template: "%s | AegisCloud OS",
  },
  description:
    "AegisCloud OS is a managed control plane for cloud orchestration, AI observability, deployment health, and accountable autonomous optimization.",
  openGraph: {
    title: "AegisCloud OS",
    description:
      "Operator-grade cloud orchestration, AI observability, and autonomous optimization for serious product teams.",
    siteName: "AegisCloud OS",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <body className="antialiased">
        <TooltipProvider>
          <RootFrame>{children}</RootFrame>
          <Toaster />
        </TooltipProvider>
      </body>
    </html>
  );
}
