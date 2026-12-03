import type { Metadata, Viewport } from "next";
import { AuthGate, AuthProvider } from "@/components/AuthProvider";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "PharmaProject Hub — Pharmacy Research & Project-Blueprint Platform",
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
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900 antialiased"
      >
        <AuthProvider>
          <Navbar />
          <main className="mx-auto max-w-6xl px-3.5 py-5 sm:px-6 sm:py-8">
            <AuthGate>{children}</AuthGate>
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
