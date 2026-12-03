from __future__ import annotations

import io
from docx import Document

from app.schemas.blueprint import BlueprintData


def build_proposal_docx(blueprint: BlueprintData, custom_notes: str = "") -> bytes:
    """Export a structured thesis project blueprint as a formatted DOCX document."""
    doc = Document()
    doc.add_heading(f"Project Blueprint: {blueprint.title}", level=1)
    doc.add_paragraph(f"DOI: {blueprint.doi} | Prompt Version: {blueprint.prompt_version}")

    # Mandatory Laboratory & Regulatory Safety Notice
    notice_para = doc.add_paragraph()
    notice_run = notice_para.add_run(blueprint.safety_disclaimer)
    notice_run.bold = True

    doc.add_heading("1. Objective", level=2)
    doc.add_paragraph(blueprint.objective)

    doc.add_heading("2. Methodology Summary", level=2)
    doc.add_paragraph(blueprint.methodology_summary)

    doc.add_heading("3. Key Outcomes", level=2)
    doc.add_paragraph(blueprint.key_outcomes)

    doc.add_heading("4. Materials & Chemical Enrichment (PubChem)", level=2)
    for mat in blueprint.materials:
        details = [f"{mat.name} ({mat.role})"]
        if mat.grade:
            details.append(f"Grade: {mat.grade}")
        if mat.quantity_or_concentration:
            details.append(f"Qty/Conc: {mat.quantity_or_concentration}")
        if mat.molecular_formula:
            details.append(f"Formula: {mat.molecular_formula}")
        if mat.molecular_weight:
            details.append(f"MW: {mat.molecular_weight} g/mol")
        if mat.ghs_hazards:
            details.append(f"GHS: {'; '.join(mat.ghs_hazards[:2])}")
        doc.add_paragraph(" — ".join(details), style="List Bullet")

    doc.add_heading("5. Analytical & Formulation Instruments", level=2)
    for inst in blueprint.instruments:
        doc.add_paragraph(inst, style="List Bullet")

    doc.add_heading("6. Biological Models & Ethics Clearances", level=2)
    if blueprint.biological_models:
        doc.add_paragraph("Models: " + ", ".join(blueprint.biological_models))
    for flag in blueprint.ethics_flags:
        doc.add_paragraph(f"[{flag.committee}] {flag.checklist_item}", style="List Bullet")

    doc.add_heading("7. Phased Execution Timeline", level=2)
    for step in blueprint.execution_steps:
        duration = f" ({step.estimated_duration})" if step.estimated_duration else ""
        doc.add_paragraph(
            f"Step {step.step_number} [{step.phase}] — {step.title}{duration}: {step.description}"
        )

    doc.add_heading("8. Research Gaps & Future Thesis Directions", level=2)
    for gap in blueprint.research_gaps:
        doc.add_paragraph(gap, style="List Bullet")

    if custom_notes.strip():
        doc.add_heading("9. Researcher Custom Notes", level=2)
        doc.add_paragraph(custom_notes)

    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    return buf.read()
