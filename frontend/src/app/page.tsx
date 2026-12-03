"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUp, ChevronDown, Sparkles } from "lucide-react";
import {
  DOMAIN_SELECTED_EVENT,
  PHARMACY_DOMAIN_MODELS,
  dispatchDomainSelection,
} from "@/lib/domains";

function HomeComposerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlDomain = searchParams.get("domain") || "";

  const [query, setQuery] = useState("");
  const [selectedDomain, setSelectedDomain] = useState<string>(urlDomain);

  useEffect(() => {
    setSelectedDomain(urlDomain);
  }, [urlDomain]);

  useEffect(() => {
    const handleDomainEvent = (event: Event) => {
      const custom = event as CustomEvent<string>;
      setSelectedDomain(custom.detail || "");
    };
    window.addEventListener(DOMAIN_SELECTED_EVENT, handleDomainEvent);
    return () => {
      window.removeEventListener(DOMAIN_SELECTED_EVENT, handleDomainEvent);
    };
  }, []);

  const activeModel = PHARMACY_DOMAIN_MODELS.find((m) => m.id === selectedDomain);
  const quickPrompts = activeModel
    ? activeModel.samplePrompts
    : [
        "curcumin solid lipid nanoparticles",
        "aloe vera face wash formulation",
        "ashwagandha withanolide HPTLC standardization",
        "molecular docking EGFR quinazoline synthesis",
      ];

  const handleDomainSelectChange = (nextDomain: string) => {
    setSelectedDomain(nextDomain);
    dispatchDomainSelection(nextDomain);
    router.replace(nextDomain ? `/?domain=${encodeURIComponent(nextDomain)}` : "/");
  };

  const runSearch = (searchText: string, domainId = selectedDomain) => {
    const trimmed = searchText.trim();
    if (!trimmed) return;
    const params = new URLSearchParams({ q: trimmed });
    if (domainId) params.set("domain", domainId);
    router.push(`/search?${params.toString()}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query, selectedDomain);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-9rem)] max-w-4xl flex-col justify-center py-6">
      <section className="w-full">
        <div className="animate-fade-up mx-auto max-w-3xl text-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#bfd1d9] bg-[#e6eff3] px-3.5 py-1 text-xs font-semibold text-[#1b4d5c] shadow-xs">
            <Sparkles className="animate-sparkle h-3.5 w-3.5" />
            <span>
              {activeModel
                ? `Active Model: ${activeModel.title}`
                : "Omni-Pharma • Europe PMC • OpenAlex • PubMed • PubChem"}
            </span>
          </div>

          <h1 className="mt-4 bg-gradient-to-r from-[#0e2229] via-[#1b4d5c] to-[#4c7d8f] bg-clip-text text-3xl font-bold tracking-tight text-transparent sm:text-5xl sm:leading-tight">
            What pharmacy project are we blueprinting?
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#46606b] sm:text-base">
            Pick a Pharmacy Domain Model inside the composer, ask for a formulation,
            molecule, or thesis topic, and generate structured laboratory blueprints.
          </p>
        </div>

        {/* Gemini Prompt Composer with ambient #bfd1d9 aura */}
        <div
          className="animate-fade-up relative mx-auto mt-7 max-w-3xl"
          style={{ animationDelay: "70ms" }}
        >
          <div
            aria-hidden="true"
            className="animate-aura pointer-events-none absolute -inset-1 rounded-[28px] bg-gradient-to-r from-[#bfd1d9]/70 via-[#9fc0ce]/45 to-[#bfd1d9]/70 blur-md"
          />
          <form
            onSubmit={handleSubmit}
            className="relative rounded-3xl border border-[#bfd1d9] bg-white p-3 shadow-lg shadow-[#bfd1d9]/30 transition duration-200 focus-within:border-[#1b4d5c] focus-within:ring-2 focus-within:ring-[#bfd1d9] sm:p-4"
          >
            <textarea
              rows={2}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  runSearch(query, selectedDomain);
                }
              }}
              placeholder={
                activeModel
                  ? `Ask ${activeModel.title} (e.g. "${activeModel.samplePrompts[0]}")...`
                  : 'Ask Omni-Pharma (e.g. "curcumin solid lipid nanoparticles" or "aloe vera face wash")...'
              }
              className="w-full resize-none bg-transparent px-2 py-1.5 text-base text-[#0e2229] placeholder:text-[#78919b] focus:outline-none"
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#e6eff3] pt-2.5">
              {/* Pharmacy Domain as Model Selector */}
              <div className="relative flex min-w-0 items-center">
                <Sparkles className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#1b4d5c]" />
                <select
                  value={selectedDomain}
                  onChange={(e) => handleDomainSelectChange(e.target.value)}
                  aria-label="Select Pharmacy Domain Model"
                  className="min-h-[38px] max-w-full appearance-none rounded-full border border-[#bfd1d9] bg-[#eef5f8] py-1.5 pl-8 pr-8 text-xs font-semibold text-[#1b4d5c] transition hover:bg-[#dfe9ee] focus:border-[#1b4d5c] focus:outline-none sm:text-sm"
                >
                  <option value="">Omni-Pharma (All Models)</option>
                  {PHARMACY_DOMAIN_MODELS.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.title}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#1b4d5c]" />
              </div>

              <button
                type="submit"
                disabled={!query.trim()}
                aria-label="Search literature"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1b4d5c] text-white shadow-sm transition duration-200 hover:scale-105 hover:bg-[#143b47] active:scale-95 disabled:cursor-not-allowed disabled:bg-[#bfd1d9] disabled:text-[#46606b] disabled:hover:scale-100"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
            </div>
          </form>
        </div>

        {/* Gemini-style quick prompt suggestion pills */}
        <div
          className="animate-fade-up mx-auto mt-5 flex max-w-3xl flex-wrap items-center justify-center gap-2"
          style={{ animationDelay: "130ms" }}
        >
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => {
                setQuery(prompt);
                runSearch(prompt, selectedDomain);
              }}
              className="rounded-full border border-[#bfd1d9] bg-white/90 px-3.5 py-1.5 text-xs font-medium text-[#2c4954] transition duration-200 hover:-translate-y-0.5 hover:border-[#1b4d5c] hover:bg-[#e6eff3] hover:text-[#0e2229] active:scale-95"
            >
              {prompt}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[calc(100vh-9rem)] max-w-4xl items-center justify-center">
          <div className="h-10 w-64 animate-pulse rounded-full bg-[#e6eff3]" />
        </div>
      }
    >
      <HomeComposerContent />
    </Suspense>
  );
}
