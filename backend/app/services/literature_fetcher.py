from __future__ import annotations

import asyncio
import logging
import re
from typing import Dict, List, Optional

import defusedxml.ElementTree as ET
import httpx

from app.core.config import get_settings
from app.core.http_client import get_shared_http_client
from app.core.security import NCBI_SEMAPHORE
from app.schemas.blueprint import PaperResult
from app.services.deduplicator import canonicalize_doi, deduplicate_and_rank
from app.services.oa_resolver import enrich_oa_links

settings = get_settings()
logger = logging.getLogger(__name__)

PHARMACY_DOMAIN_FILTERS: Dict[str, str] = {
    "pharmaceutics": "pharmaceutics OR nanoparticle OR hydrogel OR drug delivery OR formulation",
    "pharmacology": "pharmacology OR toxicology OR pharmacokinetics OR in vivo OR receptor",
    "chemistry": "medicinal chemistry OR molecular docking OR synthesis OR SAR OR QSAR",
    "pharmacognosy": "pharmacognosy OR herbal OR phytochemistry OR alkaloid OR standardization",
    "clinical": "clinical pharmacy OR pharmacovigilance OR adverse drug reaction OR cohort",
    "regulatory": "regulatory affairs OR ICH guidelines OR GMP OR bioequivalence OR FDA",
}


def normalize_pharmacy_query(query: str, domain: Optional[str] = None) -> str:
    """Normalize search query and optionally scope it to a pharmaceutical discipline."""
    cleaned = re.sub(r"\s+", " ", query.strip())
    if domain and domain.lower() in PHARMACY_DOMAIN_FILTERS:
        domain_key = domain.lower()
        return f"({cleaned}) AND ({PHARMACY_DOMAIN_FILTERS[domain_key]})"
    return cleaned


def _extract_epmc_pdf_url(item: dict) -> Optional[str]:
    full_texts = ((item.get("fullTextUrlList") or {}).get("fullTextUrl")) or []
    for ft in full_texts:
        if ft.get("documentStyle") == "pdf" and ft.get("url"):
            return ft["url"]
    if item.get("pmcid"):
        return f"https://europepmc.org/articles/{item['pmcid']}?pdf=render"
    return None


async def fetch_europe_pmc(
    client: httpx.AsyncClient,
    query: str,
    limit: int = 12,
    headers: Optional[Dict[str, str]] = None,
) -> List[PaperResult]:
    """Query Europe PMC REST API with retries and lite fallback on EBI timeouts."""
    url = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"
    attempts = [
        {"query": query, "format": "json", "resultType": "core", "synonym": "true", "pageSize": limit},
        {"query": query, "format": "json", "resultType": "lite", "synonym": "true", "pageSize": limit},
    ]

    for idx, params in enumerate(attempts):
        try:
            resp = await client.get(url, params=params, headers=headers, timeout=10.0 if idx == 0 else 12.0)
            if resp.status_code != 200:
                logger.warning("Europe PMC returned status %s (attempt %s): %s", resp.status_code, idx + 1, resp.text[:200])
                if resp.status_code in (429, 500, 502, 503, 504) and idx == 0:
                    await asyncio.sleep(1.0)
                    continue
                return []
            data = resp.json()
            raw_results = ((data.get("resultList") or {}).get("result")) or []
            papers: List[PaperResult] = []
            for item in raw_results:
                title = (item.get("title") or "").strip()
                if not title:
                    continue
                authors_raw = ((item.get("authorList") or {}).get("author")) or []
                authors = [
                    a.get("fullName") or f"{a.get('firstName', '')} {a.get('lastName', '')}".strip()
                    for a in authors_raw
                    if a.get("fullName") or a.get("lastName")
                ]
                if not authors and item.get("authorString"):
                    authors = [a.strip() for a in item["authorString"].split(",") if a.strip()]
                pub_year = None
                if item.get("pubYear") and str(item["pubYear"]).isdigit():
                    pub_year = int(item["pubYear"])
                papers.append(
                    PaperResult(
                        doi=canonicalize_doi(item.get("doi")),
                        pmid=item.get("pmid"),
                        pmcid=item.get("pmcid"),
                        title=re.sub(r"<[^>]+>", "", title),
                        authors=authors[:12],
                        abstract=re.sub(r"<[^>]+>", "", item.get("abstractText") or "") or None,
                        journal=item.get("journalTitle") or ((item.get("journalInfo") or {}).get("journal") or {}).get("title"),
                        publication_year=pub_year,
                        citation_count=int(item.get("citedByCount") or 0),
                        oa_pdf_url=_extract_epmc_pdf_url(item),
                        sources=["Europe PMC"],
                    )
                )
            return papers
        except Exception as exc:
            logger.warning("Europe PMC request failed (attempt %s): %r", idx + 1, exc)
            if idx == 0:
                await asyncio.sleep(0.8)
                continue
    return []


