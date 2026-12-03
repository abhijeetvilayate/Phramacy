"use client";

import { AlertTriangle } from "lucide-react";
import { sanitizeText } from "@/lib/api";

interface SafetyBannerProps {
  disclaimer?: string;
}

const DEFAULT_DISCLAIMER =
  "Mandatory Laboratory & Regulatory Safety Notice: Extracted protocols are literature-derived educational summaries only. Researchers must verify all reagent concentrations, analytical parameters, and handling precautions against primary peer-reviewed publications and Material Safety Data Sheets (MSDS/SDS), and must obtain formal IAEC/CPCSEA, IRB, or institutional biosafety clearance prior to experimental execution.";

export function SafetyBanner({ disclaimer }: SafetyBannerProps) {
  return (
    <div className="rounded-2xl border border-amber-300/90 bg-amber-50/90 p-4 text-amber-950 shadow-xs">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div className="text-xs leading-relaxed sm:text-sm">
          <span className="font-semibold">Laboratory &amp; Regulatory Safety Notice: </span>
          {sanitizeText(disclaimer || DEFAULT_DISCLAIMER).replace(
            /^Mandatory Laboratory & Regulatory Safety Notice:\s*/i,
            ""
          )}
        </div>
      </div>
    </div>
  );
}
