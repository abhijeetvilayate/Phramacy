"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  ExternalLink,
  LogOut,
  Save,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ProtocolStepper } from "@/components/ProtocolStepper";
import { SafetyBanner } from "@/components/SafetyBanner";
import {
  UserProject,
  deleteProject,
  getDocxExportUrl,
  listProjects,
  sanitizeText,
  updateProject,
} from "@/lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [projects, setProjects] = useState<UserProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    listProjects()
      .then((list) => {
        if (!active) return;
        setProjects(list);
        const map: Record<string, string> = {};
        list.forEach((p) => {
          map[p.id] = p.custom_notes;
        });
        setNotesDraft(map);
      })
      .catch(() => {
        if (active) setProjects([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const handleToggleStep = async (project: UserProject, stepKey: string) => {
    const nextState = {
      ...project.checklist_state,
      [stepKey]: !project.checklist_state[stepKey],
    };
    const updated = await updateProject(project.id, { checklist_state: nextState });
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleSaveNotes = async (projectId: string) => {
    const updated = await updateProject(projectId, {
      custom_notes: notesDraft[projectId] || "",
    });
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleDelete = async (projectId: string) => {
    await deleteProject(projectId);
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
  };

  if (!user || loading) {
    return <div className="p-8 text-sm text-[#546f7a]">Loading workspace...</div>;
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 rounded-3xl border border-[#bfd1d9] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#e6eff3] text-[#1b4d5c]">
            <UserCheck className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-[#0e2229]">
              Saved Thesis Workspaces
            </h1>
            <p className="break-all text-xs text-[#546f7a]">
              {sanitizeText(user.email)} • {user.role.toUpperCase()}
              {user.institution ? ` • ${sanitizeText(user.institution)}` : ""}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full border border-[#bfd1d9] bg-[#f3f7f9] px-4 py-2 text-xs font-semibold text-[#1b4d5c] hover:bg-[#e6eff3] sm:min-h-0 sm:w-auto"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>

      <SafetyBanner />

      {projects.length === 0 ? (
        <div className="rounded-3xl border border-[#bfd1d9] bg-white p-8 text-center text-sm text-[#46606b] sm:p-10">
          No saved blueprints yet.{" "}
          <Link href="/search" className="font-semibold text-[#1b4d5c] underline">
            Search pharmacy literature
          </Link>{" "}
          and save a generated blueprint to track your lab execution steps.
        </div>
      ) : (
        <div className="space-y-5 sm:space-y-6">
          {projects.map((proj) => (
            <section
              key={proj.id}
              className="space-y-4 rounded-3xl border border-[#bfd1d9] bg-white p-4 shadow-sm shadow-[#bfd1d9]/20 sm:p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <span className="break-all font-mono text-xs text-[#546f7a]">
                    DOI: {sanitizeText(proj.doi)}
                  </span>
                  <h2 className="mt-1 text-base font-bold leading-snug text-[#0e2229] sm:text-lg">
                    {sanitizeText(proj.paper_title)}
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:flex sm:shrink-0 sm:flex-wrap">
                  <Link
                    href={`/project/${encodeURIComponent(proj.doi)}`}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-full border border-[#bfd1d9] bg-[#f3f7f9] px-3.5 py-1.5 text-xs font-semibold text-[#1b4d5c] hover:bg-[#e6eff3] sm:min-h-0"
                  >
                    Open Blueprint <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                  <a
                    href={getDocxExportUrl(proj.id)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-full bg-[#1b4d5c] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#143b47] sm:min-h-0"
                  >
                    <Download className="h-3.5 w-3.5" /> Export DOCX
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(proj.id)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-full border border-rose-200 px-3.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 sm:min-h-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#546f7a]">
                  Custom Reagent Quantities &amp; Lab Notes
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <textarea
                    rows={2}
                    value={notesDraft[proj.id] ?? ""}
                    onChange={(e) =>
                      setNotesDraft((prev) => ({
                        ...prev,
                        [proj.id]: e.target.value,
                      }))
                    }
                    placeholder="Record batch weights, HPLC retention times, or advisor feedback..."
                    className="flex-1 rounded-2xl border border-[#bfd1d9] bg-[#f3f7f9] p-2.5 text-base text-[#0e2229] focus:border-[#1b4d5c] focus:bg-white focus:outline-none sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveNotes(proj.id)}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-[#1b4d5c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143b47] sm:min-h-0"
                  >
                    <Save className="h-4 w-4" /> Save Notes
                  </button>
                </div>
              </div>

              <ProtocolStepper
                steps={proj.blueprint.execution_steps}
                checklistState={proj.checklist_state}
                onToggleStep={(key) => handleToggleStep(proj, key)}
              />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
