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

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-base font-semibold text-slate-900">
          Phased Laboratory Execution Checklist
        </h3>
        <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
          {completedCount} / {steps.length} Completed
        </span>
      </div>

      <div className="space-y-3">
        {steps.map((step) => {
          const key = `step_${step.step_number}`;
          const done = Boolean(checklistState[key]);
          return (
            <div
              key={key}
              className={`rounded-xl border p-3.5 transition sm:p-4 ${
                done
                  ? "border-emerald-200 bg-emerald-50/50"
                  : "border-slate-200 bg-slate-50/40"
              }`}
            >
              <div className="flex items-start gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => onToggleStep?.(key)}
                  disabled={!onToggleStep}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-teal-700 hover:bg-slate-100 disabled:opacity-60"
                  aria-label={`Toggle step ${step.step_number}`}
                >
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <Circle className="h-5 w-5 text-slate-400" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-teal-100 px-2 py-0.5 text-xs font-semibold text-teal-900">
                      {sanitizeText(step.phase)}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">
                      Step {step.step_number}: {sanitizeText(step.title)}
                    </span>
                    {step.estimated_duration && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 sm:ml-auto">
                        <Clock className="h-3.5 w-3.5" />
                        {sanitizeText(step.estimated_duration)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {sanitizeText(step.description)}
                  </p>
                  {step.critical_parameters.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {step.critical_parameters.map((param, idx) => (
                        <span
                          key={idx}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600"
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
