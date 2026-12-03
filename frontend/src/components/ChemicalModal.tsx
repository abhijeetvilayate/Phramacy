"use client";

import { ExternalLink, FlaskConical, ShieldAlert, X } from "lucide-react";
import { MaterialItem, sanitizeText } from "@/lib/api";

interface ChemicalModalProps {
  material: MaterialItem | null;
  onClose: () => void;
}

export function ChemicalModal({ material, onClose }: ChemicalModalProps) {
  if (!material) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/40 backdrop-blur-xs sm:items-stretch">
      <div className="flex max-h-[90vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:h-full sm:max-h-none sm:max-w-md sm:rounded-none">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2">
            <FlaskConical className="h-5 w-5 shrink-0 text-teal-700" />
            <h3 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
              {sanitizeText(material.name)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close chemical drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4 text-sm sm:p-6">
          <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Role</p>
              <p className="font-semibold text-slate-900">{material.role}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Grade</p>
              <p className="font-semibold text-slate-900">
                {sanitizeText(material.grade) || "Not specified"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Molecular Formula</p>
              <p className="font-mono font-semibold text-slate-900">
                {sanitizeText(material.molecular_formula) || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Molecular Weight</p>
              <p className="font-mono font-semibold text-slate-900">
                {material.molecular_weight ? `${sanitizeText(material.molecular_weight)} g/mol` : "—"}
              </p>
            </div>
          </div>

          {material.canonical_smiles && (
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Canonical SMILES
              </p>
              <div className="break-all rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800">
                {sanitizeText(material.canonical_smiles)}
              </div>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              GHS Hazard Classifications
            </div>
            {material.ghs_hazards.length > 0 ? (
              <ul className="space-y-1.5">
                {material.ghs_hazards.map((hazard, i) => (
                  <li
                    key={i}
                    className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
                  >
                    {sanitizeText(hazard)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                No GHS hazard statements returned from PubChem. Always verify against vendor MSDS/SDS.
              </p>
            )}
          </div>

          {material.sds_url && (
            <a
              href={material.sds_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              View PubChem Safety &amp; Hazards (CID {material.pubchem_cid})
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
