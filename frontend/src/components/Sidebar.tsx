"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  Check,
  ChevronDown,
  FolderKanban,
  History,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  DOMAIN_SELECTED_EVENT,
  OMNI_MODEL_OPTION,
  PHARMACY_DOMAIN_MODELS,
  dispatchDomainSelection,
} from "@/lib/domains";
import {
  HISTORY_UPDATED_EVENT,
  SearchHistoryItem,
  clearSearchHistory,
  getSearchHistory,
  removeSearchHistoryItem,
} from "@/lib/history";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [selectedDomain, setSelectedDomain] = useState("");

  useEffect(() => {
    const syncHistory = () => setHistory(getSearchHistory());
    syncHistory();
    window.addEventListener(HISTORY_UPDATED_EVENT, syncHistory);
    window.addEventListener("storage", syncHistory);

    const syncUrlDomain = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        setSelectedDomain(params.get("domain") || "");
      } catch {
        // Ignore URL parse errors
      }
    };
    const handleDomainEvent = (event: Event) => {
      const custom = event as CustomEvent<string>;
      setSelectedDomain(custom.detail || "");
    };

    syncUrlDomain();
    window.addEventListener("popstate", syncUrlDomain);
    window.addEventListener(DOMAIN_SELECTED_EVENT, handleDomainEvent);
    return () => {
      window.removeEventListener(HISTORY_UPDATED_EVENT, syncHistory);
      window.removeEventListener("storage", syncHistory);
      window.removeEventListener("popstate", syncUrlDomain);
      window.removeEventListener(DOMAIN_SELECTED_EVENT, handleDomainEvent);
    };
  }, []);

  if (!user) return null;

  const isExpanded = mobileOpen || !collapsed;

  const handleDomainSelect = (domainId: string) => {
    setSelectedDomain(domainId);
    dispatchDomainSelection(domainId);
    onCloseMobile();
    const target = domainId ? `/?domain=${encodeURIComponent(domainId)}` : "/";
    router.push(target);
  };

  const handleToggleModels = () => {
    if (!isExpanded) {
      onToggleCollapse();
      setModelsOpen(true);
      return;
    }
    setModelsOpen((prev) => !prev);
  };

  const handleLogout = async () => {
    onCloseMobile();
    await logout();
    router.replace("/login");
  };

  const handleHistoryClick = (item: SearchHistoryItem) => {
    onCloseMobile();
    const params = new URLSearchParams({ q: item.query });
    if (item.domain) params.set("domain", item.domain);
    router.push(`/search?${params.toString()}`);
  };

  const initials = (user.email || "U")
    .split("@")[0]
    .slice(0, 2)
    .toUpperCase();

  const sidebarBody = (
    <div className="flex h-full flex-col bg-[#e9f1f5] text-[#0e2229]">
      {/* Brand logo as sidebar open/close toggle */}
      <div
        className={`flex h-14 items-center border-b border-[#bfd1d9] px-3 ${
          isExpanded ? "justify-between" : "justify-center"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (mobileOpen) {
                onCloseMobile();
              } else {
                onToggleCollapse();
              }
            }}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-black p-0.5 ring-1 ring-[#bfd1d9] transition duration-200 hover:scale-105 hover:ring-2 hover:ring-[#1b4d5c] active:scale-95"
            aria-label={
              mobileOpen
                ? "Close sidebar"
                : collapsed
                ? "Expand sidebar"
                : "Collapse sidebar"
            }
            title={
              mobileOpen
                ? "Close sidebar"
                : collapsed
                ? "Expand sidebar"
                : "Collapse sidebar"
            }
          >
            <img
              src="/logo.svg"
              alt="Toggle Sidebar"
              className="h-full w-full object-contain"
            />
          </button>

          {isExpanded && (
            <Link
              href="/"
              onClick={onCloseMobile}
              className="font-display truncate text-base font-bold tracking-wider text-[#0e2229] transition hover:text-[#1b4d5c]"
            >
              PHARMELYX
            </Link>
          )}
        </div>
      </div>

      {/* Gemini-style "+ New Research" pill */}
      <div className="p-3">
        <Link
          href="/"
          onClick={() => {
            setSelectedDomain("");
            dispatchDomainSelection("");
            onCloseMobile();
          }}
          className={`flex items-center justify-center gap-2 rounded-full border border-[#bfd1d9] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1b4d5c] shadow-xs transition hover:border-[#1b4d5c] hover:bg-[#f3f7f9] ${
            !isExpanded ? "px-0" : ""
          }`}
          title="New Research Query"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {isExpanded && <span>New Research</span>}
        </Link>
      </div>

      {/* Navigation Menu */}
      <nav className="space-y-1 px-2.5">
        {isExpanded && (
          <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#546f7a]">
            Menu
          </div>
        )}

        {/* Domain Models expandable selector */}
        <div>
          <button
            type="button"
            onClick={handleToggleModels}
            title="Domain Models"
            aria-expanded={isExpanded ? modelsOpen : false}
            className={`flex w-full items-center justify-between rounded-full px-3 py-2.5 text-sm font-medium transition duration-200 ${
              pathname === "/"
                ? "bg-[#bfd1d9] font-semibold text-[#0e2229] shadow-2xs"
                : "text-[#324d58] hover:translate-x-0.5 hover:bg-[#dbe7ec] hover:text-[#0e2229]"
            } ${!isExpanded ? "justify-center px-0 hover:translate-x-0" : ""}`}
          >
            <span className="flex min-w-0 items-center gap-3">
              <Sparkles className="h-4 w-4 shrink-0 text-[#1b4d5c]" />
              {isExpanded && <span className="truncate">Domain Models</span>}
            </span>
            {isExpanded && (
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#1b4d5c] transition-transform duration-200 ${
                  modelsOpen ? "rotate-180" : ""
                }`}
              />
            )}
          </button>

          {isExpanded && modelsOpen && (
            <div className="animate-fade-up mt-1.5 space-y-1 border-l-2 border-[#bfd1d9] pl-2.5 ml-3.5">
              {[
                {
                  id: OMNI_MODEL_OPTION.id,
                  label: "All Models (Omni)",
                  icon: OMNI_MODEL_OPTION.icon,
                },
                ...PHARMACY_DOMAIN_MODELS.map((m) => ({
                  id: m.id,
                  label: m.title,
                  icon: m.icon,
                })),
              ].map((model) => {
                const ModelIcon = model.icon;
                const isSelected = selectedDomain === model.id;
                return (
                  <button
                    key={model.id || "omni"}
                    type="button"
                    onClick={() => handleDomainSelect(model.id)}
                    title={model.label}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition duration-150 ${
                      isSelected
                        ? "bg-white font-semibold text-[#0e2229] ring-1 ring-[#1b4d5c]/40 shadow-2xs"
                        : "text-[#324d58] hover:bg-[#dbe7ec] hover:text-[#0e2229]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ModelIcon className="h-3.5 w-3.5 shrink-0 text-[#1b4d5c]" />
                      <span className="truncate">{model.label}</span>
                    </span>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#1b4d5c]" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Thesis Dashboard */}
        <Link
          href="/dashboard"
          onClick={onCloseMobile}
          title="Thesis Dashboard"
          className={`flex items-center gap-3 rounded-full px-3 py-2.5 text-sm font-medium transition duration-200 ${
            pathname.startsWith("/dashboard")
              ? "bg-[#bfd1d9] font-semibold text-[#0e2229] shadow-2xs"
              : "text-[#324d58] hover:translate-x-0.5 hover:bg-[#dbe7ec] hover:text-[#0e2229]"
          } ${!isExpanded ? "justify-center px-0 hover:translate-x-0" : ""}`}
        >
          <FolderKanban className="h-4 w-4 shrink-0 text-[#1b4d5c]" />
          {isExpanded && <span className="truncate">Thesis Dashboard</span>}
        </Link>
      </nav>

      {/* Search History (just like Gemini recent chats) */}
      <div className="mt-5 flex min-h-0 flex-1 flex-col overflow-hidden px-2.5">
        {isExpanded ? (
          <>
            <div className="mb-1.5 flex items-center justify-between px-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#546f7a]">
                Recent Searches
              </span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => clearSearchHistory()}
                  className="text-[11px] font-semibold text-[#1b4d5c] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto pr-1">
              {history.length === 0 ? (
                <p className="px-2.5 py-2 text-xs text-[#607b86]">
                  Your literature searches will appear here.
                </p>
              ) : (
                history.map((item) => {
                  const model = PHARMACY_DOMAIN_MODELS.find(
                    (m) => m.id === item.domain
                  );
                  return (
                    <div
                      key={item.id}
                      className="group flex items-center gap-1 rounded-2xl pr-1 transition hover:bg-[#dbe7ec]"
                    >
                      <button
                        type="button"
                        onClick={() => handleHistoryClick(item)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 px-2.5 py-2 text-left"
                      >
                        <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4c6b77]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-medium text-[#0e2229]">
                            {item.query}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#546f7a]">
                            <span>{model ? model.shortTitle : "Omni-Pharma"}</span>
                            <span>•</span>
                            <span>{item.totalResults} papers</span>
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSearchHistoryItem(item.id)}
                        className="rounded-full p-1 text-[#607b86] opacity-70 hover:bg-[#bfd1d9] hover:text-[#0e2229] md:opacity-0 md:group-hover:opacity-100"
                        aria-label={`Remove ${item.query} from history`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center pt-2">
            <Link
              href="/search"
              title="Recent Searches"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#324d58] hover:bg-[#dbe7ec]"
            >
              <History className="h-4 w-4 text-[#1b4d5c]" />
            </Link>
          </div>
        )}
      </div>

      {/* Account Details & Sign Out Footer */}
      <div className="border-t border-[#bfd1d9] bg-[#e2edf2] p-3">
        {isExpanded ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1b4d5c] text-xs font-bold text-white">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#0e2229]">
                  {user.email}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[#46606b]">
                  <span className="rounded-full border border-[#bfd1d9] bg-white px-2 py-0.5 font-semibold uppercase text-[#1b4d5c]">
                    {user.role}
                  </span>
                  {user.institution && (
                    <span className="inline-flex items-center gap-0.5 truncate">
                      <Building2 className="h-2.5 w-2.5 shrink-0" />
                      {user.institution}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-full border border-[#bfd1d9] bg-white px-3 py-1.5 text-xs font-semibold text-[#1b4d5c] transition hover:bg-[#bfd1d9]/50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span
              title={`${user.email} (${user.role})`}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1b4d5c] text-xs font-bold text-white"
            >
              {initials}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#bfd1d9] bg-white text-[#1b4d5c] hover:bg-[#bfd1d9]/50"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent collapsible sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-[#bfd1d9] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:block ${
          collapsed ? "w-[68px]" : "w-72"
        }`}
      >
        {sidebarBody}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="animate-fade-in fixed inset-0 bg-[#0e2229]/45 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="animate-slide-left relative z-10 h-full w-72 max-w-[85vw] border-r border-[#bfd1d9] shadow-2xl">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
