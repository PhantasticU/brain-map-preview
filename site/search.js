// One catalogue for direct navigation and inspection. Index once per bundle so a
// keystroke never walks study metadata or re-reads the source titles.
import { cleanLabel, esc, reviewNote, reviewSummary, speciesName, speciesBasis, MYELIN_MARKERS, relationScopeText } from "./labels.js";
import { directionLabel, edgeGlyph, humanDirection } from "./matrix.js";
import { browseGroups as groups, tracePreset } from "./state.js";

const normalize = value => String(value).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
  .replace(/[_–—-]+/g, " ").replace(/\s+/g, " ").trim();

// Keep investigation reports discoverable without making them assertion citations.
function reportTerms(entry) {
  const terms = [entry.id, entry.label, entry.doi, "https://doi.org/" + entry.doi];
  if (entry.pmid) terms.push("PMID " + entry.pmid);
  if (entry.correction) terms.push("erratum correction", entry.correction.doi, "https://doi.org/" + entry.correction.doi);
  return terms;
}

// The LC papers are attached to quantitative observations. Keep each citation
// together so a name from one paper cannot match a DOI from another.
const historyIndexes = new WeakMap();
function historyIndex(atlas) {
  if (historyIndexes.has(atlas)) return historyIndexes.get(atlas);
  const observations = new Map(atlas.value_clouds.flatMap(c => c.observations.map(o => [o.id, o.ref])));
  const index = new Map();
  for (const q of atlas.research_questions) {
    const h = q.investigation;
    if (!h) continue;
    const reports = (h.entries || []).map(e => ({
      label: e.label + (e.correction ? " and correction" : ""), terms: normalize(reportTerms(e).join(" ")),
    }));
    const refs = new Set(h.milestones?.flatMap(m => m.refs));
    for (const id of refs) {
      const ref = atlas.references[id] || observations.get(q.sources.find(s => s.ref === id)?.target);
      if (!ref) continue;
      const notices = (ref.integrity?.notices || []).map(n => n.replace(/^(erratum|correction):/, ""));
      const terms = [id, ref.year, ref.authors?.[0], ref.pmid && "PMID " + ref.pmid,
        ...[ref.doi, ...notices].filter(Boolean).map(doi => "https://doi.org/" + doi)];
      reports.push({ label: id, terms: normalize(terms.filter(Boolean).join(" ")), title: ref.title });
    }
    index.set(q, reports);
  }
  historyIndexes.set(atlas, index);
  return index;
}

export function investigationMatches(atlas, text) {
  const query = normalize(text);
  if (query.length < 3 || /^\d{1,4}$/.test(query)) return [];
  const words = query.split(" ");
  const matches = [];
  for (const [question, rows] of historyIndex(atlas)) {
    const reports = rows.filter(r => words.every(word => r.terms.includes(word)));
    if (reports.length) matches.push({ question, reports });
  }
  return matches;
}

