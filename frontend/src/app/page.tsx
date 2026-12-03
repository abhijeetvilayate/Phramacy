"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Atom,
  BookOpenCheck,
  FileCheck2,
  FlaskConical,
  Leaf,
  Microscope,
  Search,
  Stethoscope,
} from "lucide-react";
import { SafetyBanner } from "@/components/SafetyBanner";

const PHARMACY_DOMAINS = [
  {
    id: "pharmaceutics",
    title: "Pharmaceutics & NDDS",
    subtitle: "Solid lipid nanoparticles, hydrogels, liposomal & sustained release systems",
    sampleQuery: "curcumin solid lipid nanoparticles",
    icon: FlaskConical,
  },
  {
    id: "pharmacology",
    title: "Pharmacology & Toxicology",
    subtitle: "In-vivo models, receptor assays, pharmacokinetics & safety profiling",
    sampleQuery: "metformin cardioprotective wistar rat",
    icon: Microscope,
  },
  {
    id: "chemistry",
    title: "Pharmaceutical Chemistry",
    subtitle: "CADD, molecular docking, synthesis & structure-activity relationships",
    sampleQuery: "molecular docking EGFR quinazoline synthesis",
    icon: Atom,
  },
  {
    id: "pharmacognosy",
    title: "Pharmacognosy",
    subtitle: "Herbal standardization, HPTLC fingerprinting & phytochemical extraction",
    sampleQuery: "ashwagandha withanolide HPTLC standardization",
    icon: Leaf,
  },
  {
    id: "clinical",
    title: "Clinical Pharmacy & Pharmacovigilance",
    subtitle: "ADR monitoring, drug utilization cohorts & therapeutic drug monitoring",
    sampleQuery: "pharmacovigilance adverse drug reaction cohort",
    icon: Stethoscope,
  },
  {
    id: "regulatory",
    title: "Regulatory Affairs",
    subtitle: "ICH stability guidelines, GMP validation, bioequivalence & dossier prep",
    sampleQuery: "ICH Q1A stability testing bioequivalence",
    icon: FileCheck2,
  },
];

export default function HomePage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedDomain, setSelectedDomain] = useState<string>("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    const params = new URLSearchParams({ q: trimmed });
    if (selectedDomain) params.set("domain", selectedDomain);
    router.push(`/search?${params.toString()}`);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:rounded-3xl sm:p-10">
        <div className="max-w-3xl space-y-3 sm:space-y-4">
          <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-semibold text-teal-800 sm:text-xs">
            <BookOpenCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Live Europe PMC • OpenAlex • PubMed • Unpaywall • PubChem</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Turn Peer-Reviewed Pharmacy Literature into Actionable Lab Blueprints
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            Search open biomedical repositories in real time, deduplicate DOIs, and
            extract structured reagents, analytical instruments, PubChem safety profiles,
            and IAEC/IRB regulatory checklists.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Search e.g. "curcumin solid lipid nanoparticles"...'
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-11 pr-4 text-base text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-700 focus:border-teal-600 focus:outline-none sm:text-sm"
          >
            <option value="">All Pharmacy Domains</option>
            {PHARMACY_DOMAINS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="min-h-[44px] w-full rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 sm:w-auto"
          >
            Search Literature
          </button>
        </form>
      </section>

      <section className="space-y-3 sm:space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Domain-Filtered Topic Explorer
          </h2>
          <span className="text-xs text-slate-500">
            Tap a discipline to launch a curated search
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PHARMACY_DOMAINS.map((domain) => {
            const Icon = domain.icon;
            return (
              <button
                key={domain.id}
                type="button"
                onClick={() =>
                  router.push(
                    `/search?q=${encodeURIComponent(domain.sampleQuery)}&domain=${domain.id}`
                  )
                }
                className="flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-teal-400 hover:shadow-md"
              >
                <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="text-base font-semibold text-slate-900">
                  {domain.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {domain.subtitle}
                </p>
                <span className="mt-4 text-xs font-medium text-teal-700">
                  Explore: &ldquo;{domain.sampleQuery}&rdquo; →
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <SafetyBanner />
    </div>
  );
}
