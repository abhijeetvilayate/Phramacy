"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FolderKanban, Lock, LogOut, Menu, Search, Sparkles, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const navLinkClass = (href: string) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return `inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
      active
        ? "bg-[#bfd1d9] text-[#0e2229] font-semibold"
        : "text-[#3b5560] hover:bg-[#e6eff3] hover:text-[#0e2229]"
    }`;
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    router.replace("/login");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#bfd1d9]/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          href={user ? "/" : "/login"}
          onClick={() => setMenuOpen(false)}
          className="flex items-center gap-2.5"
        >
          <img
            src="/logo.svg"
            alt="PHARMELYX Logo"
            className="h-10 w-10 shrink-0 rounded-xl bg-black object-contain p-0.5 ring-1 ring-[#bfd1d9]"
          />
          <div className="min-w-0">
            <span className="font-display block truncate text-base font-bold tracking-wider text-[#0e2229]">
              PHARMELYX
            </span>
            <span className="hidden truncate text-[11px] text-[#546f7a] sm:block">
              Gemini-Style Research &amp; Blueprint Studio
            </span>
          </div>
        </Link>

        {user ? (
          <>
            {/* Desktop navigation */}
            <nav className="hidden items-center gap-1.5 sm:flex md:gap-2">
              <Link href="/" className={navLinkClass("/")}>
                <Sparkles className="h-4 w-4" />
                Models
              </Link>
              <Link href="/search" className={navLinkClass("/search")}>
                <Search className="h-4 w-4" />
                Literature
              </Link>
              <Link
                href="/dashboard"
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  pathname.startsWith("/dashboard")
                    ? "bg-[#143b47] text-white"
                    : "bg-[#1b4d5c] text-white hover:bg-[#143b47]"
                }`}
              >
                <FolderKanban className="h-4 w-4" />
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#bfd1d9] bg-white px-3.5 py-1.5 text-sm font-medium text-[#3b5560] transition hover:bg-[#e6eff3] hover:text-[#0e2229]"
                title={user.email}
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </nav>

            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#bfd1d9] bg-[#eef5f8] text-[#1b4d5c] hover:bg-[#bfd1d9] sm:hidden"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#bfd1d9] bg-[#e6eff3] px-3 py-1 text-xs font-semibold text-[#1b4d5c]">
            <Lock className="h-3.5 w-3.5" />
            Protected Portal
          </span>
        )}
      </div>

      {/* Mobile dropdown navigation */}
      {user && menuOpen && (
        <nav className="border-t border-[#bfd1d9]/70 bg-white px-4 py-3 sm:hidden">
          <div className="flex flex-col gap-1.5">
            <div className="px-3 py-1 text-xs text-[#546f7a]">
              Signed in as <span className="font-semibold text-[#0e2229]">{user.email}</span>
            </div>
            <Link
              href="/"
              onClick={() => setMenuOpen(false)}
              className={navLinkClass("/")}
            >
              <Sparkles className="h-4 w-4" />
              Domain Models
            </Link>
            <Link
              href="/search"
              onClick={() => setMenuOpen(false)}
              className={navLinkClass("/search")}
            >
              <Search className="h-4 w-4" />
              Literature Search
            </Link>
            <Link
              href="/dashboard"
              onClick={() => setMenuOpen(false)}
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#1b4d5c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#143b47]"
            >
              <FolderKanban className="h-4 w-4" />
              Thesis Dashboard
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-full border border-[#bfd1d9] px-4 py-2.5 text-sm font-medium text-[#3b5560] hover:bg-[#e6eff3]"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
