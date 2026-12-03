"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FolderKanban, Lock, LogOut, Menu, Search, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const navLinkClass = (href: string) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
      active
        ? "bg-teal-50 text-teal-800"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    router.replace("/login");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          href={user ? "/" : "/login"}
          onClick={() => setMenuOpen(false)}
          className="flex items-center gap-2.5"
        >
          <img
            src="/logo.svg"
            alt="PharmaProject Hub Logo"
            className="h-10 w-10 shrink-0 rounded-xl bg-black object-contain p-0.5"
          />
          <div className="min-w-0">
            <span className="block truncate text-sm font-bold tracking-tight text-slate-900">
              PharmaProject Hub
            </span>
            <span className="hidden truncate text-[11px] text-slate-500 sm:block">
              Research &amp; Blueprint Platform
            </span>
          </div>
        </Link>

        {user ? (
          <>
            {/* Desktop navigation */}
            <nav className="hidden items-center gap-2 sm:flex md:gap-3">
              <Link href="/" className={navLinkClass("/")}>
                Domains
              </Link>
              <Link href="/search" className={navLinkClass("/search")}>
                <Search className="h-4 w-4" />
                Literature
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
              >
                <FolderKanban className="h-4 w-4" />
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 sm:hidden"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            <Lock className="h-3.5 w-3.5 text-teal-700" />
            Protected Portal
          </span>
        )}
      </div>

      {/* Mobile dropdown navigation */}
      {user && menuOpen && (
        <nav className="border-t border-slate-200 bg-white px-4 py-3 sm:hidden">
          <div className="flex flex-col gap-1.5">
            <div className="px-3 py-1 text-xs text-slate-500">
              Signed in as <span className="font-semibold text-slate-800">{user.email}</span>
            </div>
            <Link
              href="/"
              onClick={() => setMenuOpen(false)}
              className={navLinkClass("/")}
            >
              Domains Explorer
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
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <FolderKanban className="h-4 w-4" />
              Thesis Dashboard
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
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
