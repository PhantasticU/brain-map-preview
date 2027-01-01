// Shared text formatting for atlas views and the offline search catalogue.
// Describe the evidence in this record. A hold says nothing about biological absence.
const HELD = {
  localization: ["Lumbar tissue · release inferred", "Human lumbar spinal cord. Staining and synaptic contacts locate GABA and associated markers. Release is inferred. The cited observations do not measure it."],
  calcium_response: ["Human receptor in hamster cells · calcium response", "Chinese hamster ovary cells expressed the human receptor. The linked functional assay measured a calcium response. It cannot by itself establish binding."],
  binding_unverified: ["Human receptor in hamster cells · binding under review", "Chinese hamster ovary cells expressed the human receptor. Binding and calcium responses are reported separately. The binding evidence has not cleared review."],
  synthesis_markers: ["Cell markers · synthesis inferred", "Markers identify cells associated with the transmitter. These observations do not measure its production."],
  cell_location: ["Cell location · synthesis inferred", "The source identifies a cell population. Its location alone does not demonstrate transmitter production."],
  synthesis_unresolved: ["Synthesis unresolved", "The available evidence has not established synthesis at this site."],
  binding_unresolved: ["Binding unresolved", "The available evidence has not established binding for this pair."],
  release_unresolved: ["Release unresolved", "The available evidence has not established release from this source."],
};

export function relationScopeText(edge, detail = false) {
  const scope = edge?.relation_scope;
  if (scope?.decision !== "held") return "";
  return HELD[scope.basis]?.[detail ? 1 : 0] || "Relation unresolved";
}

export const SPECIES_LABEL = {
  "NCBITaxon:9606": "Human",
  "NCBITaxon:9544": "Rhesus macaque",
  "NCBITaxon:9541": "Cynomolgus macaque",
  "NCBITaxon:9539": "Macaque (genus)",
  "NCBITaxon:9520": "Squirrel monkey (genus)",
  "NCBITaxon:9483": "Common marmoset",
  "NCBITaxon:9515": "Tufted capuchin",
  "NCBITaxon:9940": "Sheep",
  "NCBITaxon:8355": "African clawed frog",
  "NCBITaxon:33090": "Green plants",
  "NCBITaxon:2": "Bacteria",
  "NCBITaxon:8782": "Birds",
  "NCBITaxon:9685": "Cat",
  "NCBITaxon:10090": "Mouse",
  "NCBITaxon:10116": "Rat",
  "NCBITaxon:9989": "Rodent (order)",
  "NCBITaxon:40674": "Mammalia (general)",
};

export function speciesName(id) {
  return Array.isArray(id) ? id.map(speciesName).join(", ") : SPECIES_LABEL[id] || id || "Unspecified";
}

export function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function cleanLabel(str) {
  if (str === "structural_mri") return "Structural MRI";
  if (str === "diffusion_mri") return "Diffusion MRI";
  if (str === "phase_suppression") return "Suppression and clock shift";
  if (!str) return "";
  let s = String(str).replaceAll("_", " ").trim();
  if (s && s[0] === s[0].toLowerCase()) s = s[0].toUpperCase() + s.slice(1);
  return s
    .replace(/\bpurkinje\b/gi, "Purkinje")
    .replace(/\bmeynert\b/gi, "Meynert")
    .replace(/\bbroca\b/gi, "Broca")
    .replace(/\bgaba\b/gi, "GABA")
    .replace(/\bca1\b/gi, "CA1")
    .replace(/\bca2\b/gi, "CA2")
    .replace(/\bca3\b/gi, "CA3")
    .replace(/\bdg\b/gi, "DG")
    .replace(/\btmn\b/gi, "TMN")
    .replace(/\bsnc\b/gi, "SNc")
    .replace(/\bsnpc\b/gi, "SNpc")
    .replace(/\bvta\b/gi, "VTA")
    .replace(/\bioc\b/gi, "IOC")
    .replace(/\bdcn\b/gi, "DCN")
    .replace(/\bscp\b/gi, "SCP")
    .replace(/\bdrn\b/gi, "DRN")
    .replace(/\bppn\b/gi, "PPN")
    .replace(/\bldt\b/gi, "LDT")
    .replace(/\bnbm\b/gi, "NBM")
    .replace(/\blha\b/gi, "LHA");
}

export const MYELIN_MARKERS = {
  r1: "R1 relaxometry", mcdespot: "mcDESPOT water fraction", bmc_mcdespot: "BMC-mcDESPOT water fraction",
  multi_echo_t2: "Multi-echo T2 water fraction", t1w_t2w: "T1w/T2w signal ratio",
  isolated_volume: "Isolated myelin volume", stain_comparison: "Stain intensity and MRI maps"
};

// Credited providers and depth come from the tier calculation. Counting all
// readers here would include excluded votes and lower grades on other papers.
export function reviewSummary(a) {
  const providers = a.providers || [];
  const known = providers.filter(p => !p.startsWith("unknown")).length;
  const scope = [];
  const depths = providers.map(p => a.provider_depths?.[p]);
  const complete = known && known === providers.length &&
    depths.every(d => d === "full_text" || d === "abstract_only");
  if (complete) {
    for (const depth of ["full_text", "abstract_only"]) {
      const count = depths.filter(d => d === depth).length;
      if (!count) continue;
      const label = count > 1 ? `${count} AI providers` :
        a.tier === "T3-blind" && known === 1 ? "Same AI provider" : "1 AI provider";
      scope.push(`${cleanLabel(depth)} · ${label}`);
    }
  } else {
    if (a.read_depth) scope.push(`Best depth · ${cleanLabel(a.read_depth)}`);
    if (providers.length) scope.push("Provider coverage incomplete");
  }
  const proof = { bound: "Passage receipts", mixed: "Some passage receipts", legacy: "No passage receipts" };
  if (proof[a.receipt_status]) scope.push(proof[a.receipt_status]);
  scope.push(a.expert_reviewed ? "Human approval recorded" : "No recorded human approval");
  return scope.join(" · ");
}

export function readingDepth(c) {
  const depths = [...new Set((c.readers || []).map(r => r.source_read || "unknown"))];
  return depths.map(cleanLabel).join(" / ");
}

// A species decision belongs to one claim. The same paper can provide
// explicit species support for another claim.
export function speciesBasis(a) {
  if (!a.species_basis) return "Species basis unrecorded";
  if (a.species_basis !== "not_stated") return cleanLabel(a.species_basis);
  const match = a.taxon_scope === "exact" ? "Matches parent record · " : "";
  return match + "Atlas scope only for this claim";
}

export function assessmentLabel(c) {
  if (c.support !== "does_not_support") return "";
  if (c.assessment === "cited_figure_unread") return "Cited figure unassessed";
  if (c.assessment === "counterevidence") return "Counterevidence to this claim";
  return "Support for the full claim not found in this reading";
}

// A caution belongs to a citation, even when the enclosing claim is supported.
export function citationCautions(c, { includeAssessment = true } = {}) {
  const warnings = [];
  if (includeAssessment && c.support === "does_not_support" && c.assessment !== "cited_figure_unread") {
    warnings.push(c.assessment === "counterevidence" ? "Conflicting evidence" : "Check reading scope");
  }
  if (c.readers?.some(r => r.support_withheld)) warnings.push("Credit limited");
  if (c.reassessment_requested) warnings.push("Formal reassessment requested");
  return warnings;
}

export function reviewNote(assertions = []) {
  const warnings = assertions.flatMap(a => (a.citations || []).flatMap(citationCautions));
  return warnings.length ? "Citation review · " + [...new Set(warnings)].join(" · ") : "";
}
