import DOMPurify from "dompurify";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

export function sanitizeText(value: string | null | undefined): string {
  if (!value) return "";
  if (typeof window === "undefined") {
    return value.replace(/<[^>]*>?/gm, "");
  }
  return DOMPurify.sanitize(value, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
}

export interface PaperResult {
  doi: string;
  pmid?: string | null;
  pmcid?: string | null;
  title: string;
  authors: string[];
  abstract?: string | null;
  journal?: string | null;
  publication_year?: number | null;
  citation_count: number;
  oa_pdf_url?: string | null;
  sources: string[];
  is_retracted: boolean;
  relevance_score: number;
}

export interface SearchResponse {
  query: string;
  domain?: string | null;
  cached: boolean;
  total_results: number;
  results: PaperResult[];
}

export interface MaterialItem {
  name: string;
  role: "API" | "Excipient" | "Solvent" | "Reagent" | "Polymer" | "Other";
  grade?: string | null;
  quantity_or_concentration?: string | null;
  molecular_formula?: string | null;
  molecular_weight?: string | null;
  canonical_smiles?: string | null;
  pubchem_cid?: number | null;
  ghs_hazards: string[];
  sds_url?: string | null;
}

export interface ExecutionStep {
  phase: string;
  step_number: number;
  title: string;
  description: string;
  estimated_duration?: string | null;
  critical_parameters: string[];
}

export interface EthicsFlag {
  committee: "IAEC/CPCSEA" | "IRB" | "Biosafety";
  required: boolean;
  trigger_reason: string;
  checklist_item: string;
}

export interface BlueprintData {
  doi: string;
  title: string;
  source_text_origin: "fulltext_xml" | "abstract_fallback";
  objective: string;
  methodology_summary: string;
  key_outcomes: string;
  materials: MaterialItem[];
  instruments: string[];
  biological_models: string[];
  execution_steps: ExecutionStep[];
  research_gaps: string[];
  ethics_flags: EthicsFlag[];
  safety_disclaimer: string;
  prompt_version: string;
}

export interface BlueprintResponse {
  id: string;
  doi: string;
  cached: boolean;
  created_at: string;
  paper: PaperResult;
  blueprint: BlueprintData;
}

export interface UserProfile {
  id: string;
  email: string;
  role: "student" | "faculty";
  institution: string;
  created_at: string;
}

export interface UserProject {
  id: string;
  user_id: string;
  blueprint_id: string;
  doi: string;
  paper_title: string;
  custom_notes: string;
  checklist_state: Record<string, boolean>;
  export_history: Array<{ format: string; exported_at: string }>;
  blueprint: BlueprintData;
  created_at: string;
  updated_at: string;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    ...(init?.body ? { "Content-Type": "application/json" } : {}),
    ...((init?.headers as Record<string, string> | undefined) || {}),
  };
  const resp = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers,
  });
  if (!resp.ok) {
    const errBody = await resp.json().catch(() => ({}));
    throw new Error(errBody.detail || `Request failed (${resp.status})`);
  }
  if (resp.status === 204) {
    return undefined as T;
  }
  return (await resp.json()) as T;
}

export function searchPapers(
  query: string,
  domain?: string,
  limit = 12,
  refresh = false
): Promise<SearchResponse> {
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  if (domain) params.set("domain", domain);
  if (refresh) params.set("refresh", "true");
  return apiFetch<SearchResponse>(`/api/v1/search?${params.toString()}`);
}

export function generateBlueprint(
  doi: string,
  forceRefresh = false,
  captchaToken?: string
): Promise<BlueprintResponse> {
  return apiFetch<BlueprintResponse>("/api/v1/blueprint/generate", {
    method: "POST",
    body: JSON.stringify({
      doi,
      force_refresh: forceRefresh,
      captcha_token: captchaToken,
    }),
  });
}

export function getCachedBlueprint(doi: string): Promise<BlueprintResponse> {
  return apiFetch<BlueprintResponse>(`/api/v1/blueprint/${encodeURIComponent(doi)}`);
}

export function streamBlueprint(
  doi: string,
  onStage: (payload: { step: number; message: string }) => void,
  onComplete: (payload: BlueprintResponse) => void,
  onError: (detail: string) => void
): () => void {
  const url = `${API_BASE_URL}/api/v1/blueprint/stream/${encodeURIComponent(doi)}`;
  const source = new EventSource(url, { withCredentials: true });

  source.addEventListener("stage", (event) => {
    const data = JSON.parse((event as MessageEvent).data);
    onStage(data);
  });

  source.addEventListener("complete", (event) => {
    const data = JSON.parse((event as MessageEvent).data) as BlueprintResponse;
    source.close();
    onComplete(data);
  });

  source.addEventListener("error", (event) => {
    try {
      const data = JSON.parse((event as MessageEvent).data);
      onError(data.detail || "Blueprint generation failed.");
    } catch {
      onError("Connection to blueprint stream lost.");
    }
    source.close();
  });

  return () => source.close();
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  const signal =
    typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
      ? AbortSignal.timeout(6000)
      : undefined;
  const res = await apiFetch<{
    authenticated: boolean;
    user: UserProfile | null;
  }>("/api/v1/auth/session", { signal });
  return res.authenticated ? res.user : null;
}

export function loginUser(email: string, password: string): Promise<UserProfile> {
  return apiFetch<UserProfile>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function registerUser(payload: {
  email: string;
  password: string;
  role: "student" | "faculty";
  institution: string;
  registration_key: string;
}): Promise<UserProfile> {
  return apiFetch<UserProfile>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function logoutUser(): Promise<{ status: string }> {
  return apiFetch<{ status: string }>("/api/v1/auth/logout", {
    method: "POST",
  });
}

export function changePassword(payload: {
  email: string;
  current_password: string;
  new_password: string;
}): Promise<{ status: string; message: string }> {
  return apiFetch<{ status: string; message: string }>(
    "/api/v1/auth/change-password",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function listProjects(): Promise<UserProject[]> {
  return apiFetch<UserProject[]>("/api/v1/projects");
}

export function saveProject(payload: {
  blueprint_id: string;
  custom_notes?: string;
  checklist_state?: Record<string, boolean>;
}): Promise<UserProject> {
  return apiFetch<UserProject>("/api/v1/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProject(
  projectId: string,
  payload: {
    custom_notes?: string;
    checklist_state?: Record<string, boolean>;
  }
): Promise<UserProject> {
  return apiFetch<UserProject>(`/api/v1/projects/${projectId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteProject(projectId: string): Promise<void> {
  return apiFetch<void>(`/api/v1/projects/${projectId}`, {
    method: "DELETE",
  });
}

export function getDocxExportUrl(projectId: string): string {
  return `${API_BASE_URL}/api/v1/projects/${projectId}/export/docx`;
}
