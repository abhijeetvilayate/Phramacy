"use client";

import Link from "next/link";
import { BookOpen, ExternalLink, FileText, Sparkles } from "lucide-react";
import { PaperResult, sanitizeText } from "@/lib/api";

interface PaperCardProps {
  paper: PaperResult;
  searchQuery?: string;
  searchDomain?: string;
}

export function PaperCard({ paper, searchQuery, searchDomain }: PaperCardProps) {
  const cleanTitle = sanitizeText(paper.title);
  const cleanAbstract = sanitizeText(paper.abstract);
  const encodedDoi = encodeURIComponent(paper.doi);
  const backParams = new URLSearchParams();
  if (searchQuery) backParams.set("q", searchQuery);
  if (searchDomain) backParams.set("domain", searchDomain);
  const projectHref = backParams.toString()
    ? `/project/${encodedDoi}?${backParams.toString()}`
    : `/project/${encodedDoi}`;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-300 hover:shadow-md sm:p-5">
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs sm:gap-2">
          {paper.sources.map((src) => (
            <span
              key={src}
              className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700"
            >
              {sanitizeText(src)}
            </span>
          ))}
          {paper.oa_pdf_url && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
              <FileText className="h-3 w-3" /> Open Access PDF
            </span>
          )}
          <span className="ml-auto font-medium text-slate-500">
            Citations: {paper.citation_count}
          </span>
        </div>

        <h3 className="text-base font-semibold leading-snug text-slate-900">
          {cleanTitle}
        </h3>

        <p className="mt-1.5 text-xs text-slate-500">
          {paper.authors.slice(0, 4).map(sanitizeText).join(", ")}
          {paper.authors.length > 4 ? " et al." : ""}
          {paper.journal ? ` • ${sanitizeText(paper.journal)}` : ""}
          {paper.publication_year ? ` (${paper.publication_year})` : ""}
        </p>

        {cleanAbstract ? (
          <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-slate-600">
            {cleanAbstract}
          </p>
        ) : (
          <p className="mt-3 text-sm italic text-slate-400">
            No abstract available from upstream repository.
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          {paper.doi ? (
            <span className="break-all font-mono">DOI: {sanitizeText(paper.doi)}</span>
          ) : (
            <span>No DOI indexed</span>
          )}
          {paper.oa_pdf_url && (
            <a
              href={paper.oa_pdf_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 font-medium text-teal-700 hover:underline"
            >
              PDF <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {paper.doi ? (
          <Link
            href={projectHref}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 sm:min-h-0 sm:w-auto"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Generate Project Blueprint
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
            <BookOpen className="h-3.5 w-3.5" /> DOI required for blueprint
          </span>
        )}
      </div>
    </article>
  );
}