export function catalogue({ atlas, assertions }, assayScope) {
  const records = [];
  function add(title, sub, keywords, target, identifiers = []) {
    const ids = identifiers.filter(v => typeof v === "string").map(v => v.toLowerCase());
    const terms = normalize([title, target.id, ...ids, ...keywords].join(" "));
    records.push({ title, sub, terms, ids, label: normalize(title), ...target });
  }
  const view = (tab, fields) => ({ tab, hash: "#" + new URLSearchParams({ tab, ...fields }) });
  const nodes = new Map(atlas.nodes.map(n => [n.id, n]));
  for (const [id, layout] of Object.entries(atlas.layouts)) {
    const { title, index, subtitle } = layout.plate;
    add(title, `${index} · ${Object.keys(layout.nodes).length} regions`, [id, subtitle, index], view("wiring", { circuit: id }));
  }
  add("Follow the light", "Compare vision, pupil responses and the body clock",
    ["visual field retina chiasm LGN layers pupil response circadian melatonin"], view("systems", { system: "light" }));
  for (const [compare, study] of Object.entries(atlas.light_comparisons ?? {})) {
    add(study.title, "Follow the light · Compare studies", [study.branch, ...study.sources.flatMap(s =>
      [s.label, s.ref, atlas.references[s.ref]?.authors?.[0], s.route])],
      view("systems", { system: "light", compare }));
  }
  for (const s of atlas.systems) {
    const assays = atlas.assays.filter(a => a.system === s.id);
    add(s.title, assays.length ? `System · ${assays.length} study comparisons` : "System overview",
      [s.id, ...(nodes.get(s.id)?.aliases || [])], view("systems", { system: s.id }));
  }
  for (const q of atlas.research_questions) {
    const keywords = [q.id, q.node, q.question, nodes.get(q.node)?.label];
    for (const f of q.findings || []) keywords.push(f.id, f.observation, f.locator, f.analysis);
    if (q.investigation) {
      const h = q.investigation;
      keywords.push("investigation history", h.conclusion, h.next_check,
        ...(h.milestones || []).flatMap(step => [step.observed, step.limit]),
        ...historyIndex(atlas).get(q).flatMap(r => [r.terms, r.title]));
    }
    const trace = q.contact_trace;
    if (trace) {
      keywords.push("retina synapse ribbon", ...trace.morphology.probes.map(p => p.segment));
      for (const s of [...trace.candidate_sites, trace.control]) keywords.push(s.id, s.source, s.target, s.pre, s.post);
    }
    const leads = q.findings?.length ? ` · ${q.findings.length} research lead${q.findings.length === 1 ? "" : "s"}` : "";
    const { access } = atlas.question_states[q.id];
    const label = access === "table" ? "Research · Aggregate table · Full review available locally"
      : access === "sources" ? "Research · Summary and sources · Full review available locally"
      : `Research · ${cleanLabel(q.work)} · ${cleanLabel(q.status)} answer${leads}`;
    const h = q.investigation;
    const detail = h?.entries ? h.entries.map(e => e.label).join(", ") : h?.as_of;
    add(q.title, h ? `${label} · Investigation history · ${detail}` : label,
      keywords, view("research", { question: q.id }));
    for (const c of q.robustness?.checks || []) {
      add(c.choice, `Analytical robustness · ${c.endpoint}`, ["analytical robustness", c.label, c.endpoint, c.analysis, c.kind],
        { ...view("research", { question: q.id, check: c.id }), kind: "check", id: c.id });
    }
  }
  for (const e of atlas.trace_examples) {
    const { src, tgt, hops, tier, species, mode } = tracePreset(e);
    add(e.label, "Pathway tracer", [src, tgt], view("tracer", { src, tgt, hops, tier, species, ...(mode === "any" ? {} : { mode }) }));
  }
  for (const c of atlas.value_clouds) {
    add(cleanLabel(c.measures.replace(/^human\./, "").replaceAll(".", " — ")),
      `Value cloud · ${c.n_observations} observations`, [c.measures], view("clouds", { cloud: c.measures }));
  }
  for (const n of atlas.nodes) {
    add(cleanLabel(n.label), `${cleanLabel(n.kind)} · ${n.status} · source ${n.verification.tier}`,
      n.aliases || [], { id: n.id, kind: "node" }, Object.values(n.xrefs || {}));
  }
  for (const h of atlas.homology || []) {
    add(h.object.label + " · " + speciesName(h.subject_species) + " to " + speciesName(h.object_species),
      "Species mapping · " + h.correspondence + " proposed · source " + h.verification.tier,
      [h.subject.label, h.subject_species, h.object_species],
      { id: h.id, kind: "homology" }, [h.subject.id, h.object.id, h.subject.atlas, h.object.atlas]);
  }
  const caution = claims => {
    const note = reviewNote(claims);
    return note ? " · " + note : "";
  };
  const directionLimits = new Map();
  for (const e of atlas.edges) {
    const direction = humanDirection(e);
    if (e.direction_review) {
      for (const id of e.direction_review.claims) directionLimits.set(id, `direction inferred from anatomy · connection T${e.connection_tier}`);
    } else if (direction?.state === "admitted") {
      directionLimits.set(direction.observations[0].claim, directionLabel(direction));
    }
    const scope = relationScopeText(e) || (e.result === "absent" ? "Reported absent" : e.result === "ambiguous" ? "Ambiguous result" :
      e.direction_review ? "Inferred from anatomy" :
      direction === null ? "Direction held" : direction?.state === "admitted" ? directionLabel(direction) :
      e.endpoint_review ? (e.endpoint_review.decision === "study_only" ? "Study only" : "Endpoint held") :
      `Relation ${e.projection_status}`);
    add(`${cleanLabel(e.source)} ${edgeGlyph(e)} ${cleanLabel(e.target)}`,
      `${cleanLabel(e.relation)} · ${speciesName(e.species)} · ${scope} · report ${e.status} · source ${e.verification.tier}${e.connection_tier != null ? ` · connection T${e.connection_tier}` : ` · association T${e.association_tier}`}${caution(e.assertions)}`,
      [e.relation, nodes.get(e.source)?.label, nodes.get(e.target)?.label, e.endpoint_review?.observed, e.endpoint_review?.decision], { id: e.id, kind: "edge" });
  }
  for (const a of atlas.assays) {
    const tags = [a.projection, a.thirst, a.pain, a.odor, a.genetic_variant, a.tonotopy, a.light, a.sleep_event, a.task_context, a.reflex, a.lifespan]
      .flatMap(o => Object.values(o || {})).flat().filter(v => typeof v === "string");
    const citations = a.assertions.flatMap(r => r.citations.flatMap(c => [c.ref, atlas.references[c.ref]?.title]));
    add(a.label, `Study · ${assayScope(a)} · source ${a.verification.tier}`,
      [a.preparation, a.tracer?.substance, a.tonotopy && "tonotopy tonotopic", MYELIN_MARKERS[a.lifespan?.marker],
       ...tags, ...citations, ...a.assertions.map(r => r.text)], { id: a.id, kind: "study" });
  }
  for (const a of assertions) {
    const boundary = directionLimits.has(a.id)
      ? ` · ${directionLimits.get(a.id)}`
      : a.context_only ? " · context only" : "";
    const basis = a.species_basis === "not_stated" ? ` · ${speciesBasis(a)}` : "";
    add(a.text, `Claim · ${speciesName(a.species)}${basis} · source ${a.tier}${boundary} · ${reviewSummary(a)}${caution([a])}`, [],
      { id: a.id, kind: "claim", owner: a._itemId });
  }
  return records;
}

