"use client";

import { useState } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { AuthGate, useAuth } from "@/components/AuthProvider";
import { Sidebar } from "@/components/Sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-[#bfd1d9]/80 bg-white/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
            <Link href="/login" className="flex items-center gap-2.5">
              <img
                src="/logo.svg"
                alt="PHARMELYX Logo"
                className="h-9 w-9 shrink-0 rounded-xl bg-black object-contain p-0.5 ring-1 ring-[#bfd1d9]"
              />
              <div>
                <span className="font-display block text-base font-bold tracking-wider text-[#0e2229]">
                  PHARMELYX
                </span>
                <span className="hidden text-[11px] text-[#546f7a] sm:block">
                  Pharmacy Research &amp; Blueprint Studio
                </span>
              </div>
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#bfd1d9] bg-[#e6eff3] px-3 py-1 text-xs font-semibold text-[#1b4d5c]">
              <Lock className="h-3.5 w-3.5" />
              Protected Portal
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-5 sm:px-6 sm:py-8">
          <AuthGate>{children}</AuthGate>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimal Gemini-style top strip (menu lives in sidebar) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#bfd1d9]/70 bg-white/80 px-3.5 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-black p-0.5 ring-1 ring-[#bfd1d9] transition duration-200 hover:scale-105 hover:ring-2 hover:ring-[#1b4d5c] active:scale-95 md:hidden"
              aria-label={mobileOpen ? "Close sidebar" : "Open sidebar"}
              title={mobileOpen ? "Close sidebar" : "Open sidebar"}
            >
              <img
                src="/logo.svg"
                alt="Toggle Sidebar"
                className="h-full w-full object-contain"
              />
            </button>
            <Link
              href="/"
              className="font-display text-base font-bold tracking-wider text-[#0e2229] md:hidden"
            >
              PHARMELYX
            </Link>
            <span className="hidden text-xs font-semibold text-[#46606b] md:inline-block">
              <span className="font-display text-sm font-bold tracking-wider text-[#0e2229]">
                PHARMELYX
              </span>{" "}
              • Research &amp; Blueprint Studio
            </span>
          </div>

          <span className="rounded-full border border-[#bfd1d9] bg-[#eef5f8] px-3 py-1 text-[11px] font-semibold text-[#1b4d5c]">
            {user.role.toUpperCase()} Workspace
          </span>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-3.5 py-5 sm:px-6 sm:py-8">
          <AuthGate>{children}</AuthGate>
        </main>
      </div>
    </div>
  );
}
