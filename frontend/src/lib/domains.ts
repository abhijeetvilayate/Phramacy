import type { LucideIcon } from "lucide-react";
import {
  Atom,
  FileCheck2,
  FlaskConical,
  Leaf,
  Microscope,
  Sparkles,
  Stethoscope,
} from "lucide-react";

export interface PharmacyDomainModel {
  id: string;
  modelTag: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  samplePrompts: string[];
  icon: LucideIcon;
}

export const OMNI_MODEL_OPTION = {
  id: "",
  modelTag: "Omni-Pharma",
  title: "All Pharmacy Models",
  icon: Sparkles,
};

export const PHARMACY_DOMAIN_MODELS: PharmacyDomainModel[] = [
  {
    id: "pharmaceutics",
    modelTag: "Model • NDDS",
    title: "Pharmaceutics & NDDS",
    shortTitle: "Pharmaceutics",
    subtitle: "Solid lipid nanoparticles, hydrogels, liposomal & sustained release systems",
    samplePrompts: [
      "curcumin solid lipid nanoparticles",
      "aloe vera herbal gel formulation",
      "quercetin chitosan hydrogel",
    ],
    icon: FlaskConical,
  },
  {
    id: "pharmacology",
    modelTag: "Model • PK/Tox",
    title: "Pharmacology & Toxicology",
    shortTitle: "Pharmacology",
    subtitle: "In-vivo models, receptor assays, pharmacokinetics & safety profiling",
    samplePrompts: [
      "metformin cardioprotective wistar rat",
      "resveratrol neuroprotective oxidative stress",
    ],
    icon: Microscope,
  },
  {
    id: "chemistry",
    modelTag: "Model • CADD",
    title: "Pharmaceutical Chemistry",
    shortTitle: "Pharm. Chem",
    subtitle: "CADD, molecular docking, synthesis & structure-activity relationships",
    samplePrompts: [
      "molecular docking EGFR quinazoline synthesis",
      "benzimidazole antimicrobial SAR synthesis",
    ],
    icon: Atom,
  },
  {
    id: "pharmacognosy",
    modelTag: "Model • Phyto",
    title: "Pharmacognosy",
    shortTitle: "Pharmacognosy",
    subtitle: "Herbal standardization, HPTLC fingerprinting & phytochemical extraction",
    samplePrompts: [
      "ashwagandha withanolide HPTLC standardization",
      "turmeric curcuminoids HPLC standardization",
    ],
    icon: Leaf,
  },
  {
    id: "clinical",
    modelTag: "Model • Clinical",
    title: "Clinical Pharmacy & Pharmacovigilance",
    shortTitle: "Clinical",
    subtitle: "ADR monitoring, drug utilization cohorts & therapeutic drug monitoring",
    samplePrompts: [
      "pharmacovigilance adverse drug reaction cohort",
      "antibiotic stewardship ICU clinical pharmacy",
    ],
    icon: Stethoscope,
  },
  {
    id: "regulatory",
    modelTag: "Model • RegAffairs",
    title: "Regulatory Affairs",
    shortTitle: "Regulatory",
    subtitle: "ICH stability guidelines, GMP validation, bioequivalence & dossier prep",
    samplePrompts: [
      "ICH Q1A stability testing bioequivalence",
      "tablet dissolution method validation ICH Q2",
    ],
    icon: FileCheck2,
  },
];

export const DOMAIN_SELECTED_EVENT = "pharmaproject-domain-selected";

export function dispatchDomainSelection(domainId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<string>(DOMAIN_SELECTED_EVENT, { detail: domainId })
  );
}