export function matches(records, text) {
  const raw = text.trim().toLowerCase();
  if (/^(?:uberon|mba|hba|chebi|hgnc|cl):[0-9]+$/.test(raw)) {
    return records.filter(r => r.ids.includes(raw)).slice(0, 24);
  }
  const query = normalize(text);
  const words = query.split(" ");
  // A copied identifier must always win, even when it names a claim under a popular topic.
  const exact = records.find(r => r.id?.toLowerCase() === raw);
  if (!query) return exact ? [exact] : [];
  const score = r => r === exact ? 0 : r.label === query ? 1 : r.label.startsWith(query) ? 2 :
    r.label.includes(query) ? 3 : r.terms.includes(query) ? 4 : 5;
  const candidates = records.filter(r => words.every(word => r.terms.includes(word))).sort((a, b) => score(a) - score(b));
  const parentMatches = new Set(candidates.filter(r => !r.owner && r.id).map(r => r.id));
  const hits = [], counts = new Map();
  for (const hit of candidates) {
    const kind = hit.kind || "destination";
    const used = counts.get(kind) || 0;
    if (used >= 6 || (hit !== exact && parentMatches.has(hit.owner))) continue;
    counts.set(kind, used + 1);
    hits.push(hit);
    if (hits.length === 24) break;
  }
  return hits;
}

