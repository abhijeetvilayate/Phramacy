"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookmarkPlus,
  Check,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { ChemicalModal } from "@/components/ChemicalModal";
import { ProtocolStepper } from "@/components/ProtocolStepper";
import { RequirementsTab } from "@/components/RequirementsTab";
import { SafetyBanner } from "@/components/SafetyBanner";
import {
  BlueprintResponse,
  MaterialItem,
  generateBlueprint,
  sanitizeText,
  saveProject,
  streamBlueprint,
} from "@/lib/api";

function ProjectBlueprintContent({ doi }: { doi: string }) {
  const searchParams = useSearchParams();
  const [backHref, setBackHref] = useState(() => {
    const q = searchParams.get("q");
    const d = searchParams.get("domain");
    if (q) {
      const p = new URLSearchParams({ q });
      if (d) p.set("domain", d);
      return `/search?${p.toString()}`;
    }
    return "/search";
  });

  useEffect(() => {
    const q = searchParams.get("q");
    const d = searchParams.get("domain");
    if (q) {
      const p = new URLSearchParams({ q });
      if (d) p.set("domain", d);
      setBackHref(`/search?${p.toString()}`);
      return;
    }
    try {
      const raw = sessionStorage.getItem("pharmaproject_last_search");
      if (raw) {
        const saved = JSON.parse(raw) as { query?: string; domain?: string };
        if (saved.query) {
          const p = new URLSearchParams({ q: saved.query });
          if (saved.domain) p.set("domain", saved.domain);
          setBackHref(`/search?${p.toString()}`);
        }
      }
    } catch {
      // Ignore sessionStorage errors
    }
  }, [searchParams]);

  const [data, setData] = useState<BlueprintResponse | null>(null);
  const [stageMsg, setStageMsg] = useState("Connecting to blueprint pipeline...");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"summary" | "requirements" | "protocol">("summary");
  const [selectedMaterial, setSelectedMaterial] = useState<MaterialItem | null>(null);
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const closeStream = streamBlueprint(
      doi,
      (stage) => setStageMsg(stage.message),
      (resp) => {
        setData(resp);
        setLoading(false);
      },
      (errDetail) => {
        setError(errDetail);
        setLoading(false);
      }
    );
    return () => closeStream();
  }, [doi]);

  const handleRegenerate = async () => {
    setLoading(true);
    setError(null);
    setStageMsg("Regenerating blueprint with live Gemini extraction & PubChem enrichment...");
    try {
      const resp = await generateBlueprint(doi, true);
      setData(resp);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToDashboard = async () => {
    if (!data) return;
    setSaving(true);
    setSaveError(null);
    try {
      await saveProject({
        blueprint_id: data.id,
        checklist_state: checklistState,
      });
      setSavedSuccess(true);
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleExportMarkdown = () => {
    if (!data) return;
    const bp = data.blueprint;
    const lines = [
      `# Project Blueprint: ${bp.title}`,
      `DOI: ${bp.doi}`,
      "",
      `> ${bp.safety_disclaimer}`,
      "",
      "## Objective",
      bp.objective,
      "",
      "## Methodology Summary",
      bp.methodology_summary,
      "",
      "## Key Outcomes",
      bp.key_outcomes,
      "",
      "## Materials",
      ...bp.materials.map(
        (m) =>
          `- **${m.name}** (${m.role}) ${m.molecular_formula ? `| ${m.molecular_formula}` : ""} ${
            m.molecular_weight ? `| ${m.molecular_weight} g/mol` : ""
          }`
      ),
      "",
      "## Instruments",
      ...bp.instruments.map((inst) => `- ${inst}`),
      "",
      "## Execution Steps",
      ...bp.execution_steps.map(
        (s) => `${s.step_number}. **[${s.phase}] ${s.title}**: ${s.description}`
      ),
      "",
      "## Research Gaps",
      ...bp.research_gaps.map((g) => `- ${g}`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `blueprint_${bp.doi.replace(/\//g, "_")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <Link
          href={backHref}
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#bfd1d9] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1b4d5c] transition hover:bg-[#e6eff3]"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" /> Back to Literature Search
        </Link>
        <span className="break-all font-mono text-xs text-[#546f7a]">
          DOI: {sanitizeText(doi)}
        </span>
      </div>

      <SafetyBanner disclaimer={data?.blueprint.safety_disclaimer} />

      {loading && (
        <div className="animate-fade-up relative overflow-hidden rounded-3xl border border-[#bfd1d9] bg-white p-8 text-center shadow-md shadow-[#bfd1d9]/25 sm:p-12">
          <div className="animate-shimmer mx-auto mb-5 h-1.5 w-48 rounded-full" />
          <div className="mx-auto flex max-w-md flex-col items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6eff3] text-[#1b4d5c]">
              <Loader2 className="h-6 w-6 animate-spin" />
            </span>
            <p className="text-sm font-semibold text-[#0e2229]">{stageMsg}</p>
            <p className="text-xs text-[#546f7a]">
              Tier 2 extraction fetches Europe PMC full-text XML (Materials &amp; Methods)
              and enriches chemicals via PubChem PUG REST.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
              <div className="min-w-0">
                <p className="font-semibold">Blueprint Generation Halted</p>
                <p className="mt-1 break-words">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRegenerate}
              className="inline-flex min-h-[38px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 sm:min-h-0 sm:w-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        </div>
      )}

      {data && !loading && (
        <>
          <section className="rounded-3xl border border-[#bfd1d9] bg-white p-4 shadow-md shadow-[#bfd1d9]/25 sm:p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full border border-[#bfd1d9] bg-[#e6eff3] px-2.5 py-0.5 font-semibold text-[#1b4d5c]">
                {data.cached ? "Retrieved from Cache" : "Newly Generated"}
              </span>
              <span className="rounded-full border border-[#bfd1d9] bg-[#f3f7f9] px-2.5 py-0.5 font-medium text-[#3b5560]">
                Source:{" "}
                {data.blueprint.source_text_origin === "fulltext_xml"
                  ? "Europe PMC Full-Text XML"
                  : "Abstract Fallback"}
              </span>
              {data.paper.oa_pdf_url && (
                <a
                  href={data.paper.oa_pdf_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#1b4d5c] hover:underline"
                >
                  Open-Access PDF <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <h1 className="mt-3 text-xl font-bold leading-snug text-[#0e2229] sm:text-2xl">
              {sanitizeText(data.blueprint.title)}
            </h1>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
              <button
                type="button"
                onClick={handleSaveToDashboard}
                disabled={saving}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-[#1b4d5c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143b47] disabled:opacity-60 sm:min-h-0"
              >
                {savedSuccess ? (
                  <>
                    <Check className="h-4 w-4" /> Saved to Dashboard
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="h-4 w-4" /> Save to Thesis Dashboard
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#bfd1d9] bg-[#f3f7f9] px-4 py-2 text-xs font-semibold text-[#1b4d5c] hover:bg-[#e6eff3] sm:min-h-0"
              >
                <Download className="h-4 w-4" /> Export Markdown
              </button>
              <button
                type="button"
                onClick={handleRegenerate}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#bfd1d9] bg-white px-4 py-2 text-xs font-semibold text-[#3b5560] hover:bg-[#e6eff3] sm:min-h-0"
              >
                <RefreshCw className="h-4 w-4" /> Regenerate
              </button>
            </div>

            {saveError && (
              <p className="mt-2 text-xs text-rose-700">
                {saveError}{" "}
                <Link href="/dashboard" className="font-semibold underline">
                  Sign in on Dashboard
                </Link>
              </p>
            )}
          </section>

          <div className="-mx-3.5 flex gap-1 overflow-x-auto whitespace-nowrap border-b border-[#bfd1d9] px-3.5 sm:mx-0 sm:gap-2 sm:px-0">
            {(
              [
                { id: "summary", label: "Structured Summary & Gaps" },
                { id: "requirements", label: "Materials, Instruments & Ethics" },
                { id: "protocol", label: "Execution Protocol" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition sm:px-4 ${
                  activeTab === tab.id
                    ? "border-[#1b4d5c] text-[#1b4d5c]"
                    : "border-transparent text-[#546f7a] hover:text-[#0e2229]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "summary" && (
            <div className="animate-fade-up grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-[#bfd1d9] bg-white p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-[#1b4d5c]">
                  1. Objective
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#3b5560]">
                  {sanitizeText(data.blueprint.objective)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#bfd1d9] bg-white p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-[#1b4d5c]">
                  2. Formulation / Study Methodology
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#3b5560]">
                  {sanitizeText(data.blueprint.methodology_summary)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#bfd1d9] bg-white p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-[#1b4d5c]">
                  3. Key Outcomes
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#3b5560]">
                  {sanitizeText(data.blueprint.key_outcomes)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#bfd1d9] bg-white p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-[#1b4d5c]">
                  4. Research Gaps (Thesis Starting Points)
                </h2>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[#3b5560]">
                  {data.blueprint.research_gaps.map((gap, i) => (
                    <li key={i}>{sanitizeText(gap)}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === "requirements" && (
            <RequirementsTab
              blueprint={data.blueprint}
              onSelectMaterial={setSelectedMaterial}
            />
          )}

          {activeTab === "protocol" && (
            <ProtocolStepper
              steps={data.blueprint.execution_steps}
              checklistState={checklistState}
              onToggleStep={(key) =>
                setChecklistState((prev) => ({ ...prev, [key]: !prev[key] }))
              }
            />
          )}
        </>
      )}

      <ChemicalModal
        material={selectedMaterial}
        onClose={() => setSelectedMaterial(null)}
      />
    </div>
  );
}

export default function ProjectBlueprintPage({
  params,
}: {
  params: Promise<{ doi: string }>;
}) {
  const resolvedParams = use(params);
  const doi = decodeURIComponent(resolvedParams.doi);
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading blueprint workspace...</div>}>
      <ProjectBlueprintContent doi={doi} />
    </Suspense>
  );
}
