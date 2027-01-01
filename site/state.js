import { matrixWindow } from "./matrix.js";

// Atlas navigation is local to this tab. This module has no DOM, storage or history effects.
// Each public control maps a link parameter to its HTML id suffix. Private inputs never enter a view.
import { studyProfile } from "./studies.js";

const LEDGER_TAB = 'ledger'; // Public tab slug, unrelated to private provenance fields.
export const fields = {
  wiring: { circuit: "circuit", species: "species", color: "color-by", tier: "tier", primary: "primary-only", hide: "supported-only", scope: "scope" },
  tracer: { src: "source", tgt: "target", species: "species", hops: "hops", tier: "tier", mode: "mode", primary: "primary", scope: "scope" },
  clouds: { side: "side", cells: "cells" },
  systems: { system: "filter", eye: "eye", field: "field", clock: "clock", compare: "compare",
    level: "level", model: "model", domain: "domain", age: "age", design: "design", sex: "sex", turn: "turn", lit: "lit", band: "band", state: "state", cutoff: "cutoff", phase: "phase", baseline: "baseline", angle: "angle", frame: "frame", odor: "odor", stimulus: "stimulus", participant: "participant", second: "second", animal: "animal", trial: "trial", holdout: "holdout", hand: "hand", finger: "finger", mask: "mask", person: "person", voxel: "voxel", study: "study", target: "target", reacher: "reacher", cycle: "cycle", lap: "lap", prominence: "prominence", anchor: "anchor", population: "population" },
  research: { question: "question", assume: "assume", origin: "origin", check: "check" },
  ledger: { q: "query", status: "status", tier: "tier", evidence: "evlevel", depth: "depth", access: "access-only" },
  telemetry: {},
};

// Keep old link parameters readable in the research edition only.
const replayFields = new Set([
  "hand", "finger", "mask", "person", "voxel", "lap", "prominence", "study", "target",
  "reacher", "cycle", "participant", "second", "angle", "frame", "phase", "baseline", "cutoff",
]);
const publicFields = { ...fields, systems: Object.fromEntries(
  Object.entries(fields.systems).filter(([key]) => !replayFields.has(key))
) };
export function fieldsFor(atlas) {
  return atlas.manifest.distribution === "research" ? fields : publicFields;
}

export const browseGroups = Object.freeze({
  wiring: "Circuit plates", systems: "Systems and studies", research: "Research questions",
  tracer: "Example pathways", clouds: "Value clouds",
});

function searchState(phase, text = "", group = "") {
  return { phase, text, group, open: phase !== "closed" };
}

export function tracePreset(example) {
  return { src: example.source, tgt: example.target, species: example.species,
    hops: String(example.max_hops), tier: String(example.min_tier), mode: example.mode || "any", primary: false, scope: "all" };
}

function questionSources(atlas, id) {
  const index = atlas.evidence;
  const uses = index.uses.filter(u => u.questions?.includes(id));
  const pubs = [...new Set(uses.map(u => u.publication))];
  const samples = [...new Set(uses.map(u => u.sample).filter(Boolean))];
  const materials = Object.keys(index.materials).filter(k => atlas.impacts[k].questions.includes(id));
  // Append analysis IDs so old links with an implicit first source keep their meaning.
  const analyses = Object.keys(index.analyses).filter(k => index.analyses[k].question === id);
  return { uses, pubs, samples, materials, analyses, ids: [...materials, ...pubs, ...samples, ...analyses] };
}

// The private draft form can check an inspector target without rendering the atlas.
export function inspectionTargets(atlas, assertions, observationIds) {
  const groups = [atlas.nodes, atlas.edges, atlas.assays, atlas.values];
  const claims = assertions ?? groups.flatMap(group => group.flatMap(row => row.assertions || []));
  const ids = new Set(observationIds ?? atlas.value_clouds.flatMap(c =>
    (c.observations || []).filter(r => r.comparison).map(r => r.id)));
  for (const rows of [...groups, claims, atlas.homology, atlas.derived_human_pathways]) {
    for (const row of rows) ids.add(row.id);
  }
  return ids;
}