export function setupSearch(model, dispatch, state, assayScope) {
  const records = catalogue(model, assayScope);
  const input = document.getElementById("global-search");
  const box = document.getElementById("global-search-results");
  const status = document.getElementById("search-status");
  const compact = matchMedia("(max-width: 740px)");
  const label = () => { input.placeholder = compact.matches ? "Search atlas" : "Search or browse the atlas"; };
  compact.addEventListener("change", label);
  label();
  const show = () => dispatch(input.value.trim() ? { type: "search", text: input.value } : { type: "browse" });
  const dismiss = () => dispatch({ type: "dismissSearch" });
  const items = () => [...box.querySelectorAll(".search-hit")];
  input.addEventListener("input", ev => {
    if (!ev.isComposing) dispatch({ type: "search", text: input.value });
  });
  input.addEventListener("compositionend", () => dispatch({ type: "search", text: input.value }));
  input.addEventListener("click", show);
  document.addEventListener("keydown", ev => {
    if (state().inspect || ev.isComposing || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    if (ev.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(ev.target.tagName)) {
      ev.preventDefault();
      input.focus();
      input.select();
      show();
    } else if (ev.key === "Escape" && state().search.open) {
      ev.preventDefault();
      dismiss();
      input.focus();
    }
  });
  input.addEventListener("keydown", ev => {
    if (!["ArrowDown", "ArrowUp", "Enter"].includes(ev.key) || ev.isComposing) return;
    ev.preventDefault();
    if (!state().search.open) show();
    if (!state().search.open) return;
    if (ev.key === "Enter") items()[0]?.click();
    else items().at(ev.key === "ArrowUp" ? -1 : 0)?.focus();
  });
  box.addEventListener("keydown", ev => {
    if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return;
    ev.preventDefault();
    const links = items();
    const index = links.indexOf(ev.target) + (ev.key === "ArrowDown" ? 1 : -1);
    (links[index] || input).focus();
  });
  box.addEventListener("click", ev => {
    const el = ev.target.closest("button, a");
    if (!el || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    if (el.hash) dispatch({ type: "navigate", hash: el.hash });
    else {
      input.focus({ preventScroll: true });
      if (el.dataset.inspect) dispatch({ type: "inspect", id: el.dataset.inspect });
      else dispatch({ type: "browse", group: el.dataset.group });
    }
  });
  // A drill-down replaces the clicked button before the event reaches document.
  // The original path still distinguishes it from an outside click.
  const wrapper = input.closest(".global-search-wrap");
  for (const event of ["click", "focusin"]) {
    document.addEventListener(event, ev => {
      if (state().search.open && !ev.composedPath().includes(wrapper)) dismiss();
    });
  }
  function result(r) {
    const tag = r.hash ? "a" : "button";
    const target = r.hash ? `href="${esc(r.hash)}"` : `type="button" data-inspect="${esc(r.id)}"`;
    return `<${tag} class="search-hit" ${target}>
      <span><strong>${esc(r.title)}</strong><span class="search-hit-sub">${esc(r.sub)}</span></span>
      <span class="search-action">${r.hash ? "Open →" : "Inspect"}</span></${tag}>`;
  }
  return function render({ phase, text, open, group }) {
    if (input.value !== text) input.value = text;
    box.hidden = !open;
    status.textContent = "";
    input.setAttribute("aria-expanded", String(open));
    if (!open) {
      box.replaceChildren();
      return;
    }
    const hits = phase === "group" ? records.filter(r => r.tab === group)
      : phase === "results" ? matches(records, text) : [];
    const header = group ? `<button type="button" data-group="">← Browse all</button> ${esc(groups[group])}`
      : text ? "Search results" : "Browse the atlas";
    box.innerHTML = `<div class="search-title">${header}</div>` + (text || group
      ? (hits.map(result).join("") + (/^investigation histor(y|ies)$/i.test(text)
        ? '<button type="button" class="search-hit" data-group="research">Browse all research questions and histories →</button>' : "")) || '<p class="search-empty">No matches. Try a shorter name or abbreviation. For a citation ID, search the Evidence ledger.</p>'
      : Object.entries(groups).map(([tab, label]) =>
        `<button type="button" class="search-hit" data-group="${tab}"><strong>${label}</strong>
          <span class="search-action">${records.filter(r => r.tab === tab).length} →</span></button>`).join(""));
    status.textContent = text ? `${hits.length} search results shown` : (groups[group] || "Browse the atlas");
    box.scrollTop = 0;
  };
}
