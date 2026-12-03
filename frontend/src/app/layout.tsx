import type { Metadata, Viewport } from "next";
import { Bodoni_Moda } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { AuthProvider } from "@/components/AuthProvider";
import "./globals.css";

const vogueDisplay = Bodoni_Moda({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-vogue-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PHARMELYX — Pharmacy Research & Project-Blueprint Platform",
  description:
    "Live biomedical literature aggregation and structured pharmaceutical laboratory project blueprints.",
  icons: {
    icon: "/logo.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={vogueDisplay.variable} suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen overflow-x-hidden bg-[#f3f7f9] text-[#0e2229] antialiased"
      >
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