export function createModel(atlas, assertions, controls, observations) {
  const defaults = {};
  for (const [tab, group] of Object.entries(controls)) {
    defaults[tab] = Object.fromEntries(Object.entries(group).map(([k, spec]) => [k, spec.initial]));
  }
  Object.assign(defaults.tracer, tracePreset(atlas.trace_examples[0]));
  Object.assign(defaults.wiring, { node: "", mode: "schematic", zoom: 100, axis: "from", row: 1, col: 1 });
  defaults.ledger.page = 1;
  defaults.clouds.cloud = atlas.value_clouds.find(c => c.measures === "human.cerebellum.purkinje_cell_count")?.measures
    || atlas.value_clouds[0]?.measures || "";
  const sources = new Map(atlas.research_questions.map(q => [q.id, questionSources(atlas, q.id)]));
  defaults.research.check = "";
  defaults.research.origin = sources.get(defaults.research.question).ids[0] || "";
  const inspectable = inspectionTargets(atlas, assertions, observations.keys());
  return { atlas, assertions, controls, defaults, sources, inspectable };
}

export function studySample(atlas, assay) {
  const c = assay.assertions[0].citations[0];
  return atlas.references[c.ref]?.samples?.[c.sample];
}

function coversAge(atlas, assay, years) {
  const age = studySample(atlas, assay)?.age;
  if (!age || age === "unknown") return false;
  const units = years * { years: 1, months: 12, weeks: 365.25 / 7, days: 365.25 }[age.unit];
  return age.min <= units && units <= age.max;
}

function sleepScope(event) {
  return event.aggregation === "single" ? event.states[0] : event.aggregation;
}

// A system owns its filters. The cutoff is meaningful only while its replay is visible.
export function systemView(model, view) {
  const assays = model.atlas.assays.filter(a => a.system === view.system);
  const profile = studyProfile(view.system);
  const enabled = new Set(assays.length ? ["level", ...profile.filters] : []);
  // The guide compares separate studies. Only the pupil study shares its controls.
  if (view.system === "light") {
    for (const key of ["eye", "field", "lit", "band", "clock", "compare"]) enabled.add(key);
  }
  const filters = { ...model.defaults.systems, system: view.system };
  for (const key of enabled) filters[key] = view[key];
  // Restrict the endpoint menu to the stimulus, including on a restored link.
  let eligible = assays;
  if (enabled.has("odor") && filters.odor !== "all") {
    eligible = assays.filter(a => a.odor.stimulus === filters.odor);
  } else if (enabled.has("stimulus") && filters.stimulus !== "all") {
    eligible = assays.filter(a => a.pain.stimulus === filters.stimulus);
  }
  const levels = new Set(eligible.map(a => a.level));
  if (!levels.has(filters.level)) filters.level = "all";
  const matches = (key, value) => filters[key] === "all" || filters[key] === value;
  const visible = eligible.filter(a => matches("level", a.level) && matches("model", a.model) &&
    matches("state", a.sleep_event && sleepScope(a.sleep_event)) && matches("domain", a.task_context?.domain) &&
    matches("design", a.lifespan?.design) && matches("sex", a.lifespan?.sex_analysis) &&
    (!filters.age || coversAge(model.atlas, a, Number(filters.age))));
  // Public links retain study filters even if a replay or its review is local-only.
  const node = model.atlas.nodes.find(n => n.id === view.system);
  if (node?.replay_withheld) return { filters, enabled, assays, visible, levels, profile };
  if (visible.some(a => a.id === "assay-thirst-glut")) {
    for (const key of ["anchor", "population"]) {
      enabled.add(key);
      filters[key] = view[key];
    }
  }
  if (visible.some(a => a.id === "assay-nav-paired")) {
    enabled.add("lap");
    const { frames } = node.navigation_replay.example;
    if (frames.some(f => String(f.lap) === view.lap)) filters.lap = view.lap;
  }
  if (visible.some(a => a.id === "assay-nav-scan")) {
    enabled.add("prominence");
    filters.prominence = view.prominence;
  }
  if (visible.some(a => ["reach_adaptation", "reach_retention"].includes(a.level))) {
    for (const key of ["study", "target", "reacher", "cycle"]) enabled.add(key);
    const groups = node.reach_replay.studies[view.study].groups;
    filters.study = view.study;
    if (Object.hasOwn(groups, view.target)) filters.target = view.target;
    const size = groups[filters.target].people.length;
    if (filters.target === view.target && /^[1-9]\d*$/.test(view.reacher) && +view.reacher <= size) filters.reacher = view.reacher;
    if (/^[1-9]\d*$/.test(view.cycle) && +view.cycle <= 100) filters.cycle = view.cycle;
  }
  const peaks = visible.some(a => a.id === "assay-touch-peaks");
  const prediction = visible.some(a => a.id === "assay-touch-transfer");
  if (peaks || prediction) {
    for (const key of ["hand", "finger", "mask", ...(prediction ? ["person"] : [])]) {
      enabled.add(key);
      filters[key] = view[key];
    }
    if (peaks && /^(0|[1-9]\d*)$/.test(view.voxel) && +view.voxel < 169) filters.voxel = view.voxel;
  }
  if (visible.some(a => a.id === "assay-ibl-shift")) {
    enabled.add("animal");
    enabled.add("trial");
    filters.animal = view.animal;
    if (/^-?\d+$/.test(view.trial) && +view.trial >= -5 && +view.trial <= 19) {
      filters.trial = String(+view.trial);
    }
  }
  if (visible.some(a => a.id === "assay-ibl-models")) {
    enabled.add("holdout");
    filters.holdout = view.holdout;
  }
  if (visible.some(a => a.id.startsWith("assay-baro-posture-"))) {
    enabled.add("participant");
    enabled.add("second");
    filters.participant = view.participant;
    if (/^-?\d+$/.test(view.second) && +view.second >= -10 && +view.second <= 30) {
      filters.second = String(+view.second);
    }
  }
  if (visible.some(a => a.id === "assay-spindle-consensus")) {
    enabled.add("cutoff");
    filters.cutoff = view.cutoff;
  }
  if (visible.some(a => a.level === "place_estimate")) {
    enabled.add("angle");
    enabled.add("frame");
    filters.frame = view.frame;
    // A second turn is a different place. Accept only published rows in this frame.
    const grid = node.cochlear_maps.maps[filters.frame];
    if (grid.some(row => String(row.degrees) === view.angle)) filters.angle = view.angle;
  }
  if (visible.some(a => a.id === "assay-clock-pulse")) {
    enabled.add("phase");
    enabled.add("baseline");
    // A half-open day has just one midnight. Only accept grid-aligned finite offsets.
    const hours = Number(view.phase);
    if (/^[+-]?(?:\d+|\d*\.\d+)$/.test(view.phase) && Number.isSafeInteger(hours * 4)) {
      filters.phase = String(((hours % 24 + 36) % 24) - 12);
    }
    filters.baseline = view.baseline;
  }
  return { filters, enabled, assays, visible, levels, profile };
}

