from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


MANDATORY_SAFETY_NOTICE = (
    "Mandatory Laboratory & Regulatory Safety Notice: Extracted project blueprints are "
    "literature-derived educational summaries only. Verify all reagent concentrations, "
    "analytical parameters, and handling precautions against primary peer-reviewed "
    "publications and Material Safety Data Sheets (MSDS/SDS), and obtain formal "
    "Institutional Animal Ethics Committee (IAEC/CPCSEA), Institutional Review Board (IRB), "
    "or institutional biosafety clearance prior to experimental execution."
)


class PaperResult(BaseModel):
    """Canonical deduplicated paper metadata returned by Tier 1 search."""

    doi: str
    pmid: Optional[str] = None
    pmcid: Optional[str] = None
    title: str
    authors: List[str] = Field(default_factory=list)
    abstract: Optional[str] = None
    journal: Optional[str] = None
    publication_year: Optional[int] = None
    citation_count: int = 0
    oa_pdf_url: Optional[str] = None
    sources: List[str] = Field(default_factory=list)
    is_retracted: bool = False
    relevance_score: float = 0.0


class SearchResponse(BaseModel):
    query: str
    domain: Optional[str] = None
    cached: bool = False
    total_results: int
    results: List[PaperResult]


class MaterialItem(BaseModel):
    """Chemical, excipient, solvent, or reagent extracted from paper and enriched by PubChem."""

    name: str
    role: Literal["API", "Excipient", "Solvent", "Reagent", "Polymer", "Other"] = "Other"
    grade: Optional[str] = None
    quantity_or_concentration: Optional[str] = None
    molecular_formula: Optional[str] = None
    molecular_weight: Optional[str] = None
    canonical_smiles: Optional[str] = None
    pubchem_cid: Optional[int] = None
    ghs_hazards: List[str] = Field(default_factory=list)
    sds_url: Optional[str] = None


class ExecutionStep(BaseModel):
    phase: str
    step_number: int
    title: str
    description: str
    estimated_duration: Optional[str] = None
    critical_parameters: List[str] = Field(default_factory=list)


class EthicsFlag(BaseModel):
    committee: Literal["IAEC/CPCSEA", "IRB", "Biosafety"]
    required: bool = True
    trigger_reason: str
    checklist_item: str


class LLMBlueprintExtraction(BaseModel):
    """Strict Pydantic schema enforced on Gemini structured JSON output."""

    objective: str
    methodology_summary: str
    key_outcomes: str
    materials: List[MaterialItem] = Field(default_factory=list)
    instruments: List[str] = Field(default_factory=list)
    biological_models: List[str] = Field(default_factory=list)
    execution_steps: List[ExecutionStep] = Field(default_factory=list)
    research_gaps: List[str] = Field(default_factory=list)


class BlueprintData(LLMBlueprintExtraction):
    """Enriched blueprint stored in PostgreSQL and returned to clients."""

    doi: str
    title: str
    source_text_origin: Literal["fulltext_xml", "abstract_fallback"]
    ethics_flags: List[EthicsFlag] = Field(default_factory=list)
    safety_disclaimer: str = MANDATORY_SAFETY_NOTICE
    prompt_version: str = "v1.0"


class BlueprintGenerateRequest(BaseModel):
    doi: str
    captcha_token: Optional[str] = None
    force_refresh: bool = False


class BlueprintResponse(BaseModel):
    id: str
    doi: str
    cached: bool
    created_at: datetime
    paper: PaperResult
    blueprint: BlueprintData


class UserRegisterRequest(BaseModel):
    email: str
    password: str = Field(min_length=8, max_length=128)
    role: Literal["student", "faculty"] = "student"
    institution: str = ""
    registration_key: str = Field(min_length=1)


class UserLoginRequest(BaseModel):
    email: str
    password: str


class UserChangePasswordRequest(BaseModel):
    email: str
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class UserResponse(BaseModel):
    id: str
    email: str
    role: Literal["student", "faculty"]
    institution: str
    created_at: datetime


class ProjectSaveRequest(BaseModel):
    blueprint_id: str
    custom_notes: str = ""
    checklist_state: Dict[str, bool] = Field(default_factory=dict)


class ProjectUpdateRequest(BaseModel):
    custom_notes: Optional[str] = None
    checklist_state: Optional[Dict[str, bool]] = None


class ProjectResponse(BaseModel):
    id: str
    user_id: str
    blueprint_id: str
    doi: str
    paper_title: str
    custom_notes: str
    checklist_state: Dict[str, bool]
    export_history: List[Dict[str, Any]]
    blueprint: BlueprintData
    created_at: datetime
    updated_at: datetime
