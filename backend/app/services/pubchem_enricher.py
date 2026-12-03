from __future__ import annotations

import asyncio
from typing import List
from urllib.parse import quote

import httpx

from app.core.security import PUBCHEM_SEMAPHORE
from app.schemas.blueprint import MaterialItem


async def _lookup_single_material(client: httpx.AsyncClient, item: MaterialItem) -> MaterialItem:
    """Query PubChem PUG REST for molecular formula, weight, canonical SMILES, and GHS hazards."""
    encoded_name = quote(item.name.strip(), safe="")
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
        updated = item.model_copy(
            update={
                "pubchem_cid": cid,
                "molecular_formula": first.get("MolecularFormula"),
                "molecular_weight": str(first.get("MolecularWeight")) if first.get("MolecularWeight") is not None else None,
                "canonical_smiles": first.get("CanonicalSMILES") or first.get("ConnectivitySMILES"),
                "sds_url": f"https://pubchem.ncbi.nlm.nih.gov/compound/{cid}#section=Safety-and-Hazards" if cid else None,
            }
        )

        if cid:
            ghs_url = (
                f"https://pubchem.ncbi.nlm.nih.gov/rest/pug_view/data/compound/{cid}/JSON"
                "?heading=GHS+Classification"
            )
            async with PUBCHEM_SEMAPHORE:
                ghs_resp = await client.get(ghs_url, timeout=8.0)
            if ghs_resp.status_code == 200:
                hazards = _extract_ghs_statements(ghs_resp.json())
                if hazards:
                    updated = updated.model_copy(update={"ghs_hazards": hazards[:5]})

        return updated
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
    """Enrich all extracted chemicals/excipients concurrently via PubChem PUG REST."""
    if not materials:
        return materials
    async with httpx.AsyncClient(follow_redirects=True) as client:
        results = await asyncio.gather(
            *(_lookup_single_material(client, mat) for mat in materials),
            return_exceptions=True,
        )
    enriched: List[MaterialItem] = []
    for idx, res in enumerate(results):
        enriched.append(res if isinstance(res, MaterialItem) else materials[idx])
    return enriched