export const PAGE_SIZE = 35;

export function ledgerQuery(state) {
  return state.tab === LEDGER_TAB ? state.views.ledger.q.trim().toLowerCase() : "";
}

export function ledgerDepth(state) {
  return state.tab === LEDGER_TAB ? state.views.ledger.depth : "all";
}

// Include abstentions and dissent. When a query matches a reference,
// the depth must match a reader on that very citation.
export function matchingCitations(a, query, depth = "all") {
  const citations = a.citations || [];
  const references = query ? citations.filter(c => c.ref.toLowerCase().includes(query)) : [];
  if (depth === "all") return references;
  return (references.length ? references : citations).filter(c =>
    c.readers?.some(r => r.source_read === depth));
}

export function ledgerView(assertions, view) {
  const q = view.q.trim().toLowerCase();
  const filtered = assertions.filter(a => {
    if (view.status !== "all" && a.status !== view.status) return false;
    if (view.tier !== "all" && !String(a.tier || "T0").startsWith(view.tier)) return false;
    if (view.evidence !== "all" && a.evidence_level !== view.evidence) return false;
    if (view.depth !== "all" && !matchingCitations(a, q, view.depth).length) return false;
    if (view.access && !a.access_limited) return false;
    if (!q) return true;
    const hay = [a.id, a._itemId, a.text, a.species, ...(a.citations || []).map(c => c.ref)];
    return hay.join(" ").toLowerCase().includes(q);
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Number.isSafeInteger(view.page) && view.page > 0 ? Math.min(view.page, totalPages) : 1;
  return { page, totalPages, filtered };
}

function normalize(model, tab, input) {
  const defaults = model.defaults[tab];
  const v = { ...defaults };
  for (const [key, spec] of Object.entries(model.controls[tab])) {
    const value = input[key];
    if (typeof value === typeof defaults[key] && (!spec.options || spec.options.includes(value))) v[key] = value;
  }
  if (tab === "wiring" || tab === "tracer") {
    if (v.species !== "human-derived") {
      v.scope = defaults.scope;
      if (tab === "wiring") v.color = defaults.color;
    }
  }
  switch (tab) {
    case "wiring": {
      const nodes = model.atlas.layouts[v.circuit].nodes;
      if (input.node && Object.hasOwn(nodes, input.node)) v.node = input.node;
      if (input.mode === "matrix") {
        v.mode = input.mode;
        if (input.axis === "to") v.axis = "to";
        const page = matrixWindow(model.atlas, { ...v, row: input.row, col: input.col });
        v.row = page.row;
        v.col = page.col;
      }
      if ([75, 100, 125, 150, 175, 200].includes(input.zoom)) v.zoom = input.zoom;
      break;
    }
    case "systems":
      if (v.age && (!/^(?:\d+|\d*\.\d+)(?:e[+-]?\d+)?$/i.test(v.age) || !Number.isFinite(Number(v.age)))) v.age = "";
      return systemView(model, v).filters;
    case "research": {
      const question = model.atlas.research_questions.find(q => q.id === v.question);
      v.check = question.robustness?.checks?.some(c => c.id === input.check) ? input.check : "";
      if (!question.impact?.scenario) v.assume = false;
      const { ids } = model.sources.get(v.question);
      v.origin = ids.includes(input.origin) ? input.origin : ids[0] || "";
      break;
    }
    case "clouds": {
      const selected = model.atlas.value_clouds.find(c => c.measures === input.cloud);
      if (selected) v.cloud = selected.measures;
      if (!selected?.comparison_only) v.side = v.cells = "all";
      break;
    }
    case LEDGER_TAB:
      v.q = v.q.replace(/[\r\n]/g, "");
      v.page = ledgerView(model.assertions, { ...v, page: input.page }).page;
      break;
  }
  return v;
}

const emptyProbe = { text: "", submitted: false };
export function initialState(model, theme = "light dark") {
  return { theme, tab: "wiring", views: model.defaults, inspect: null, scenarioExpanded: false, copy: null,
    search: searchState("closed"), probe: emptyProbe };
}

// Deserialize a complete view from its own defaults. A partial link must never inherit
// the previous viewer's filters, selected evidence or hypothetical assumptions.
function readLink(model, hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const requested = params.get("tab");
  const tab = Object.hasOwn(fields, requested) ? requested : "wiring";
  const view = {};
  for (const [key, fallback] of Object.entries(model.defaults[tab])) {
    if (!params.has(key)) continue;
    const value = params.get(key);
    if (typeof fallback === "boolean") view[key] = ["0", "1"].includes(value) ? value === "1" : fallback;
    else view[key] = typeof fallback === "number" ? Number(value) : value;
  }
  const inspect = params.get("inspect");
  return { tab, view, inspect: model.inspectable.has(inspect) ? inspect : null };
}

export function linkFor(model, state) {
  const { tab, views, inspect } = state;
  const params = new URLSearchParams({ tab });
  const defaults = model.defaults[tab];
  for (const [key, value] of Object.entries(views[tab])) {
    const fallback = tab === "research" && key === "origin"
      ? model.sources.get(views.research.question).ids[0] || "" : defaults[key];
    if (!["circuit", "src", "tgt", "question", "cloud"].includes(key) && value === fallback) continue;
    params.set(key, typeof value === "boolean" ? String(Number(value)) : String(value));
  }
  if (inspect) params.set("inspect", inspect);
  return `#${params}`;
}

// Start from defaults so even future ledger filters stay out of a claim-only link.
export function ledgerClaimLink(model, state) {
  const { tab, inspect } = state;
  if (tab !== LEDGER_TAB || !inspect || !model.assertions.some(a => a.id === inspect)) return "";
  return linkFor(model, { tab, inspect, views: model.defaults });
}

// User actions edit a view. History and shared links restore a whole view in one step.
// The previous state, the reference data and inactive views are never mutated.
export function transition(model, state, action) {
  // The theme is available while the atlas data is still loading.
  if (action.type === "theme") {
    const theme = ["light", "dark"].includes(action.value) ? action.value : "light dark";
    return { ...state, theme };
  }
  let { tab, inspect, search, probe } = state;
  let view = state.views[tab];
  switch (action.type) {
    case "navigate":
    case "link":
      ({ tab, view, inspect } = readLink(model, action.hash));
      break;
    case "tab":
      if (!Object.hasOwn(fields, action.tab)) return state;
      tab = action.tab;
      view = state.views[tab];
      inspect = null;
      break;
    case "inspect":
      if (!model.inspectable.has(action.id)) return state;
      inspect = action.id;
      break;
    case "close":
      inspect = null;
      break;
    case "copy":
      return { ...state, copy: { token: action.token, button: action.button, phase: "pending" } };
    case "copied":
    case "copyFailed":
    case "expireCopy":
      if (!state.copy || state.copy.token !== action.token) return state;
      if (action.type === "expireCopy") {
        return state.copy.phase === "pending" ? state : { ...state, copy: null };
      }
      if (state.copy.phase !== "pending") return state;
      return { ...state, copy: { ...state.copy, phase: action.type } };
    case "scenario":
      return { ...state, scenarioExpanded: action.expanded };
    case "search":
      if (inspect) return state;
      return { ...state, search: searchState(action.text.trim().length >= 2 ? "results" : "closed", action.text) };
    case "browse":
      if (inspect || (action.group && !Object.hasOwn(browseGroups, action.group))) return state;
      return { ...state, search: action.group ? searchState("group", "", action.group) : searchState("browse") };
    case "dismissSearch":
      return search.open ? { ...state, search: searchState("closed", search.text) } : state;
    case "probe":
      if (tab !== "clouds") return state;
      return { ...state, probe: { text: action.text, submitted: action.submit === true } };
    case "cloud":
      tab = "clouds";
      view = { ...model.defaults.clouds, cloud: action.measure };
      probe = emptyProbe;
      inspect = null;
      break;
    case "preset":
      tab = "tracer";
      view = tracePreset(action.example);
      inspect = null;
      break;
    case "resetFilters":
      if (tab !== "wiring") return state;
      view = { ...model.defaults.wiring, circuit: view.circuit, node: view.node, zoom: view.zoom, mode: view.mode, axis: view.axis };
      break;
    case "resetStudies":
      if (tab !== "systems") return state;
      view = { ...model.defaults.systems, system: view.system };
      break;
    case "followPlate":
      if (tab !== "wiring") return state;
      view = { ...view, circuit: action.circuit, row: 1, col: 1 };
      break;
    case "change": {
      const { key, value } = action;
      if (!Object.hasOwn(view, key)) return state;
      if (tab === "systems" && ["study", "target"].includes(key)) {
        view = { ...view, reacher: model.defaults.systems.reacher };
      }
      if (tab === "systems" && ["hand", "finger", "mask"].includes(key)) {
        view = { ...view, voxel: model.defaults.systems.voxel };
      }
      if (tab === "systems" && key === "system") view = model.defaults.systems;
      if (tab === "research" && key === "question") view = { ...model.defaults.research, origin: "" };
      if (tab === LEDGER_TAB && key !== "page") view = { ...view, page: 1 };
      if (tab === "wiring") {
        if (key === "circuit" || key === "row") view = { ...view, node: "" };
        if (!["col", "color", "zoom"].includes(key)) view = { ...view, row: 1, col: 1 };
      }
      view = { ...view, [key]: value };
      break;
    }
    default:
      throw new Error(`Unknown atlas action: ${action.type}`);
  }
  if (search.open) search = searchState("closed", search.text);
  let views = state.views;
  if (view !== views[tab]) {
    const next = normalize(model, tab, view);
    if (Object.keys(next).some(k => next[k] !== views[tab][k])) views = { ...views, [tab]: next };
  }
  if (views.clouds.cloud !== state.views.clouds.cloud) probe = emptyProbe;
  const scenarioExpanded = state.scenarioExpanded && views.research.question === state.views.research.question;
  const copy = tab === state.tab && inspect === state.inspect && views === state.views ? state.copy : null;
  return { ...state, tab, views, inspect, search, probe, scenarioExpanded, copy };
}

// A paper set aside in Coverage remains local to this browser view. An
// ineligible choice resets to the full cohort rather than testing another paper.
export function paperSelection(report, input = {}) {
  const tier = Object.hasOwn(report.levels, input.tier) ? String(input.tier) : "2";
  const level = report.levels[tier];
  const choices = Object.keys(level.results);
  const id = choices.includes(input.id) ? input.id : "";
  return { tier, level, choices, id, cleared: Boolean(input.id && !id) };
}
