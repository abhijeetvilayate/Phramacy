export interface SearchHistoryItem {
  id: string;
  query: string;
  domain: string;
  totalResults: number;
  timestamp: string;
}

const STORAGE_KEY = "pharmaproject_search_history";
export const HISTORY_UPDATED_EVENT = "pharmaproject-history-updated";

export function getSearchHistory(): SearchHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SearchHistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function addSearchHistoryItem(entry: {
  query: string;
  domain?: string;
  totalResults: number;
}): void {
  if (typeof window === "undefined") return;
  const trimmed = entry.query.trim();
  if (!trimmed) return;
  const domain = entry.domain || "";

  try {
    const current = getSearchHistory().filter(
      (item) =>
        !(
          item.query.toLowerCase() === trimmed.toLowerCase() &&
          (item.domain || "") === domain
        )
    );

    const next: SearchHistoryItem[] = [
      {
        id: `${trimmed.toLowerCase()}::${domain}`,
        query: trimmed,
        domain,
        totalResults: entry.totalResults,
        timestamp: new Date().toISOString(),
      },
      ...current,
    ].slice(0, 15);

    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(HISTORY_UPDATED_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function removeSearchHistoryItem(id: string): void {
  if (typeof window === "undefined") return;
  try {
    const next = getSearchHistory().filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(HISTORY_UPDATED_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function clearSearchHistory(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(HISTORY_UPDATED_EVENT));
  } catch {
    // Ignore storage errors
  }
}
