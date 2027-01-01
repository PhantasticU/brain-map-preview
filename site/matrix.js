import { esc } from "./labels.js";

// Source tier and evidence for transfer to humans are independent axes.
export const APPLICATION = {
  direct_directional: { label: "Human direction", group: "mapped", color: "var(--ok)" },
  structural_only: { label: "Human structure only", group: "mapped", color: "var(--dmri)" },
  inferred: { label: "Inferred · equivalent regions", group: "mapped", color: "var(--accent)" },
  partial_correspondence: { label: "Partial correspondence", group: "limited", color: "var(--warn)" },
  incomplete_mapping: { label: "Cross-species mapping incomplete", group: "limited", color: "var(--warn)" },
  unbridged: { label: "No mapping", group: "unbridged", color: "var(--purple)" },
  candidate: { label: "Candidate", group: "candidate", color: "var(--ink-muted)" },
};

// Keep the pair assessment available to inspectors. Filters and the selected
// step use their own evidence, including an unsigned reverse traversal.
function supportedStructure(selection) {
  return selection?.kind === "structural" && selection.tier >= 2;
}

export function application(hp, selection) {
  if (supportedStructure(selection)) return APPLICATION.structural_only;
  return APPLICATION[hp.human_applicability] || APPLICATION.candidate;
}

export function selectedStatus(hp, selection) {
  return supportedStructure(selection) ? "supported" : hp.derived_status;
}

export function pathwayStudies(hp) {
  return [...(hp.direct_human_directional || []), ...(hp.direct_human_structural || []), ...(hp.animal_directional || [])];
}

export function selectedSourceTier(row, selection) {
  // A pair can contain stronger but ineligible evidence. Only the inspector
  // reports the pair maximum. A plate or hop describes the selected studies.
  if (selection.human_direction) return "T" + selection.tier;
  return selection.studies ? `T${Math.max(...selection.studies.map(e => e.tier ?? 0))}` : row.verification.tier;
}

// Mirror endpoint_reviews.traversable before any grade or orientation fallback.
// A local exception can only describe the exact recorded taxon.
function traversable(record, human) {
  if (record.result === "absent" || record.direction_review || record.cross_node_hold) return false;
  if (Object.hasOwn(record, "endpoint_review")) {
    const review = record.endpoint_review;
    return !human && review?.decision === "study_only" && !!record.species && review.taxon === record.species;
  }
  if (["held", "study_only"].includes(record.homology_status)) return false;
  return Object.values(record.endpoint_scope || {}).every(scope => ["exact", "narrower", "unstated"].includes(scope));
}

export const STRUCTURE = "●—●";
const DIRECTED = new Set(["projects_to", "synapses_onto", "functionally_connects_to"]);
const STRUCTURAL = "structurally_connected_to";
const HUMAN = "NCBITaxon:9606";
const DG = "dentate_gyrus", CA3 = "ca3_field_of_hippocampus";
const PROJECTION = `e-${DG}-projects_to-${CA3}-9606`;

const RB = "rod_bipolar_cell", AII = "aii_amacrine_cell";
export const RIBBON = 'e-rod_bipolar_cell-synapses_onto-aii_amacrine_cell-9606';