def _reconstruct_openalex_abstract(inverted_index: Optional[dict]) -> Optional[str]:
    if not inverted_index or not isinstance(inverted_index, dict):
        return None
    positions: Dict[int, str] = {}
    for word, idxs in inverted_index.items():
        if isinstance(idxs, list):
            for pos in idxs:
                positions[pos] = word
    if not positions:
        return None
    return " ".join(positions[i] for i in sorted(positions.keys()))


async def fetch_openalex(
    client: httpx.AsyncClient,
    query: str,
    limit: int = 12,
    headers: Optional[Dict[str, str]] = None,
) -> List[PaperResult]:
    """Query OpenAlex Works API and automatically filter out retracted works."""
    url = "https://api.openalex.org/works"
    base_params = {
        "search": query,
        "filter": "is_retracted:false",
        "per-page": limit,
    }
    param_variants = []
    if settings.openalex_api_key:
        param_variants.append({**base_params, "api_key": settings.openalex_api_key})
    if settings.unpaywall_email:
        param_variants.append({**base_params, "mailto": settings.unpaywall_email})
    else:
        param_variants.append(base_params)

    for idx, params in enumerate(param_variants):
        try:
            resp = await client.get(url, params=params, headers=headers, timeout=15.0)
            if resp.status_code != 200:
                logger.warning("OpenAlex returned status %s (attempt %s): %s", resp.status_code, idx + 1, resp.text[:200])
                if resp.status_code in (401, 403, 429, 500, 502, 503) and idx + 1 < len(param_variants):
                    continue
                return []
            data = resp.json()
            papers: List[PaperResult] = []
            for work in data.get("results") or []:
                if work.get("is_retracted"):
                    continue
                title = (work.get("display_name") or work.get("title") or "").strip()
                if not title:
                    continue
                authors = [
                    ((auth.get("author") or {}).get("display_name") or "").strip()
                    for auth in (work.get("authorships") or [])
                ]
                authors = [a for a in authors if a][:12]
                oa = work.get("open_access") or {}
                best_loc = work.get("best_oa_location") or {}
                pdf_url = best_loc.get("pdf_url") or oa.get("oa_url")
                journal = (((work.get("primary_location") or {}).get("source") or {}).get("display_name"))
                ids = work.get("ids") or {}
                pmid_raw = ids.get("pmid") or ""
                pmid = pmid_raw.rstrip("/").split("/")[-1] if pmid_raw else None
                papers.append(
                    PaperResult(
                        doi=canonicalize_doi(work.get("doi")),
                        pmid=pmid,
                        pmcid=None,
                        title=title,
                        authors=authors,
                        abstract=_reconstruct_openalex_abstract(work.get("abstract_inverted_index")),
                        journal=journal,
                        publication_year=work.get("publication_year"),
                        citation_count=int(work.get("cited_by_count") or 0),
                        oa_pdf_url=pdf_url,
                        sources=["OpenAlex"],
                        is_retracted=bool(work.get("is_retracted", False)),
                    )
                )
            return papers
        except Exception as exc:
            logger.warning("OpenAlex request failed (attempt %s): %r", idx + 1, exc)
    return []


