"use client";

import { CheckCircle2, Circle, Clock } from "lucide-react";
import { ExecutionStep, sanitizeText } from "@/lib/api";

interface ProtocolStepperProps {
  steps: ExecutionStep[];
  checklistState: Record<string, boolean>;
  onToggleStep?: (stepKey: string) => void;
}

export function ProtocolStepper({
  steps,
  checklistState,
  onToggleStep,
}: ProtocolStepperProps) {
  const completedCount = steps.filter(
    (s) => checklistState[`step_${s.step_number}`]
  ).length;
  const pct = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

  return (
    <div className="animate-fade-up rounded-2xl border border-[#bfd1d9] bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-base font-semibold text-[#0e2229]">
          Phased Laboratory Execution Checklist
        </h3>
        <span className="w-fit rounded-full border border-[#bfd1d9] bg-[#e6eff3] px-3 py-1 text-xs font-semibold text-[#1b4d5c]">
          {completedCount} / {steps.length} Completed ({pct}%)
        </span>
      </div>

      <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-[#e6eff3]">
        <div
          className="h-full rounded-full bg-[#1b4d5c] transition-all duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="space-y-3">
        {steps.map((step) => {
          const key = `step_${step.step_number}`;
          const done = Boolean(checklistState[key]);
          return (
            <div
              key={key}
              className={`rounded-2xl border p-3.5 transition sm:p-4 ${
                done
                  ? "border-emerald-200 bg-emerald-50/50"
                  : "border-[#bfd1d9] bg-[#f3f7f9]/70"
              }`}
            >
              <div className="flex items-start gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => onToggleStep?.(key)}
                  disabled={!onToggleStep}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#1b4d5c] hover:bg-[#e6eff3] disabled:opacity-60"
                  aria-label={`Toggle step ${step.step_number}`}
                >
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <Circle className="h-5 w-5 text-[#78919b]" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#bfd1d9] bg-[#e6eff3] px-2.5 py-0.5 text-xs font-semibold text-[#1b4d5c]">
                      {sanitizeText(step.phase)}
                    </span>
                    <span className="text-sm font-semibold text-[#0e2229]">
                      Step {step.step_number}: {sanitizeText(step.title)}
                    </span>
                    {step.estimated_duration && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#546f7a] sm:ml-auto">
                        <Clock className="h-3.5 w-3.5" />
                        {sanitizeText(step.estimated_duration)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#3b5560]">
                    {sanitizeText(step.description)}
                  </p>
                  {step.critical_parameters.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {step.critical_parameters.map((param, idx) => (
                        <span
                          key={idx}
                          className="rounded-full border border-[#bfd1d9] bg-white px-2.5 py-0.5 text-xs text-[#2c4954]"
                        >
                          {sanitizeText(param)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
