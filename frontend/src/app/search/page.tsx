"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowUp, ChevronDown, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { PaperCard } from "@/components/PaperCard";
import { PaperResult, searchPapers } from "@/lib/api";
import { PHARMACY_DOMAIN_MODELS } from "@/lib/domains";
import { addSearchHistoryItem } from "@/lib/history";

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialQ = searchParams.get("q") || "";
  const initialDomain = searchParams.get("domain") || "";

  const [queryInput, setQueryInput] = useState(initialQ);
  const [domainInput, setDomainInput] = useState(initialDomain);
  const [results, setResults] = useState<PaperResult[]>([]);
  const [cached, setCached] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeModel = PHARMACY_DOMAIN_MODELS.find((m) => m.id === initialDomain);

  useEffect(() => {
    setQueryInput(initialQ);
    setDomainInput(initialDomain);

    if (!initialQ.trim()) {
      try {
        const raw = sessionStorage.getItem("pharmaproject_last_search");
        if (raw) {
          const saved = JSON.parse(raw) as {
            query?: string;
            domain?: string;
            cached?: boolean;
            results?: PaperResult[];
          };
          if (saved.query) {
            const params = new URLSearchParams({ q: saved.query });
            if (saved.domain) params.set("domain", saved.domain);
            setQueryInput(saved.query);
            setDomainInput(saved.domain || "");
            if (Array.isArray(saved.results)) {
              setResults(saved.results);
              setCached(Boolean(saved.cached));
            }
            router.replace(`/search?${params.toString()}`);
          }
        }
      } catch {
        // Ignore sessionStorage errors
      }
      return;
    }

    try {
      const raw = sessionStorage.getItem("pharmaproject_last_search");
      if (raw) {
        const saved = JSON.parse(raw) as {
          query?: string;
          domain?: string;
          cached?: boolean;
          results?: PaperResult[];
        };
        if (
          saved.query === initialQ &&
          (saved.domain || "") === initialDomain &&
          Array.isArray(saved.results) &&
          saved.results.length > 0
        ) {
          setResults(saved.results);
          setCached(true);
          setLoading(false);
          setError(null);
          return;
        }
      }
    } catch {
      // Ignore sessionStorage errors
    }

    let active = true;
    setLoading(true);
    setError(null);

    searchPapers(initialQ, initialDomain || undefined, 12)
      .then((res) => {
        if (!active) return;
        setResults(res.results);
        setCached(res.cached);
        addSearchHistoryItem({
          query: initialQ,
          domain: initialDomain,
          totalResults: res.results.length,
        });
        try {
          sessionStorage.setItem(
            "pharmaproject_last_search",
            JSON.stringify({
              query: initialQ,
              domain: initialDomain,
              cached: res.cached,
              results: res.results,
            })
          );
        } catch {
          // Ignore quota errors
        }
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialQ, initialDomain, router]);

  const handleRefresh = () => {
    if (!initialQ.trim()) return;
    try {
      sessionStorage.removeItem("pharmaproject_last_search");
    } catch {
      // Ignore sessionStorage errors
    }
    setLoading(true);
    setError(null);
    searchPapers(initialQ, initialDomain || undefined, 12, true)
      .then((res) => {
        setResults(res.results);
        setCached(res.cached);
        addSearchHistoryItem({
          query: initialQ,
          domain: initialDomain,
          totalResults: res.results.length,
        });
        try {
          sessionStorage.setItem(
            "pharmaproject_last_search",
            JSON.stringify({
              query: initialQ,
              domain: initialDomain,
              cached: res.cached,
              results: res.results,
            })
          );
        } catch {
          // Ignore quota errors
        }
      })
      .catch((err: Error) => {
        setError(err.message);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryInput.trim()) return;
    try {
      sessionStorage.removeItem("pharmaproject_last_search");
    } catch {
      // Ignore sessionStorage errors
    }
    const params = new URLSearchParams({ q: queryInput.trim() });
    if (domainInput) params.set("domain", domainInput);
    if (queryInput.trim() === initialQ && domainInput === initialDomain) {
      handleRefresh();
      return;
    }
    router.push(`/search?${params.toString()}`);
  };

  return (
    <div className="space-y-6">
      {/* Gemini-style search composer with Domain Model selector */}
      <form
        onSubmit={handleSearch}
        className="flex flex-col gap-2.5 rounded-3xl border border-[#bfd1d9] bg-white p-3.5 shadow-md shadow-[#bfd1d9]/25 focus-within:border-[#1b4d5c] focus-within:ring-2 focus-within:ring-[#bfd1d9] sm:flex-row sm:items-center sm:gap-2.5 sm:p-3"
      >
        <div className="relative flex-1">
          <Sparkles className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#1b4d5c] sm:top-3" />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Ask a pharmacy topic, formulation, or API..."
            className="min-h-[44px] w-full rounded-2xl bg-[#f3f7f9] py-2.5 pl-10 pr-4 text-base text-[#0e2229] placeholder:text-[#78919b] focus:bg-white focus:outline-none sm:text-sm"
          />
        </div>

        <div className="relative">
          <select
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            aria-label="Pharmacy Domain Model"
            className="min-h-[44px] w-full appearance-none rounded-full border border-[#bfd1d9] bg-[#eef5f8] py-2 pl-4 pr-8 text-sm font-semibold text-[#1b4d5c] focus:border-[#1b4d5c] focus:outline-none sm:w-auto"
          >
            <option value="">Omni-Pharma (All Models)</option>
            {PHARMACY_DOMAIN_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.shortTitle}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-[#1b4d5c]" />
        </div>

        <button
          type="submit"
          aria-label="Search literature"
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#1b4d5c] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#143b47] sm:w-auto"
        >
          <span>Search</span>
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>

      {initialQ && !loading && !error && (
        <div className="flex flex-col gap-2 text-xs text-[#46606b] sm:flex-row sm:items-center sm:justify-between">
          <span className="break-words">
            Showing <strong className="text-[#0e2229]">{results.length}</strong> deduplicated results for{" "}
            <strong className="text-[#0e2229]">&ldquo;{initialQ}&rdquo;</strong>
            {activeModel ? (
              <span className="ml-2 inline-flex rounded-full border border-[#bfd1d9] bg-[#e6eff3] px-2.5 py-0.5 font-semibold text-[#1b4d5c]">
                {activeModel.title}
              </span>
            ) : null}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-fit rounded-full border border-[#bfd1d9] bg-white px-2.5 py-0.5 font-medium text-[#2c4954]">
              {cached ? "Served from Cache" : "Live Multi-Source Aggregation"}
            </span>
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1 rounded-full border border-[#bfd1d9] bg-[#eef5f8] px-3 py-0.5 font-semibold text-[#1b4d5c] transition hover:bg-[#bfd1d9]"
            >
              <RefreshCw className="h-3 w-3" /> Refresh Live
            </button>
          </div>
        </div>
      )}

      {loading && (
        <div className="space-y-4">
          <div className="flex items-center justify-center gap-2 rounded-full border border-[#bfd1d9] bg-white px-4 py-2.5 text-xs font-medium text-[#1b4d5c] shadow-xs sm:w-fit sm:mx-auto">
            <Loader2 className="h-4 w-4 animate-spin text-[#1b4d5c]" />
            <span>Querying Europe PMC, OpenAlex &amp; PubMed in parallel...</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="rounded-2xl border border-[#bfd1d9] bg-white p-5 shadow-xs"
              >
                <div className="flex gap-2">
                  <div className="animate-shimmer h-5 w-20 rounded-full" />
                  <div className="animate-shimmer h-5 w-16 rounded-full" />
                </div>
                <div className="animate-shimmer mt-3 h-5 w-4/5 rounded-lg" />
                <div className="animate-shimmer mt-2 h-4 w-3/5 rounded-lg" />
                <div className="animate-shimmer mt-4 h-16 w-full rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0" />
          {error}
        </div>
      )}

      {!loading && !error && results.length === 0 && initialQ && (
        <div className="rounded-3xl border border-[#bfd1d9] bg-white p-10 text-center text-sm text-[#46606b]">
          No peer-reviewed papers matched this query. Try broadening your pharmaceutical terms or switching back to{" "}
          <strong>Omni-Pharma (All Models)</strong>.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {results.map((paper, idx) => (
          <PaperCard
            key={paper.doi || `${paper.title}-${idx}`}
            paper={paper}
            searchQuery={initialQ}
            searchDomain={initialDomain}
            index={idx}
          />
        ))}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#546f7a]">Loading search...</div>}>
      <SearchContent />
    </Suspense>
  );
}
