"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2, RefreshCw, Search } from "lucide-react";
import { PaperCard } from "@/components/PaperCard";
import { PaperResult, searchPapers } from "@/lib/api";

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

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSearch}
        className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:gap-3 sm:p-4"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400 sm:top-3" />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Search pharmacy topics, formulations, APIs..."
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-4 text-base focus:border-teal-600 focus:bg-white focus:outline-none sm:text-sm"
          />
        </div>
        <select
          value={domainInput}
          onChange={(e) => setDomainInput(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-700 sm:text-sm"
        >
          <option value="">All Domains</option>
          <option value="pharmaceutics">Pharmaceutics &amp; NDDS</option>
          <option value="pharmacology">Pharmacology &amp; Toxicology</option>
          <option value="chemistry">Pharmaceutical Chemistry</option>
          <option value="pharmacognosy">Pharmacognosy</option>
          <option value="clinical">Clinical Pharmacy</option>
          <option value="regulatory">Regulatory Affairs</option>
        </select>
        <button
          type="submit"
          className="min-h-[44px] w-full rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 sm:w-auto"
        >
          Search
        </button>
      </form>

      {initialQ && !loading && !error && (
        <div className="flex flex-col gap-1.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span className="break-words">
            Showing <strong>{results.length}</strong> deduplicated results for{" "}
            <strong>&ldquo;{initialQ}&rdquo;</strong>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-fit rounded-full bg-slate-100 px-2.5 py-0.5 font-medium">
              {cached ? "Served from Cache" : "Live Multi-Source Aggregation"}
            </span>
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3 w-3" /> Refresh Live
            </button>
          </div>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
          Querying Europe PMC, OpenAlex &amp; PubMed in parallel...
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0" />
          {error}
        </div>
      )}

      {!loading && !error && results.length === 0 && initialQ && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No peer-reviewed papers matched this query. Try broadening your pharmaceutical terms.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {results.map((paper, idx) => (
          <PaperCard
            key={paper.doi || `${paper.title}-${idx}`}
            paper={paper}
            searchQuery={initialQ}
            searchDomain={initialDomain}
          />
        ))}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading search...</div>}>
      <SearchContent />
    </Suspense>
  );
}