async def fetch_pubmed(
    client: httpx.AsyncClient,
    query: str,
    limit: int = 12,
    headers: Optional[Dict[str, str]] = None,
) -> List[PaperResult]:
    """Query PubMed E-utilities (esearch -> efetch) throttled by NCBI_SEMAPHORE(8)."""
    esearch_url = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi"
    efetch_url = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi"

    esearch_params = {
        "db": "pubmed",
        "term": query,
        "retmode": "json",
        "retmax": limit,
        "sort": "relevance",
    }
    if settings.ncbi_api_key:
        esearch_params["api_key"] = settings.ncbi_api_key

    try:
        async with NCBI_SEMAPHORE:
            search_resp = await client.get(esearch_url, params=esearch_params, headers=headers, timeout=12.0)
        if search_resp.status_code != 200:
            return []
        id_list = ((search_resp.json().get("esearchresult") or {}).get("idlist")) or []
        if not id_list:
            return []

        efetch_params = {
            "db": "pubmed",
            "id": ",".join(id_list),
            "retmode": "xml",
        }
        if settings.ncbi_api_key:
            efetch_params["api_key"] = settings.ncbi_api_key

        async with NCBI_SEMAPHORE:
            fetch_resp = await client.get(efetch_url, params=efetch_params, headers=headers, timeout=15.0)
        if fetch_resp.status_code != 200:
            return []

        root = ET.fromstring(fetch_resp.text)
        papers: List[PaperResult] = []
        for article in root.findall(".//PubmedArticle"):
            pmid = article.findtext(".//MedlineCitation/PMID")
            title_el = article.find(".//Article/ArticleTitle")
            title = "".join(title_el.itertext()).strip() if title_el is not None else ""
            if not title:
                continue

            abstract_parts = [
                "".join(ab.itertext()).strip()
                for ab in article.findall(".//Article/Abstract/AbstractText")
            ]
            abstract = " ".join(p for p in abstract_parts if p) or None

            authors: List[str] = []
            for author in article.findall(".//Article/AuthorList/Author"):
                fore = author.findtext("ForeName") or ""
                last = author.findtext("LastName") or ""
                full = f"{fore} {last}".strip()
                if full:
                    authors.append(full)

            doi = ""
            pmcid = None
            for aid in article.findall(".//PubmedData/ArticleIdList/ArticleId"):
                id_type = aid.attrib.get("IdType")
                if id_type == "doi" and aid.text:
                    doi = canonicalize_doi(aid.text)
                elif id_type == "pmc" and aid.text:
                    pmcid = aid.text.strip()

            year_str = article.findtext(".//Article/Journal/JournalIssue/PubDate/Year")
            pub_year = int(year_str) if year_str and year_str.isdigit() else None
            journal = article.findtext(".//Article/Journal/Title")

            papers.append(
                PaperResult(
                    doi=doi,
                    pmid=pmid,
                    pmcid=pmcid,
                    title=title,
                    authors=authors[:12],
                    abstract=abstract,
                    journal=journal,
                    publication_year=pub_year,
                    citation_count=0,
                    oa_pdf_url=f"https://europepmc.org/articles/{pmcid}?pdf=render" if pmcid else None,
                    sources=["PubMed"],
                )
            )
        return papers
    except Exception:
        return []


async def search_literature(query: str, domain: Optional[str] = None, limit: int = 12) -> List[PaperResult]:
    """Execute Stage 1 parallel search and Stage 2 deduplication + Unpaywall OA resolution."""
    normalized_query = normalize_pharmacy_query(query, domain)
    contact = f"mailto:{settings.unpaywall_email}" if settings.unpaywall_email else "Academic Research Platform"
    headers = {
        "User-Agent": f"PHARMELYX/1.0 ({contact})",
        "Accept": "application/json",
    }
    client = get_shared_http_client()
    epmc_res, openalex_res, pubmed_res = await asyncio.gather(
        fetch_europe_pmc(client, normalized_query, limit=limit, headers=headers),
        fetch_openalex(client, normalized_query, limit=limit, headers=headers),
        fetch_pubmed(client, normalized_query, limit=limit, headers=headers),
        return_exceptions=True,
    )
    combined: List[PaperResult] = []
    for res in (epmc_res, openalex_res, pubmed_res):
        if isinstance(res, list):
            combined.extend(res)

    deduped = deduplicate_and_rank(combined, query)
    enriched = await enrich_oa_links(client, deduped)
    return enriched
