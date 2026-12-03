"use client";

import { Beaker, Cpu, Info, ShieldCheck } from "lucide-react";
import { BlueprintData, MaterialItem, sanitizeText } from "@/lib/api";

interface RequirementsTabProps {
  blueprint: BlueprintData;
  onSelectMaterial: (mat: MaterialItem) => void;
}

export function RequirementsTab({
  blueprint,
  onSelectMaterial,
}: RequirementsTabProps) {
  return (
    <div className="space-y-6">
      {blueprint.ethics_flags.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-rose-900">
            <ShieldCheck className="h-5 w-5 text-rose-700" />
            Mandatory Regulatory &amp; Ethics Clearances
          </div>
          <div className="space-y-2.5">
            {blueprint.ethics_flags.map((flag, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-rose-200 bg-white p-3.5 text-xs"
              >
                <div className="font-semibold text-rose-800">
                  [{flag.committee}] {sanitizeText(flag.trigger_reason)}
                </div>
                <p className="mt-1 text-slate-700">
                  {sanitizeText(flag.checklist_item)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Beaker className="h-5 w-5 shrink-0 text-teal-700" />
            <h3 className="text-base font-semibold text-slate-900">
              APIs, Excipients, Solvents &amp; Reagents
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Tap any chemical to inspect PubChem properties &amp; GHS hazards
          </span>
        </div>

        {/* Mobile card view */}
        <div className="space-y-3 md:hidden">
          {blueprint.materials.map((mat, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  {sanitizeText(mat.name)}
                </span>
                <span className="shrink-0 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                  {mat.role}
                </span>
              </div>
              <div className="mt-2 space-y-1 text-xs text-slate-600">
                <div>
                  <span className="font-medium text-slate-500">Grade / Qty: </span>
                  {[mat.grade, mat.quantity_or_concentration]
                    .filter(Boolean)
                    .map(sanitizeText)
                    .join(" • ") || "Not specified"}
                </div>
                <div>
                  <span className="font-medium text-slate-500">Formula &amp; MW: </span>
                  <span className="font-mono text-slate-800">
                    {mat.molecular_formula
                      ? `${sanitizeText(mat.molecular_formula)} (${sanitizeText(mat.molecular_weight)})`
                      : "—"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectMaterial(mat)}
                className="mt-3 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50"
              >
                <Info className="h-3.5 w-3.5" /> Inspect PubChem &amp; SDS
              </button>
            </div>
          ))}
        </div>

        {/* Desktop table view */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="pb-2 pr-4">Material</th>
                <th className="pb-2 pr-4">Role</th>
                <th className="pb-2 pr-4">Grade / Qty</th>
                <th className="pb-2 pr-4">Formula &amp; MW</th>
                <th className="pb-2">PubChem / SDS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {blueprint.materials.map((mat, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-medium text-slate-900">
                    {sanitizeText(mat.name)}
                  </td>
                  <td className="py-3 pr-4">
                    <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                      {mat.role}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600">
                    {[mat.grade, mat.quantity_or_concentration]
                      .filter(Boolean)
                      .map(sanitizeText)
                      .join(" • ") || "Not specified"}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-700">
                    {mat.molecular_formula
                      ? `${sanitizeText(mat.molecular_formula)} (${sanitizeText(mat.molecular_weight)})`
                      : "—"}
                  </td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => onSelectMaterial(mat)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50"
                    >
                      <Info className="h-3.5 w-3.5" /> Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
            <Cpu className="h-4 w-4 text-teal-700" />
            Analytical &amp; Formulation Instruments
          </div>
          {blueprint.instruments.length > 0 ? (
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              {blueprint.instruments.map((inst, i) => (
                <li key={i}>{sanitizeText(inst)}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No instruments explicitly listed.</p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 font-semibold text-slate-900">Biological Models</div>
          {blueprint.biological_models.length > 0 ? (
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              {blueprint.biological_models.map((model, i) => (
                <li key={i}>{sanitizeText(model)}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              In-vitro / physicochemical formulation study (no animal or human models detected).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