// A direct human observation is bound to one original edge. A pair summary,
// a high source tier or a label on a course cannot replace that observation.
// Undefined means this rule does not apply. Null withholds even a proposal.
export function humanDirection(edge, study = edge) {
  if (!edge) return null;
  if (edge.species !== HUMAN || !DIRECTED.has(edge.relation)) {
    return [PROJECTION, RIBBON].includes(edge.id) || Object.hasOwn(edge, "human_direction") || study !== edge ? null : undefined;
  }
  if (!edge.id || Object.hasOwn(edge, "edge_id") || (study !== edge && Object.hasOwn(study, "id"))) return null;
  const proof = edge.human_direction;
  if (!proof || !traversable(edge, true) || ("result" in edge && edge.result !== "present")) return null;
  const pair = edge.source === DG && edge.target === CA3;
  const retina = edge.source === RB && edge.target === AII;
  if (study !== edge) {
    const copy = study.human_direction;
    if (study.edge_id !== edge.id || !traversable(study, true) ||
        ["source", "target", "species", "relation", "status", "projection_status", "connection_tier",
          "primary_tier", "result"].some(k => study[k] !== edge[k]) ||
        !copy || Object.keys(copy).length !== Object.keys(proof).length ||
        Object.keys(proof).some(k => k !== "observations" && proof[k] !== copy[k])) return null;
  }
  if (!pair && !retina && ![PROJECTION, RIBBON].includes(edge.id) && proof.state === "proposal" && Object.keys(proof).length === 1 &&
      edge.status === "unverified" && edge.projection_status === "unverified" &&
      [0, 1].includes(edge.connection_tier) && edge.primary_tier === 0) return proof;
  const text = value => typeof value === "string" && value.trim() === value && value &&
    !["?", "unknown", "unrecorded", "n/a", "none", "missing"].includes(value.toLowerCase());
  const axon = pair && edge.id === PROJECTION && edge.relation === "projects_to" &&
    ["individual", "population"].includes(proof.route) && Object.keys(proof).length === 10;
  const synapse = retina && edge.id === RIBBON && edge.relation === "synapses_onto" &&
    proof.route === "ribbon" && proof.tissue === "one human temporal foveal volume (HFseg1)" &&
    proof.revision === "synapses/20250805" &&
    Object.keys(proof).length === 11;
  // The browser validates the checked projection. It cannot certify new readings.
  const grade = label => {
    if (label === "T3-blind" || label === 3) return 3;
    return ["T4-cross", "T4-expert", "T4-cross+expert", "T4-mixed", 4].includes(label) ? 4 : 0;
  };
  if (proof.state !== "admitted" || !(axon || synapse) || proof.edge_id !== edge.id ||
      typeof proof.observation_sha256 !== "string" || !/^[0-9a-f]{64}$/.test(proof.observation_sha256) ||
      ["source", "target", "species", "relation"].some(k => proof[k] !== edge[k]) ||
      edge.status !== "supported" || edge.projection_status !== "supported" ||
      ![3, 4].includes(edge.connection_tier) || edge.primary_tier !== edge.connection_tier ||
      grade(edge.verification?.tier) < edge.connection_tier || edge.verification?.has_dissent ||
      edge.verification?.source_status !== "supported" || edge.verification.strong !== true ||
      !text(proof.tissue) ||
      !Array.isArray(edge.assertions)) return null;
  // Version 1 admits one composite observation with one decisive citation.
  const one = p => Array.isArray(p.observations) && p.observations.length === 1 &&
    p.observations[0] && Object.keys(p.observations[0]).length === 2 && p.observations[0];
  const obs = one(proof), copy = one(study.human_direction);
  if (!obs || !copy || obs.claim !== copy.claim || obs.ref !== copy.ref ||
      !text(obs.claim) || !obs.claim.startsWith(edge.id + "#") ||
      !/^#a[1-9][0-9]*$/.test(obs.claim.slice(edge.id.length)) || !text(obs.ref)) return null;
  const claims = edge.assertions.filter(a => a?.id === obs.claim);
  const [claim] = claims;
  if (claims.length !== 1 || claim.context_only || claim.species !== HUMAN || claim.species_basis !== "stated" ||
      claim.status !== "supported" || claim.has_dissent || grade(claim.tier) !== edge.connection_tier ||
      claim.primary_tier !== edge.connection_tier || claim.strong !== true ||
      claim.access_limited || claim.receipt_status !== "bound" || claim.read_depth !== "full_text" ||
      claim.evidence_level !== "primary" ||
      !Array.isArray(claim.citations) || claim.citations.length !== 1 ||
      claim.citations[0]?.ref !== obs.ref || claim.citations[0].support !== "supports") return null;
  const citation = claim.citations[0];
  if (synapse && (obs.ref !== "kim2026" || obs.claim === RIBBON + "#a1" ||
      citation.sample !== "hfseg1" || citation.evidence !== "electron_microscopy" ||
      !Array.isArray(claim.parts) || claim.parts.length !== 6 ||
      !["preparation", "source", "release", "opposition", "recipient", "interface"].every(id =>
        claim.parts.some(p => p?.id === id && p.kind === (id === "interface" ? "interpretation" : "observation"))))) return null;
  const method = citation.evidence;
  if (citation.blind !== true || !text(citation.sample) ||
      (citation.source_class !== undefined && citation.source_class !== "primary") ||
      !["histology", "electron_microscopy", "single_neuron_reconstruction", "anterograde_tracer",
        "tract_tracing_unspecified"].includes(method)) return null;
  if (axon && (!Array.isArray(claim.parts) || claim.parts.length !== 6 ||
      !claim.parts.some(p => p?.id === "human" && p.text === proof.tissue) ||
      !["human", "origin", "polarity", "ca3", "terminal", proof.route].every(id =>
        claim.parts.some(p => p?.id === id && p.kind === (id === proof.route ? "interpretation" : "observation"))))) return null;
  if (![edge, study, claim].every(row => row.method_tiers?.[method] === edge.connection_tier &&
      Object.keys(row.method_tiers).length === 1)) return null;
  return proof;
}

export function directionLabel(proof) {
  if (proof?.state === "admitted" && proof.route === "ribbon") {
    return ["One structural ribbon contact", proof.tissue, proof.revision].join(" · ");
  }
  return proof?.state === "admitted" ? `Human dentate granule cell projection · ${proof.tissue} · ${proof.route === "individual" ? "individual axon" : "labelled population"}` : "";
}

export function tierNum(t) {
  const m = /^T(\d)/.exec(String(t ?? "T0"));
  return m ? Number(m[1]) : 0;
}

// Order in a query is not evidence of direction. Keep the selected tier and
// orientation together so a weaker direction cannot borrow a structural tier.
export function humanConnection(hp, records, minimum = 0, primary = false, mode = "any") {
  const threshold = Math.max(2, minimum);
  const direct = (hp.direct_human_directional || []).filter(s =>
    s.source === hp.source && s.target === hp.target && humanDirection(records.get(s.edge_id), s));
  const animal = (hp.animal_directional || []).filter(s => {
    const edge = records.get(s.edge_id);
    return s.species && s.species !== HUMAN && edge?.species === s.species && edge.relation === s.relation && traversable(edge, true) &&
      DIRECTED.has(s.relation) && !Object.hasOwn(s, "human_direction") && traversable(s, true);
  });
  const structural = (hp.direct_human_structural || []).filter(s =>
    s.relation === STRUCTURAL && s.species === HUMAN && traversable(s, true));
  // Keep receipts with the selection. We need them again when filtering
  // methods, passage sites, transmitter and sign for this orientation.
  function supported(kind, cap, records) {
    const studies = [];
    let tier = 0;
    for (const e of records) {
      let grade = Math.min(cap, e.tier, e.effective_tier, primary ? e.effective_primary_tier : Infinity);
      if (e.species !== HUMAN) {
        grade = Math.min(grade, e.connection_tier, e.homology_min_tier,
          primary ? Math.min(e.primary_tier, e.homology_primary_tier) : Infinity);
      }
      if ((e.projection_status ?? e.status) === "supported" && grade >= threshold) {
        studies.push(e);
        tier = Math.max(tier, grade);
      }
    }
    return studies.length ? { kind, tier, studies } : null;
  }
  if (mode !== "structural" && hp.direction_known && !hp.direction_proposed && hp.derived_status === "supported") {
    const cap = primary ? hp.direction_primary_tier : hp.direction_tier;
    if (hp.human_applicability === "direct_directional" && hp.derivation_class === "direct_human_directional") {
      const admitted = direct.filter(s => s.human_direction.state === "admitted" &&
        s.tier >= s.connection_tier && s.effective_tier === s.connection_tier && s.effective_primary_tier === s.primary_tier &&
        s.connection_tier === hp.direction_tier && s.primary_tier === hp.direction_primary_tier);
      const hit = supported("directed", cap, admitted);
      if (hit?.studies.length === 1 && hit.tier >= 3) return { ...hit, human_direction: hit.studies[0].human_direction };
    } else if (hp.human_applicability === "inferred" &&
        ["animal_directional_full_homology", "direct_human_structural_plus_animal_direction"].includes(hp.derivation_class)) {
      const equivalent = animal.filter(s => {
        const original = records.get(s.edge_id);
        return s.homology_status === "both_endpoints_supported" &&
          ["source", "target", "result", "projection_status", "connection_tier", "primary_tier"]
            .every(key => original[key] === s[key]) &&
          [s.source_homology, s.target_homology].every(rows => rows?.some(h =>
            h.status === "supported" && h.correspondence === "equivalent" && h.tier >= s.effective_tier));
      });
      const hit = supported("directed", cap, equivalent);
      if (hit) return hit;
    }
  }
  if (mode !== "directed") {
    const hit = supported("structural", primary ? hp.structural_primary_tier : hp.structural_tier, structural);
    if (hit) return hit;
  }
  const tier = Math.min(1, hp.effective_human_tier);
  if (mode !== "any" || primary || !(tier >= minimum)) return null;
  const proposals = [...direct.filter(s => s.human_direction.state === "proposal"), ...animal];
  if (!hp.direction_known && hp.direction_proposed && proposals.length) return { kind: "proposal", tier, studies: proposals };
  if (!hp.direction_known && !hp.direction_proposed && structural.length) return { kind: "structural", tier, studies: structural };
  return null;
}

function recordedConnection(edge, minimum, primary, mode) {
  if (!traversable(edge, false)) return null;
  const proof = humanDirection(edge);
  if (proof === null) return null;
  const structural = edge.relation === STRUCTURAL;
  const directed = DIRECTED.has(edge.relation);
  const connection = structural || directed;
  const grade = connection ? edge.connection_tier : edge.association_tier;
  const valid = t => Number.isInteger(t) && t >= 0 && t <= 4;
  if (!valid(grade) || (primary && !valid(edge.primary_tier))) return null;
  // A cached grade cannot override a hold, even on a low-tier route.
  if (edge.relation_scope && (edge.relation_scope.decision !== "held" || connection ||
      grade >= 2 || edge.primary_tier !== 0 || edge.projection_status === "supported")) return null;
  const tier = primary ? Math.min(grade, edge.primary_tier) : grade;
  if (!(tier >= minimum) || (primary && !tier)) return null;
  const eligible = (edge.projection_status ?? edge.status) === "supported" && tier >= 2;
  if (mode === "directed" && !(directed && eligible)) return null;
  if (mode === "structural" && !(structural && eligible)) return null;
  const kind = structural ? "structural" : !directed ? "association" : eligible ? "directed" : "proposal";
  return proof?.state === "admitted" ? { kind, tier, human_direction: proof } : { kind, tier };
}

// Both plate views and the tracer share this selection. A missing cell means
// no record under these filters. It cannot establish biological absence.
export function connections(atlas, view, plate = false) {
  const nodes = plate && atlas.layouts[view.circuit].nodes;
  const minimum = Number(view.tier);
  const derived = view.species === "human-derived";
  const mode = plate ? "any" : view.mode;
  const rows = derived ? atlas.derived_human_pathways : atlas.edges;
  const records = derived && new Map(atlas.edges.map(e => [e.id, e]));
  const pairs = derived && new Set(rows.map(r => r.source + "::" + r.target));
  const selected = [];
  for (const row of rows) {
    if (row.result === "absent") continue;
    if (plate && !(Object.hasOwn(nodes, row.source) && Object.hasOwn(nodes, row.target))) continue;
    if (!derived) {
      if (view.species !== "all" && row.species !== view.species) continue;
      if (plate && view.hide && (row.projection_status ?? row.status) !== "supported") continue;
    }
    let match = derived ? humanConnection(row, records, minimum, view.primary, mode)
      : recordedConnection(row, minimum, view.primary, mode);
    // In longer searches retain the independent structural route, if any.
    if (!plate && derived && mode === "any" && match?.human_direction &&
        view.src && view.tgt && (view.src !== row.source || view.tgt !== row.target)) {
      match = humanConnection(row, records, minimum, view.primary, "structural");
    }
    if (!match || (plate && match.kind === "association")) continue;
    let reverse = null;
    // When two derived records exist, each orientation has its own provenance.
    if (row.source !== row.target && (!derived || !pairs.has(row.target + "::" + row.source))) {
      if (match.kind === "structural") reverse = match;
      else if (derived && mode === "any") reverse = humanConnection(row, records, minimum, view.primary, "structural");
    }
    if (derived) {
      const group = application(row, match).group;
      if (view.scope !== "all" && group !== view.scope) continue;
      if (plate && view.hide && group === "candidate") continue;
      if (reverse && view.scope !== "all" && application(row, reverse).group !== view.scope) reverse = null;
    }
    selected.push({ ...row, match, reverse });
  }
  return selected;
}

export function plateConnections(atlas, view) {
  return connections(atlas, view, true);
}

// Count selected rows once, even when a structural observation fills two cells.
// A supported structure can coexist with a held direction for the same pair.
export function humanPlateSummary(matches) {
  if (!matches.length) return "";
  const counts = { structure: 0, observed: 0, inferred: 0, proposed: 0, candidate: 0 };
  for (const { match } of matches) {
    if (supportedStructure(match)) counts.structure++;
    else if (match.kind === "directed") {
      if (match.human_direction?.state === "admitted") counts.observed++;
      else counts.inferred++;
    } else if (match.kind === "proposal") counts.proposed++;
    else counts.candidate++;
  }
  if (counts.structure === matches.length) {
    const subject = counts.structure === 1 ? "The connection has" : `All ${counts.structure} connections have`;
    return `${subject} structural support only. Direction remains unresolved.`;
  }
  const labels = {
    structure: "Structure only", observed: "Direct anatomical direction",
    inferred: "Direction inferred from animals", proposed: "Proposed direction",
    candidate: "Candidate structure",
  };
  return Object.entries(counts).filter(([, n]) => n)
    .map(([key, n]) => `${labels[key]} (${n})`).join(" · ");
}

export function edgeGlyph(row) {
  if (row.direction_review) return "· inferred direction ·";
  if (row.result === "absent") return "· reported absent ·";
  if (humanDirection(row) === null) return "· direction held ·";
  if (!traversable(row, false)) return "· endpoint held ·";
  const selection = recordedConnection(row, 0, false, "any");
  if (!selection) return "· ungraded ·";
  if (selection.kind === "association") return "· association ·";
  return glyph(selection.kind);
}

export function glyph(kind, incoming = false) {
  if (kind === "structural") return STRUCTURE;
  if (kind === "proposal") return incoming ? "⇠" : "⇢";
  if (kind === "directed") return incoming ? "←" : "→";
  return "·";
}

export function signalAt(row, selected, tier, primary) {
  // Only the evidence eligible for the selected direction can carry attributes.
  if (selected.kind !== "directed" || selected.human_direction || row.human_direction ||
      (row.species === HUMAN && DIRECTED.has(row.relation))) return {};
  const support = (row.attribute_support || []).filter(a =>
    (primary ? a.primary_tier : a.tier) >= Math.max(tier, 2) &&
    (!selected.studies || selected.studies.some(e => a.id?.startsWith(e.edge_id + "#"))));
  const signs = [...new Set(support.map(a => a.sign).filter(Boolean))];
  return {
    sign: signs.length > 1 ? "mixed" : signs[0],
    species: [...new Set(support.filter(a => a.sign).map(a => a.species).filter(Boolean))].sort().join(", "),
    transmitters: [...new Set(support.map(a => a.transmitter).filter(Boolean))].sort(),
  };
}

// Collect methods and passage sites only from the studies used by this step.
// Directional studies cannot contribute their waypoints to a reverse traversal.
export function routeSteps(atlas, view) {
  const minimum = Number(view.tier);
  const derived = view.species === "human-derived";
  const primary = view.primary;
  const records = new Map(atlas.edges.map(e => [e.id, e]));
  // Grades already exclude held occurrences. A citation override can further
  // restrict a displayed method, never promote one or change a route's grade.
  function visibleMethod(edge, method) {
    if (!primary) return true;
    if (atlas.source_classes[method] !== "primary") return false;
    const occurrences = (edge.assertions || []).filter(a => !a.context_only)
      .flatMap(a => a.citations || []).filter(c => c.evidence === method);
    return !occurrences.length || occurrences.some(c => c.support === "supports" &&
      (c.source_class ?? atlas.source_classes[method]) === "primary");
  }
  function step(row, selection, reversed) {
    const { kind, tier } = selection;
    const from = reversed ? row.target : row.source;
    const target = reversed ? row.source : row.target;
    const signal = signalAt(row, selection, minimum, primary);
    const methods = new Set();
    const passages = [];
    for (const study of selection.studies || [row]) {
      const edge = derived ? records.get(study.edge_id) : study;
      if (selection.human_direction) {
        const { claim, ref } = selection.human_direction.observations[0];
        const citation = edge.assertions.find(a => a.id === claim).citations.find(c => c.ref === ref);
        if (citation.evidence && (!primary ||
            (citation.source_class ?? atlas.source_classes[citation.evidence]) === "primary")) methods.add(citation.evidence);
      } else if (kind === "association" || (!derived && tier < 2)) {
        for (const method of edge?.evidence || []) if (visibleMethod(edge, method)) methods.add(method);
      } else {
        for (const [method, grade] of Object.entries(edge?.method_tiers || {})) {
          if (grade >= Math.max(2, minimum) && visibleMethod(edge, method)) methods.add(method);
        }
      }
      // A remapped anatomical comparison cannot supply a passage site for
      // different endpoints. Only structural observations are reversible.
      if (!selection.human_direction && edge?.waypoints?.length && (!derived || kind === "structural" ||
        (from === edge.source && target === edge.target))) {
        passages.push(from === edge.source ? edge.waypoints : [...edge.waypoints].reverse());
      }
    }
    return {
      // Retain the taxa of the studies supporting a sign, even in a human-derived view.
      signTaxa: derived ? (selection.studies || [])
        .filter(study => signal.sign && signalAt(row, { kind, studies: [study] }, minimum, primary).sign)
        .map(study => study.species) : [row.species],
      id: row.id, row, source: from, target, kind, tier, reversed, studies: selection.studies, ...signal,
      ...(selection.human_direction ? { human_direction: selection.human_direction } : {}),
      status: derived ? selectedStatus(row, selection) : row.projection_status ?? row.status,
      sourceTier: selectedSourceTier(row, selection),
      passages, methods: [...methods].sort(),
    };
  }
  const steps = [];
  for (const row of connections(atlas, view)) {
    steps.push(step(row, row.match, false));
    if (row.reverse) steps.push(step(row, row.reverse, true));
  }
  return steps;
}

// A common region does not bind the recipients of one step to the senders of the next.
// Match the ordered studies after all traversal filters, including assertion-level grades.
export function routeEvidence(atlas, view, hops) {
  // Unsigned proposals have study taxa too. Keep these separate from sign provenance.
  const evidenceTaxa = [...new Set(hops.flatMap(h => (h.studies || [h.row]).map(s => s.species)).filter(Boolean))].sort();
  const mixedSpecies = new Set(hops.flatMap(h => h.signTaxa).filter(Boolean)).size > 1;
  const relays = hops.slice(1).map((right, i) => {
    const left = hops[i];
    const join = { via: left.target, incoming: left.id, outgoing: right.id, population_continuity: "unverified" };
    if (left.kind !== "directed" || right.kind !== "directed") return { ...join, status: "direction_unresolved" };
    if (view.species === "human-derived") return { ...join, status: "derived" };
    if (left.row.species !== right.row.species) return { ...join, status: "mixed_species" };
    const restricted = [];
    for (const [role, hop] of [["incoming", left], ["outgoing", right]]) {
      const review = hop.row.endpoint_review;
      if (!review) continue;
      if (review.decision !== "study_only") return { ...join, status: "unassessed" };
      restricted.push(role);
    }
    const comparisons = atlas.relay_reviews.filter(r => r.incoming === left.id && r.outgoing === right.id
      && r.species === left.row.species && r.via === left.target && r.via === right.source
      && (r.study_only || []).length === restricted.length && restricted.every((role, i) => r.study_only[i] === role)
      && r[view.primary ? "primary_tier" : "tier"] >= Math.max(2, Number(view.tier)));
    if (!comparisons.length) return { ...join, status: "unassessed" };
    return comparisons.length === 1 ? { ...join, status: "reviewed", review: comparisons[0] }
      : { ...join, status: "reviewed", comparisons };
  });
  const sign = hops.length === 1 && !mixedSpecies && hops[0].sign;
  const netSign = sign === "excitatory" || sign === "inhibitory" ? sign : "indeterminate";
  return { mixedSpecies, evidenceTaxa, relays, netSign };
}

const SIZE = 8;
const byLabel = (a, b) => a.label.localeCompare(b.label, "en") || a.id.localeCompare(b.id, "en");
const pageCount = n => Math.max(1, Math.ceil(n / SIZE));
const pageNumber = (value, n) => Number.isSafeInteger(value) ? Math.max(1, Math.min(value, pageCount(n))) : 1;
const slicePage = (all, page) => all.slice((page - 1) * SIZE, page * SIZE);

// Index existing links once. Only the visible rows × columns become table cells.
// Small plates retain their square layout. Large plates page through linked
// rows. Keep every other region inspectable through the jump control.
export function matrixWindow(atlas, view, matches = plateConnections(atlas, view)) {
  const nodes = Object.values(atlas.layouts[view.circuit].nodes);
  const pairs = new Map(nodes.map(n => [n.id, new Map()]));
  function index(row, col, id) {
    const cells = pairs.get(row);
    if (!cells.has(col)) cells.set(col, []);
    cells.get(col).push(id);
  }
  for (const e of matches) {
    const [row, col] = view.axis === "to" ? [e.target, e.source] : [e.source, e.target];
    index(row, col, e.id);
    if (e.reverse) index(col, row, e.id);
  }
  const large = nodes.length > SIZE;
  nodes.sort(large ? byLabel : (a, b) => a.col - b.col || a.y - b.y);
  const pageable = large ? nodes.filter(n => pairs.get(n.id).size) : nodes;
  const unmatched = large && pairs.get(view.node)?.size === 0;
  const selected = pageable.findIndex(n => n.id === view.node);
  const row = unmatched ? 1 : selected < 0 ? pageNumber(view.row, pageable.length) : 1 + Math.floor(selected / SIZE);
  const rows = unmatched ? nodes.filter(n => n.id === view.node) : slicePage(pageable, row);
  const targets = large ? nodes.filter(n => rows.some(r => pairs.get(r.id).has(n.id))) : nodes;
  if (large) {
    const priority = n => Number(pairs.get(view.node)?.has(n.id) || false);
    targets.sort((a, b) => priority(b) - priority(a) || byLabel(a, b));
  }
  const col = pageNumber(view.col, targets.length);
  return { nodes, rows, columns: slicePage(targets, col), pairs, row, col,
    rowTotal: pageable.length, colTotal: targets.length, large, unmatched };
}

function pager(key, current, total, name) {
  if (total <= SIZE) return "";
  const range = `${(current - 1) * SIZE + 1}–${Math.min(current * SIZE, total)} of ${total}`;
  function step(delta, label, glyph) {
    const page = current + delta;
    const disabled = page < 1 || page > pageCount(total);
    return `<button type="button" class="seg-btn" id="matrix-${key}-${delta < 0 ? "prev" : "next"}"
      data-key="${key}" data-page="${page}" aria-label="${label} ${name.toLowerCase()}" ${disabled ? "disabled" : ""}>${glyph}</button>`;
  }
  return `<div class="matrix-pager">${step(-1, "Previous", "‹")}<span>${name} ${range}</span>${step(1, "Next", "›")}</div>`;
}

export function renderMatrix(wrap, atlas, view, matches, links, change, glyphs) {
  const { nodes, rows, columns, pairs, row, col, rowTotal, colTotal, large, unmatched } = matrixWindow(atlas, view, matches);
  const byId = new Map(links.map(l => [l.id, l]));
  const incoming = view.axis === "to";
  // Preserve the chosen axis in the URL for the next directional view.
  const symmetric = links.length > 0 && links.every(l => l.undirected && (!l.reverse || l.reverse.undirected));
  const [rowName, colName] = symmetric ? ["Rows", "Columns"]
    : incoming ? ["Targets", "Sources"] : ["Sources", "Targets"];
  const empty = unmatched ? `No matches for ${rows[0].label} in this direction. Clear the selection to browse other regions.`
    : !matches.length ? "No connections match these filters. Try a broader filter or inspect a region." : "";
  document.getElementById("matrix-status").textContent = empty ||
    `${rowName}, page ${row} of ${pageCount(rowTotal)}. ${colName}, page ${col} of ${pageCount(colTotal)}.`;
  const region = n => `<button type="button" class="row-inspect-btn" data-inspect="${esc(n.id)}"
    title="${esc(n.label)}" aria-label="Inspect ${esc(n.label)}">${esc(n.short_label || n.label)}</button>`;
  function cellLink(id, row) {
    const link = byId.get(id);
    return row === (incoming ? link.target : link.source) ? link : link.reverse;
  }
  function connection(link) {
    const { id, labels: [step, ...notes] } = link;
    const direction = glyph(link.kind, incoming);
    const glyphText = link.undirected ? direction : `${direction} ${glyphs[link.sign] || "?"}`;
    const title = esc(link.title);
    return `<button type="button" class="adj-cell-btn ${link.dash ? "is-dashed" : ""}" style="--cell-color:${link.color}"
      data-inspect="${esc(id)}" aria-label="${title}" title="${title}">
      <strong>${glyphText} · ${esc(link.tier)}</strong>
      ${link.path && link.undirected && tierNum(link.tier) >= 2 ? "" : `<span>${esc(link.shortLabel)}</span>`}
      <span>${esc(step)}</span>${notes.map(note => `<span class="matrix-pair">${esc(note)}</span>`).join("")}</button>`;
  }
  const body = rows.map(r => {
    const cells = pairs.get(r.id);
    const visible = columns.some(c => cells.has(c.id));
    const content = columns.map(c => {
      const ids = cells.get(c.id);
      if (!ids) return '<td role="cell" class="adj-cell-empty"><span class="sr-only">No match</span><span aria-hidden="true">—</span></td>';
      const faces = ids.map(id => cellLink(id, r.id));
      const prefix = faces.every(link => link.undirected) ? "With" : incoming ? "From" : "To";
      return `<td role="cell"><span class="matrix-small">${prefix} ${esc(c.label)}</span>${faces.map(connection).join("")}</td>`;
    }).join("");
    const noMatch = cells.size ? "See other columns" : "No matches";
    return `<tr role="row" class="${view.node === r.id ? "matrix-selected" : ""}">
      <th role="rowheader" scope="row">${region(r)}${visible ? "" : `<small class="matrix-note">${noMatch}</small>`}</th>${content}</tr>`;
  }).join("");
  const options = [...nodes].sort(byLabel).map(n =>
    `<option value="${esc(n.id)}" ${n.id === view.node ? "selected" : ""}>${esc(n.label)}${pairs.get(n.id).size ? "" : " · No matches"}</option>`).join("");
  const focused = wrap.contains(document.activeElement) ? document.activeElement.id : "";
  wrap.innerHTML = `<div class="matrix-tools">
    <select id="matrix-axis" aria-label="Row direction" ${symmetric ? "hidden disabled" : ""}>
      <option value="from">Rows · Sources</option><option value="to" ${incoming ? "selected" : ""}>Rows · Targets</option>
    </select>
    <select id="matrix-jump" aria-label="Find a matrix row"><option value="">${view.node ? "Clear selection" : "Jump to region"}</option>${options}</select>
    ${unmatched ? "" : pager("row", row, rowTotal, "Rows")}${pager("col", col, colTotal, "Columns")}
    </div>
    <p class="matrix-summary">${empty ? esc(empty) : large
      ? `${rowTotal} of ${nodes.length} regions have matching rows. Jump to any region to inspect it.`
      : symmetric ? "" : "Select a region or connection to inspect its evidence."}
      ${!empty && links.some(l => l.undirected && l.reverse?.undirected)
        ? "Mirrored ●—● cells show one undirected link." : ""}
      ${links.some(link => link.path?.human_applicability === "incomplete_mapping" && link.labels.length > 1)
        ? "“Direct or equivalent” includes human structure. Inferring direction from animal studies requires equivalent mappings for both regions." : ""}</p>
    ${rows.length ? `
    <table role="table" class="adj-matrix">
      <caption class="sr-only">${rowName} by ${colName.toLowerCase()}. Structural connections appear in both positions.</caption>
      <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">${rowName} ↓<br>${colName} →</th>
      ${columns.map(c => `<th role="columnheader" scope="col">${region(c)}</th>`).join("")}</tr></thead>
      <tbody role="rowgroup">${body}</tbody>
    </table>` : ""}`;
  wrap.querySelector("#matrix-jump").onchange = e => change("node", e.target.value);
  wrap.querySelector("#matrix-axis").onchange = e => change("axis", e.target.value);
  wrap.querySelectorAll("[data-page]").forEach(btn => {
    btn.onclick = () => change(btn.dataset.key, Number(btn.dataset.page));
  });
  if (focused) {
    const control = document.getElementById(focused);
    const next = control?.disabled ? control.closest(".matrix-pager").querySelector(":enabled") : control;
    next?.focus({ preventScroll: true });
  }
}

// Breadth-first, bounded simple paths. Exhausting a budget is a partial search,
// even when the prefix contains no matches.
export function tracePaths(steps, { src, tgt, hops }, { results = 20, expansions = 20000 } = {}) {
  const found = [];
  if (src === tgt) return { phase: "same", found };
  const adj = new Map();
  for (const step of steps) {
    if (!adj.has(step.source)) adj.set(step.source, []);
    adj.get(step.source).push(step);
  }
  const queue = [{ nodes: [src], hops: [] }];
  for (let i = 0; i < queue.length; i++) {
    if (i >= expansions) return { phase: "limited", found };
    const path = queue[i];
    if (path.hops.length >= Number(hops)) continue;
    for (const h of adj.get(path.nodes.at(-1)) || []) {
      if (path.nodes.includes(h.target)) continue;
      // A specimen-scoped projection may answer only this one-step question.
      if (h.human_direction && (path.hops.length || h.target !== tgt)) continue;
      const next = { nodes: [...path.nodes, h.target], hops: [...path.hops, h] };
      if (h.target === tgt) {
        found.push(next);
        if (found.length === results) return { phase: "capped", found };
      } else if (next.hops.length < Number(hops)) queue.push(next);
    }
  }
  return { phase: found.length ? "complete" : "empty", found };
}
