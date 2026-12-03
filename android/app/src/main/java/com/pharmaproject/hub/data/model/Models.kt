package com.pharmaproject.hub.data.model

import com.google.gson.annotations.SerializedName

data class PaperResult(
    val doi: String,
    val pmid: String? = null,
    val pmcid: String? = null,
    val title: String,
    val authors: List<String> = emptyList(),
    val abstract: String? = null,
    val journal: String? = null,

    @SerializedName("publication_year")
    val publicationYear: Int? = null,

    @SerializedName("citation_count")
    val citationCount: Int = 0,

    @SerializedName("oa_pdf_url")
    val oaPdfUrl: String? = null,

    val sources: List<String> = emptyList(),

    @SerializedName("is_retracted")
    val isRetracted: Boolean = false,

    @SerializedName("relevance_score")
    val relevanceScore: Double = 0.0
)

data class SearchResponse(
    val query: String,
    val domain: String? = null,
    val cached: Boolean = false,

    @SerializedName("total_results")
    val totalResults: Int = 0,

    val results: List<PaperResult> = emptyList()
)

data class MaterialItem(
    val name: String,
    val role: String, // API, Excipient, Solvent, Reagent, Polymer, Other
    val grade: String? = null,

    @SerializedName("quantity_or_concentration")
    val quantityOrConcentration: String? = null,

    @SerializedName("molecular_formula")
    val molecularFormula: String? = null,

    @SerializedName("molecular_weight")
    val molecularWeight: String? = null,

    @SerializedName("canonical_smiles")
    val canonicalSmiles: String? = null,

    @SerializedName("pubchem_cid")
    val pubchemCid: Long? = null,

    @SerializedName("ghs_hazards")
    val ghsHazards: List<String> = emptyList(),

    @SerializedName("sds_url")
    val sdsUrl: String? = null
)

data class ExecutionStep(
    val phase: String,

    @SerializedName("step_number")
    val stepNumber: Int,

    val title: String,
    val description: String,

    @SerializedName("estimated_duration")
    val estimatedDuration: String? = null,

    @SerializedName("critical_parameters")
    val criticalParameters: List<String> = emptyList()
)

data class EthicsFlag(
    val committee: String, // IAEC/CPCSEA, IRB, Biosafety
    val required: Boolean = false,

    @SerializedName("trigger_reason")
    val triggerReason: String,

    @SerializedName("checklist_item")
    val checklistItem: String
)

data class BlueprintData(
    val doi: String,
    val title: String,

    @SerializedName("source_text_origin")
    val sourceTextOrigin: String,

    val objective: String,

    @SerializedName("methodology_summary")
    val methodologySummary: String,

    @SerializedName("key_outcomes")
    val keyOutcomes: String,

    val materials: List<MaterialItem> = emptyList(),
    val instruments: List<String> = emptyList(),

    @SerializedName("biological_models")
    val biologicalModels: List<String> = emptyList(),

    @SerializedName("execution_steps")
    val executionSteps: List<ExecutionStep> = emptyList(),

    @SerializedName("research_gaps")
    val researchGaps: List<String> = emptyList(),

    @SerializedName("ethics_flags")
    val ethicsFlags: List<EthicsFlag> = emptyList(),

    @SerializedName("safety_disclaimer")
    val safetyDisclaimer: String,

    @SerializedName("prompt_version")
    val promptVersion: String = "1.0"
)

data class BlueprintResponse(
    val id: String,
    val doi: String,
    val cached: Boolean = false,

    @SerializedName("created_at")
    val createdAt: String,

    val paper: PaperResult,
    val blueprint: BlueprintData
)

data class UserProfile(
    val id: String,
    val email: String,
    val role: String, // student or faculty
    val institution: String,

    @SerializedName("created_at")
    val createdAt: String? = null
)

data class SessionResponse(
    val authenticated: Boolean,
    val user: UserProfile? = null
)

data class UserProject(
    val id: String,

    @SerializedName("user_id")
    val userId: String,

    @SerializedName("blueprint_id")
    val blueprintId: String,

    val doi: String,

    @SerializedName("paper_title")
    val paperTitle: String,

    @SerializedName("custom_notes")
    val customNotes: String = "",

    @SerializedName("checklist_state")
    val checklistState: Map<String, Boolean> = emptyMap(),

    @SerializedName("export_history")
    val exportHistory: List<Map<String, String>> = emptyList(),

    val blueprint: BlueprintData,

    @SerializedName("created_at")
    val createdAt: String? = null,

    @SerializedName("updated_at")
    val updatedAt: String? = null
)

data class LoginRequest(
    val email: String,
    val password: String
)

data class RegisterRequest(
    val email: String,
    val password: String,
    val role: String,
    val institution: String,

    @SerializedName("registration_key")
    val registrationKey: String
)

data class ChangePasswordRequest(
    val email: String,

    @SerializedName("current_password")
    val currentPassword: String,

    @SerializedName("new_password")
    val newPassword: String
)

data class GenerateBlueprintRequest(
    val doi: String,

    @SerializedName("force_refresh")
    val forceRefresh: Boolean = false,

    @SerializedName("captcha_token")
    val captchaToken: String? = null
)

data class SaveProjectRequest(
    @SerializedName("blueprint_id")
    val blueprintId: String,

    @SerializedName("custom_notes")
    val customNotes: String? = null,

    @SerializedName("checklist_state")
    val checklistState: Map<String, Boolean>? = null
)

data class UpdateProjectRequest(
    @SerializedName("custom_notes")
    val customNotes: String? = null,

    @SerializedName("checklist_state")
    val checklistState: Map<String, Boolean>? = null
)

data class StatusResponse(
    val status: String,
    val message: String? = null
)
