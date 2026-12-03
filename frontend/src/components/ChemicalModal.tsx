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
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-end justify-end bg-[#0e2229]/45 backdrop-blur-xs sm:items-stretch"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up sm:animate-slide-right flex max-h-[90vh] w-full flex-col rounded-t-3xl border-t border-[#bfd1d9] bg-white shadow-2xl sm:h-full sm:max-h-none sm:max-w-md sm:rounded-none sm:border-l sm:border-t-0"
      >
        <div className="flex items-center justify-between border-b border-[#bfd1d9] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2">
            <FlaskConical className="h-5 w-5 shrink-0 text-[#1b4d5c]" />
            <h3 className="truncate text-base font-semibold text-[#0e2229] sm:text-lg">
              {sanitizeText(material.name)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#546f7a] hover:bg-[#e6eff3]"
            aria-label="Close chemical drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4 text-sm sm:p-6">
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#bfd1d9] bg-[#f3f7f9] p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-[#546f7a]">Role</p>
              <p className="font-semibold text-[#0e2229]">{material.role}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#546f7a]">Grade</p>
              <p className="font-semibold text-[#0e2229]">
                {sanitizeText(material.grade) || "Not specified"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#546f7a]">Molecular Formula</p>
              <p className="font-mono font-semibold text-[#0e2229]">
                {sanitizeText(material.molecular_formula) || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#546f7a]">Molecular Weight</p>
              <p className="font-mono font-semibold text-[#0e2229]">
                {material.molecular_weight ? `${sanitizeText(material.molecular_weight)} g/mol` : "—"}
              </p>
            </div>
          </div>

          {material.canonical_smiles && (
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#546f7a]">
                Canonical SMILES
              </p>
              <div className="break-all rounded-2xl border border-[#bfd1d9] bg-[#f3f7f9] p-3 font-mono text-xs text-[#0e2229]">
                {sanitizeText(material.canonical_smiles)}
              </div>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#546f7a]">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              GHS Hazard Classifications
            </div>
            {material.ghs_hazards.length > 0 ? (
              <ul className="space-y-1.5">
                {material.ghs_hazards.map((hazard, i) => (
                  <li
                    key={i}
                    className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
                  >
                    {sanitizeText(hazard)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#546f7a]">
                No GHS hazard statements returned from PubChem. Always verify against vendor MSDS/SDS.
              </p>
            )}
          </div>

          {material.sds_url && (
            <a
              href={material.sds_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1b4d5c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#143b47]"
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
