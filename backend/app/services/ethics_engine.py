from __future__ import annotations

import re
from typing import List

from app.schemas.blueprint import EthicsFlag

_ANIMAL_RE = re.compile(
    r"\b(rat|rats|wistar|sprague[\s-]?dawley|mouse|mice|balb/c|c57bl/6|rabbit|rabbits|"
    r"guinea\s+pig|hamster|zebrafish|monkey|macaque|porcine|canine|in\s+vivo\s+animal|albino)\b",
    re.IGNORECASE,
)

_HUMAN_IRB_RE = re.compile(
    r"\b(human|patient|patients|volunteer|volunteers|clinical\s+trial|clinical\s+record|"
    r"cohort|retrospective\s+study|biopsy|plasma\s+samples\s+from\s+subjects|pediatric|geriatric|"
    r"pregnant|healthy\s+subjects|case[\s-]control|pharmacovigilance\s+cohort)\b",
    re.IGNORECASE,
)

_BIOSAFETY_RE = re.compile(
    r"\b(bsl[\s-]?[23]|cell\s+line|hela|mcf[\s-]?7|hepg2|caco[\s-]?2|vero|pathogen|"
    r"bacterial\s+strain|mrsa|candida|pseudomonas|escherichia\s+coli|virus|lentivirus)\b",
    re.IGNORECASE,
)


def evaluate_ethics_flags(biological_models: List[str], full_context_text: str = "") -> List[EthicsFlag]:
    """Deterministic rules engine inspecting biological_models for IAEC/CPCSEA & IRB clearance."""
    combined = " ; ".join(biological_models) + " " + full_context_text
    flags: List[EthicsFlag] = []

    animal_match = _ANIMAL_RE.search(combined)
    if animal_match:
        flags.append(
            EthicsFlag(
                committee="IAEC/CPCSEA",
                required=True,
                trigger_reason=f"Detected animal model reference ('{animal_match.group(0)}').",
                checklist_item=(
                    "Obtain Institutional Animal Ethics Committee (IAEC) / CPCSEA protocol approval "
                    "and register animal housing/handling SOPs before initiating experimentation."
                ),
            )
        )

    human_match = _HUMAN_IRB_RE.search(combined)
    if human_match:
        flags.append(
            EthicsFlag(
                committee="IRB",
                required=True,
                trigger_reason=f"Detected human subject or clinical record reference ('{human_match.group(0)}').",
                checklist_item=(
                    "Obtain Institutional Review Board (IRB) / Independent Ethics Committee approval, "
                    "informed consent forms, and HIPAA/anonymization safeguards."
                ),
            )
        )

    bio_match = _BIOSAFETY_RE.search(combined)
    if bio_match:
        flags.append(
            EthicsFlag(
                committee="Biosafety",
                required=True,
                trigger_reason=f"Detected biological culture/pathogen model ('{bio_match.group(0)}').",
                checklist_item=(
                    "Verify Institutional Biosafety Committee (IBC) containment level (BSL-1/2/3) "
                    "and autoclaving/biohazard waste disposal procedures."
                ),
            )
        )

    return flags
