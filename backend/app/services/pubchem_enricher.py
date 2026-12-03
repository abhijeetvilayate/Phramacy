from __future__ import annotations

import asyncio
import hashlib
from typing import List
from urllib.parse import quote

import httpx

from app.core.config import get_settings
from app.core.database import cache_client
from app.core.http_client import get_shared_http_client
from app.core.security import PUBCHEM_SEMAPHORE
from app.schemas.blueprint import MaterialItem

settings = get_settings()


async def _lookup_single_material(client: httpx.AsyncClient, item: MaterialItem) -> MaterialItem:
    """Query PubChem PUG REST (with 7-day cache) for formula, weight, SMILES, and GHS hazards."""
    cleaned_name = item.name.strip()
    if not cleaned_name:
        return item

    name_digest = hashlib.sha256(cleaned_name.lower().encode("utf-8")).hexdigest()
    cache_key = f"pubchem:v1:{name_digest}"
    cached = await cache_client.get_json(cache_key)
    if cached is not None:
        return item.model_copy(
            update={
                "pubchem_cid": cached.get("pubchem_cid"),
                "molecular_formula": cached.get("molecular_formula"),
                "molecular_weight": cached.get("molecular_weight"),
                "canonical_smiles": cached.get("canonical_smiles"),
                "ghs_hazards": cached.get("ghs_hazards") or [],
                "sds_url": cached.get("sds_url"),
            }
        )

    encoded_name = quote(cleaned_name, safe="")
    prop_url = (
        f"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/{encoded_name}"
        "/property/MolecularFormula,MolecularWeight,CanonicalSMILES/JSON"
    )
    try:
        async with PUBCHEM_SEMAPHORE:
            resp = await client.get(prop_url, timeout=8.0)
        if resp.status_code != 200:
            return item
        props = ((resp.json().get("PropertyTable") or {}).get("Properties")) or []
        if not props:
            return item
        first = props[0]
        cid = first.get("CID")
        hazards: List[str] = []

        if cid:
            ghs_url = (
                f"https://pubchem.ncbi.nlm.nih.gov/rest/pug_view/data/compound/{cid}/JSON"
                "?heading=GHS+Classification"
            )
            async with PUBCHEM_SEMAPHORE:
                ghs_resp = await client.get(ghs_url, timeout=8.0)
            if ghs_resp.status_code == 200:
                hazards = _extract_ghs_statements(ghs_resp.json())[:5]

        enrichment = {
            "pubchem_cid": cid,
            "molecular_formula": first.get("MolecularFormula"),
            "molecular_weight": str(first.get("MolecularWeight")) if first.get("MolecularWeight") is not None else None,
            "canonical_smiles": first.get("CanonicalSMILES") or first.get("ConnectivitySMILES"),
            "ghs_hazards": hazards,
            "sds_url": f"https://pubchem.ncbi.nlm.nih.gov/compound/{cid}#section=Safety-and-Hazards" if cid else None,
        }
        await cache_client.set_json(cache_key, enrichment, settings.pubchem_cache_ttl_seconds)
        return item.model_copy(update=enrichment)
    except Exception:
        return item


def _extract_ghs_statements(pug_view_json: dict) -> List[str]:
    """Walk PubChem PUG-View GHS Classification JSON for hazard statement strings."""
    statements: List[str] = []

    def _walk(node) -> None:
        if isinstance(node, dict):
            name = node.get("Name") or ""
            if name in ("GHS Hazard Statements", "Signal"):
                val = node.get("Value") or {}
                for item in val.get("StringWithMarkup") or []:
                    text = (item.get("String") or "").strip()
                    if text and text not in statements:
                        statements.append(text)
            for child in node.values():
                _walk(child)
        elif isinstance(node, list):
            for child in node:
                _walk(child)

    _walk(pug_view_json)
    return statements


async def enrich_materials_with_pubchem(materials: List[MaterialItem]) -> List[MaterialItem]:
    """Enrich all extracted chemicals/excipients concurrently via PubChem PUG REST + cache."""
    if not materials:
        return materials
    client = get_shared_http_client()
    results = await asyncio.gather(
        *(_lookup_single_material(client, mat) for mat in materials),
        return_exceptions=True,
    )
    enriched: List[MaterialItem] = []
    for idx, res in enumerate(results):
        enriched.append(res if isinstance(res, MaterialItem) else materials[idx])
    return enriched
