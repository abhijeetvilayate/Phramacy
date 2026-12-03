from __future__ import annotations

import re
from typing import Dict, List

from app.schemas.blueprint import PaperResult

_DOI_PREFIX_RE = re.compile(r"^https?://(dx\.)?doi\.org/", re.IGNORECASE)


def canonicalize_doi(raw_doi: Optional[str]) -> str:
    """Strip URL prefixes and normalize DOI casing/whitespace."""
    if not raw_doi:
        return ""
    cleaned = _DOI_PREFIX_RE.sub("", raw_doi.strip())
    cleaned = cleaned.removeprefix("doi:").strip()
    return cleaned.lower()


def _merge_paper_records(existing: PaperResult, incoming: PaperResult) -> PaperResult:
    """Merge overlapping metadata across Europe PMC, OpenAlex, and PubMed."""
    merged_sources = sorted(set(existing.sources + incoming.sources))
    merged_authors = existing.authors if len(existing.authors) >= len(incoming.authors) else incoming.authors
    merged_abstract = existing.abstract
    if incoming.abstract and (not merged_abstract or len(incoming.abstract) > len(merged_abstract)):
        merged_abstract = incoming.abstract

    return PaperResult(
        doi=existing.doi,
        pmid=existing.pmid or incoming.pmid,
        pmcid=existing.pmcid or incoming.pmcid,
        title=existing.title if len(existing.title) >= len(incoming.title) else incoming.title,
        authors=merged_authors,
        abstract=merged_abstract,
        journal=existing.journal or incoming.journal,
        publication_year=existing.publication_year or incoming.publication_year,
        citation_count=max(existing.citation_count, incoming.citation_count),
        oa_pdf_url=existing.oa_pdf_url or incoming.oa_pdf_url,
        sources=merged_sources,
        is_retracted=existing.is_retracted or incoming.is_retracted,
        relevance_score=max(existing.relevance_score, incoming.relevance_score),
    )


def deduplicate_and_rank(records: List[PaperResult], query: str) -> List[PaperResult]:
    """Deduplicate by canonical DOI, drop retracted works, and rank by relevance + citations."""
    by_doi: Dict[str, PaperResult] = {}
    fallback_records: List[PaperResult] = []
    seen_titles: set[str] = set()

    for record in records:
        if record.is_retracted:
            continue
        doi = canonicalize_doi(record.doi)
        if doi:
            normalized = record.model_copy(update={"doi": doi})
            if doi in by_doi:
                by_doi[doi] = _merge_paper_records(by_doi[doi], normalized)
            else:
                by_doi[doi] = normalized
        else:
            title_key = re.sub(r"\W+", "", record.title.lower())
            if title_key and title_key not in seen_titles:
                seen_titles.add(title_key)
                fallback_records.append(record)

    query_terms = [t for t in re.findall(r"\w+", query.lower()) if len(t) > 2]
    merged_list = list(by_doi.values()) + fallback_records

    for item in merged_list:
        haystack = f"{item.title} {item.abstract or ''}".lower()
        term_hits = sum(1 for term in query_terms if term in haystack)
        oa_bonus = 2.0 if (item.oa_pdf_url or item.pmcid) else 0.0
        multi_source_bonus = 1.5 * max(0, len(item.sources) - 1)
        citation_score = min(item.citation_count, 500) / 100.0
        item.relevance_score = round(term_hits * 3.0 + oa_bonus + multi_source_bonus + citation_score, 2)

    merged_list.sort(key=lambda r: (r.relevance_score, r.citation_count), reverse=True)
    return merged_list
