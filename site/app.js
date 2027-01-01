// brain-map Interactive Static Atlas (ES Module, zero external runtime dependencies)
// Archival scientific plate renderer: orthogonal polarity/homology/tier semiotics,
// Cajal-inspired cyclic hippocampal loop, Hippocampome-style adjacency matrix,
// Student-t slab-and-interval Value Clouds with REML forest diamonds, and standalone SVG export.

import { assessmentLabel, readingDepth, reviewSummary, citationCautions, reviewNote, cleanLabel, esc, speciesName, speciesBasis, relationScopeText, SPECIES_LABEL, MYELIN_MARKERS } from "./labels.js";
import { externalLink, safeUrl, doiUrl, pubmedUrl } from "./links.js";
import { setupHistory } from "./history.js";
import { studyProfile, sourceSummary, verificationSummary } from "./studies.js";
import { robustnessPanel, measurementScope } from "./robustness.js";
import { investigationMatches, setupSearch } from "./search.js";
import { APPLICATION, application, selectedStatus, selectedSourceTier, humanConnection, humanDirection,
  RIBBON, directionLabel, pathwayStudies, routeSteps, tracePaths, routeEvidence, signalAt, tierNum, plateConnections,
  glyph, edgeGlyph, STRUCTURE, renderMatrix, humanPlateSummary } from "./matrix.js";
import { setupPlate } from "./plate.js";
import { thirstPanel } from "./thirst.js";
import { decisionPanel } from "./ibl.js";
import { painPanel, painContext } from "./pain.js";
import { renderLight } from "./light.js";
import { pupilPanel, pupilContext } from "./pupil.js";
import { olfactionPanel, odorContext } from "./olfaction.js";
import { fieldsFor, createModel, initialState, transition, linkFor, systemView, studySample, ledgerClaimLink, ledgerQuery, ledgerDepth, ledgerView, matchingCitations, PAGE_SIZE } from "./state.js";

function routeLabel({ kind, tier }) {
  if (kind === "structural") return tier < 2 ? "Candidate structure" : "Structure";
  if (kind === "directed") return "Direction";
  return kind === "proposal" ? "Proposed" : tier < 2 ? "Candidate association" : "Association";
}

function routePill(label, tier) {
  return `<span class="pill ${tier >= 2 ? "pill-accent" : "pill-neutral"}">${esc(label)} T${tier}</span>`;
}

function pairScope(hp, kind) {
  // A structural step may come from a pair that also has directional evidence.
  // Show the separate mapping limit alongside the selected step.
  if (kind === "structural" && hp.direction_known) {
    return humanConnection(hp, EDGES_BY_ID)?.kind === "directed" ? "Direct or equivalent" : "Human structure only";
  }
  return application(hp).label;
}

function scopeLabels(hp, selection) {
  if (selection.human_direction) return [directionLabel(selection.human_direction)];
  const label = application(hp, selection).label;
  const pair = pairScope(hp, selection.kind);
  return label === pair ? [label] : [label, `Pair · ${pair}`];
}

function selectedEvidence(hp, kind) {
  if (kind !== "structural") return hp.evidence_label;
  if (hp.structural_tier < 2) return "Human structural proposal only. Structure and direction remain unverified.";
  return hp.direction_known && humanConnection(hp, EDGES_BY_ID)?.kind === "directed"
    ? "This step uses only structural evidence. Inspect the record for separate directional evidence."
    : "This step uses human structural evidence only. Direction and effect remain unresolved.";
}

function applicationPill(hp) {
  if (hp.direction_known && humanConnection(hp, EDGES_BY_ID)?.kind !== "directed") {
    return '<span class="pill pill-warn">Direction unresolved</span>';
  }
  const { label, group } = application(hp);
  return `<span class="pill ${group === "mapped" ? "pill-neutral" : "pill-warn"}">${esc(label)}</span>`;
}

const SIGN_COLOR = {
  excitatory: "var(--accent)",
  inhibitory: "var(--danger)",
  modulatory: "var(--ok)",
  mixed: "var(--warn)",
  unknown: "var(--ink-muted)",
};

const SIGN_GLYPH = {
  excitatory: "+",
  inhibitory: "−",
  modulatory: "~",
  mixed: "±",
  unknown: "?",
};

const FAMILY_COLOR = {
  hippo: "var(--fam-hippo)",
  cortical: "var(--fam-cortical)",
  modulatory: "var(--fam-modulatory)",
  limbic: "var(--fam-limbic)",
  subcortical: "var(--fam-subcortical)",
};

const METHOD_PALETTE = ["var(--accent)", "var(--warn)", "var(--ok)", "var(--purple)"];

let ATLAS, MODEL, updatePlate, renderSearch;
let navigation, reaching, touch, baroreflex, localReview, renderPapers;

function distributionLabel(manifest) {
  return manifest.distribution === "research" ? "Local research only · Check source terms"
    : document.documentElement.hasAttribute("data-private-preview")
      ? "Private preview · Keep within the invited group · Default data licence CC BY 4.0"
      : "Public atlas · Default data licence CC BY 4.0";
}

function setupCredits(manifest) {
  document.getElementById("distribution-badge").hidden = manifest.distribution !== "research";
  document.getElementById("data-rights").textContent = distributionLabel(manifest);
  const credits = document.getElementById("source-credits");
  const rows = manifest.attributions || [];
  credits.hidden = !rows.length;
  credits.querySelector("ul").innerHTML = rows.map(row =>
    `<li>${externalLink(row.source, row.credit)}${row.source && !safeUrl(row.source) ? " · " + esc(row.source) : ""} · ${externalLink(row.url, row.license)}<br>${esc(row.changes)}</li>`).join("");
}
let STATE = { theme: document.querySelector('meta[name="color-scheme"]').content };
const NODES_BY_ID = new Map();
const EDGES_BY_ID = new Map();
const ALL_ASSERTIONS = [];
const OBSERVATIONS = new Map();

function fmtNum(x) {
  if (x === null || x === undefined || Number.isNaN(Number(x))) return "—";
  const n = Number(x);
  if (Math.abs(n) >= 1e9) return `${(n / 1e9).toFixed(2).replace(/\.00$/, "")}B`;
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(2).replace(/\.00$/, "")}M`;
  if (Math.abs(n) >= 1e4) return `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}k`;
  return n.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function statusPill(status) {
  const map = {
    supported: "pill-ok",
    partial: "pill-warn",
    provisional: "pill-warn",
    contested: "pill-danger",
    unverified: "pill-neutral",
  };
  return `<span class="pill ${map[status] || "pill-neutral"}">${esc(status || "unverified")}</span>`;
}

function tierPill(tier, label = "Source") {
  const n = tierNum(tier);
  const cls = n >= 4 ? "pill-ok" : n >= 3 ? "pill-accent" : n >= 2 ? "pill-purple" : "pill-neutral";
  return `<span class="pill ${cls}">${label} ${esc(tier || "T0")}</span>`;
}

// A numerical maximum alone cannot identify the T4 review route.
function sourceMeaning(tier) {
  if (tier === "T4-cross") return "AI readers from different providers agreed on full-text support. Other citations can have different verdicts.";
  if (tier === "T4-expert") return "Blind agreement with expert approval.";
  return [
    "No verified source grade.",
    "Reference identity checked. Claim support remains unresolved.",
    "At least one eligible reader supports the claim.",
    "At least two AI models agreed in blind mode. They can share a provider and read only an abstract.",
    "Full-text agreement across AI providers or expert approval after blind agreement.",
  ][tierNum(tier)] || "";
}

function evLevelPill(level) {
  if (level === "primary") return `<span class="pill pill-ok">primary</span>`;
  if (level === "mixed") return `<span class="pill pill-accent">mixed</span>`;
  if (level === "review") return `<span class="pill pill-warn">review role</span>`;
  return `<span class="pill pill-neutral">${esc(level || "unknown")}</span>`;
}

function signPill(sign, undirected = false) {
  if (undirected) return `<span class="pill pill-neutral">undirected (●—●)</span>`;
  if (sign === "excitatory") return `<span class="pill pill-accent">excitatory (+)</span>`;
  if (sign === "inhibitory") return `<span class="pill pill-danger">inhibitory (−)</span>`;
  if (sign === "modulatory") return `<span class="pill pill-ok">modulatory (~)</span>`;
  if (sign === "mixed") return `<span class="pill pill-warn">mixed (±)</span>`;
  return `<span class="pill pill-neutral">sign unstated (?)</span>`;
}

function erf(x) {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
  return sign * y;
}

function normCdf(z) {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

function logGamma(z) {
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = p[0];
  for (let i = 1; i < p.length; i++) x += p[i] / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

function betacf(a, b, x) {
  const qab = a + b, qap = a + 1, qam = a - 1;
  let c = 1, d = 1 - (qab * x) / qap;
  d = 1 / (Math.abs(d) > 1e-30 ? d : 1e-30);
  let h = d;
  for (let m = 1; m < 200; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d; d = 1 / (Math.abs(d) > 1e-30 ? d : 1e-30);
    c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d; d = 1 / (Math.abs(d) > 1e-30 ? d : 1e-30);
    c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-12) break;
  }
  return h;
}

function betai(a, b, x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a;
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

function tCdf(t, df) {
  if (!df || df <= 0) return normCdf(t);
  const p = 0.5 * betai(df / 2, 0.5, df / (df + t * t));
  return t > 0 ? 1 - p : p;
}

function tPdf(t, df) {
  if (!df || df <= 0 || df > 1e5) {
    return Math.exp(-0.5 * t * t) / Math.sqrt(2 * Math.PI);
  }
  const logC = logGamma((df + 1) / 2) - logGamma(df / 2) - 0.5 * Math.log(df * Math.PI);
  return Math.exp(logC - ((df + 1) / 2) * Math.log(1 + (t * t) / df));
}

function tQuantile(p, df) {
  // Exact bisection inverse of tCdf for 0.5 < p < 1 (used for exact 50% IQR & 95% intervals)
  if (p === 0.5) return 0;
  const sign = p < 0.5 ? -1 : 1;
  const target = p < 0.5 ? 1 - p : p;
  let lo = 0, hi = 1;
  while (tCdf(hi, df) < target && hi < 500) hi *= 2;
  for (let i = 0; i < 42; i++) {
    const mid = 0.5 * (lo + hi);
    if (tCdf(mid, df) < target) lo = mid;
    else hi = mid;
  }
  return sign * 0.5 * (lo + hi);
}

function niceLogTicks(minL, maxL) {
  const minV = Math.exp(minL);
  const maxV = Math.exp(maxL);
  const eMin = Math.floor(Math.log10(Math.max(1e-9, minV))) - 1;
  const eMax = Math.ceil(Math.log10(Math.max(1e-9, maxV))) + 1;
  const collect = (mults) => {
    const out = [];
    for (let e = eMin; e <= eMax; e++) {
      const base = Math.pow(10, e);
      for (const m of mults) {
        const v = m * base;
        const lv = Math.log(v);
        if (lv >= minL + 0.01 && lv <= maxL - 0.01) out.push({ val: v, log: lv });
      }
    }
    return out;
  };
  let ticks = collect([1, 2, 5]);
  if (ticks.length < 3) ticks = collect([1, 1.5, 2, 3, 5, 7]);
  if (ticks.length > 8) {
    const step = Math.ceil(ticks.length / 7);
    return ticks.filter((_, i) => i % step === 0);
  }
  if (ticks.length < 3) {
    const out = [];
    for (let i = 0; i <= 4; i++) {
      const lv = minL + (i / 4) * (maxL - minL);
      out.push({ val: Math.exp(lv), log: lv });
    }
    return out;
  }
  return ticks;
}

/* ---------- Standalone SVG Export (resolves CSS vars to explicit theme colors) ---------- */
function exportSvgElement(svgEl, filename, plateTitle) {
  if (!svgEl) return;
  const cs = getComputedStyle(document.documentElement);
  const tokenCache = new Map();
  const resolveToken = (name) => {
    if (!tokenCache.has(name)) {
      const probe = document.createElement("span");
      probe.style.color = `var(${name})`;
      probe.style.display = "none";
      document.body.appendChild(probe);
      const val = getComputedStyle(probe).color || cs.getPropertyValue(name).trim() || "#1a1916";
      probe.remove();
      tokenCache.set(name, val);
    }
    return tokenCache.get(name);
  };
  const resolveVars = (str) => String(str || "").replace(/var\((--[a-z0-9-]+)\)/gi, (_, name) => resolveToken(name));

  const vb = (svgEl.getAttribute("viewBox") || "0 0 960 540").trim().split(/\s+/).map(Number);
  const [vx, vy, vw, vh] = vb.length === 4 ? vb : [0, 0, 960, 540];
  const padTop = svgEl.classList.contains("wiring-svg") ? 56 : 38;
  const padBot = 28;
  const totalH = vh + padTop + padBot;

  const clone = svgEl.cloneNode(true);
  clone.removeAttribute("class");
  clone.removeAttribute("style");
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(vw));
  clone.setAttribute("height", String(totalH));
  clone.setAttribute("viewBox", `${vx} ${vy - padTop} ${vw} ${totalH}`);

  // Inline computed visual styles on key semantic SVG classes so exported file renders identically standalone
  const bg = resolveToken("--surface");
  const ink = resolveToken("--ink");
  const inkMuted = resolveToken("--ink-muted");
  const border = resolveToken("--border-strong");
  const surfAlt = resolveToken("--surface-alt");
  const accent = resolveToken("--accent");
  const accentSoft = resolveToken("--accent-soft");

  const styleEl = document.createElementNS("http://www.w3.org/2000/svg", "style");
  styleEl.textContent = `
    text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .svg-anatomy-arch { fill: ${surfAlt}; fill-opacity: 0.45; stroke: ${border}; stroke-width: 1.1; stroke-opacity: 0.45; }
    .svg-anatomy-dg { fill: ${accentSoft}; fill-opacity: 0.45; stroke: ${border}; stroke-width: 1.1; stroke-opacity: 0.45; }
    .svg-laminar-arc { fill: none; stroke: ${border}; stroke-width: 0.85; stroke-dasharray: 2 4; stroke-opacity: 0.55; }
    .svg-laminar-lbl { fill: ${inkMuted}; font-family: Georgia, serif; font-style: italic; font-size: 9.5px; }
    .svg-zone-lbl { fill: ${inkMuted}; font-size: 9.5px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
    .svg-group-box { fill: ${surfAlt}; fill-opacity: 0.45; stroke: ${border}; stroke-width: 1; }
    .svg-group-title { fill: ${inkMuted}; font-size: 10.5px; font-weight: 700; text-transform: uppercase; }
    .node-card { fill: ${bg}; stroke: ${border}; stroke-width: 1.25; }
    .svg-node.is-selected .node-card { stroke: ${accent}; stroke-width: 2.1; fill: ${accentSoft}; }
    .svg-node.is-dim rect + rect { opacity: 0.2; }
    .svg-node.is-dim text { fill: ${inkMuted}; }
    .node-title { fill: ${ink}; font-family: Georgia, serif; font-size: 12.2px; font-weight: 600; }
    .node-title-sans { fill: ${ink}; font-size: 11.4px; font-weight: 500; }
    .node-lamina { fill: ${inkMuted}; font-family: ui-monospace, Menlo, monospace; font-size: 9.2px; }
    .node-tier { fill: ${inkMuted}; font-family: ui-monospace, Menlo, monospace; font-size: 9.2px; font-weight: 700; }
    .svg-edge-halo { fill: none; stroke: ${bg}; stroke-linecap: round; }
    .svg-edge-hit { display: none; }
    .svg-edge { fill: none; stroke-linecap: round; }
    .svg-edge-group.is-highlight .svg-edge { stroke-width: 3.15; stroke-opacity: 1; }
    .svg-edge-group.is-dim { opacity: 0.1; }
    .svg-tract-lbl { font-size: 9.5px; font-weight: 600; fill: ${inkMuted}; paint-order: stroke; stroke: ${bg}; stroke-width: 3.8px; stroke-linejoin: round; }
  `;

  clone.querySelectorAll("*").forEach((el) => {
    for (const attr of [...el.attributes]) {
      if (attr.value.includes("var(")) {
        el.setAttribute(attr.name, resolveVars(attr.value));
      }
    }
  });

  // Materialize explicit resolved-color markers so Illustrator, Inkscape, librsvg & Safari render glyphs without context-stroke
  const defs = clone.querySelector("defs");
  if (defs) {
    const markerTemplates = new Map();
    defs.querySelectorAll("marker[id]").forEach((m) => markerTemplates.set(m.id, m));
    const createdMarkers = new Map();
    let mSeq = 0;
    const ensureColoredMarker = (baseId, color) => {
      const key = `${baseId}|${color}`;
      if (createdMarkers.has(key)) return createdMarkers.get(key);
      const tmpl = markerTemplates.get(baseId);
      if (!tmpl) return baseId;
      const newId = `${baseId}-c${++mSeq}`;
      const mc = tmpl.cloneNode(true);
      mc.setAttribute("id", newId);
      if (mc.getAttribute("orient") === "auto-start-reverse") mc.setAttribute("orient", "auto");
      mc.querySelectorAll("*").forEach((child) => {
        for (const attr of [...child.attributes]) {
          if (attr.value === "context-stroke") child.setAttribute(attr.name, color);
          else if (attr.value.includes("var(")) child.setAttribute(attr.name, resolveVars(attr.value));
        }
      });
      defs.appendChild(mc);
      createdMarkers.set(key, newId);
      return newId;
    };
    clone.querySelectorAll("path.svg-edge").forEach((pathEl) => {
      const col = pathEl.getAttribute("stroke") || ink;
      for (const attrName of ["marker-start", "marker-end"]) {
        const ref = pathEl.getAttribute(attrName);
        const m = ref && /^url\(#([^)]+)\)$/.exec(ref.trim());
        if (m && markerTemplates.has(m[1])) {
          pathEl.setAttribute(attrName, `url(#${ensureColoredMarker(m[1], col)})`);
        }
      }
    });
  }

  const frameBg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  frameBg.setAttribute("x", String(vx));
  frameBg.setAttribute("y", String(vy - padTop));
  frameBg.setAttribute("width", String(vw));
  frameBg.setAttribute("height", String(totalH));
  frameBg.setAttribute("fill", bg);

  const headText = document.createElementNS("http://www.w3.org/2000/svg", "text");
  headText.setAttribute("x", String(vx + 18));
  headText.setAttribute("y", String(vy - padTop + 23));
  headText.setAttribute("fill", ink);
  headText.setAttribute("font-size", "13");
  headText.setAttribute("font-weight", "700");
  headText.setAttribute("font-family", "Georgia, serif");
  headText.textContent = plateTitle;

  if (padTop > 38) {
    const key = headText.cloneNode();
    key.setAttribute("y", String(vy - 15));
    key.setAttribute("font-size", "11");
    key.setAttribute("font-weight", "400");
    const lens = document.getElementById("wiring-species");
    key.textContent = STATE.views.wiring.species === "human-derived"
      ? "Human + animal inferences  ·  Cards = region source tier  ·  Weight = connection tier  ·  Dashes = limited mapping  ·  Dots = missing mapping or candidate  ·  ●—● = structure only"
      : `${lens.selectedOptions[0].textContent}  ·  Cards = region source tier  ·  Weight = connection tier  ·  Broken line = limited support  ·  ●—● = structure only`;
    clone.appendChild(key);
  }
  const mf = ATLAS?.manifest;
  const footText = document.createElementNS("http://www.w3.org/2000/svg", "text");
  footText.setAttribute("x", String(vx + 18));
  footText.setAttribute("y", String(vy + vh + 16));
  footText.setAttribute("fill", inkMuted);
  footText.setAttribute("font-size", "10");
  footText.textContent = `brain-map v${mf?.bundle_version || "unknown"} (${mf?.git_commit || "bundle"}) · ${distributionLabel(mf)}`;

  const topRule = document.createElementNS("http://www.w3.org/2000/svg", "line");
  topRule.setAttribute("x1", String(vx + 18));
  topRule.setAttribute("x2", String(vx + vw - 18));
  topRule.setAttribute("y1", String(vy - 4));
  topRule.setAttribute("y2", String(vy - 4));
  topRule.setAttribute("stroke", border);
  topRule.setAttribute("stroke-width", "0.8");

  clone.insertBefore(topRule, clone.firstChild);
  clone.insertBefore(headText, clone.firstChild);
  clone.insertBefore(frameBg, clone.firstChild);
  clone.insertBefore(styleEl, clone.firstChild);
  clone.appendChild(footText);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n` + new XMLSerializer().serializeToString(clone);
  const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Theme Toggle ---------- */
function setupThemeToggle() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const btn = document.getElementById("theme-toggle");

  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  const systemScheme = () => dark.matches ? "dark" : "light";
  const rendered = () => STATE.theme === "light dark" ? systemScheme() : STATE.theme;

  function reflect() {
    meta.content = STATE.theme;
    btn.setAttribute("aria-pressed", String(rendered() === "dark"));
  }
  btn.addEventListener("click", () => {
    const target = rendered() === "dark" ? "light" : "dark";
    const value = target === systemScheme() ? null : target;
    STATE = transition(MODEL, STATE, { type: "theme", value });
    reflect();
    try {
      if (value) localStorage.setItem("color-scheme", value);
      else localStorage.removeItem("color-scheme");
    } catch (_) { /* In-memory toggling still works with storage disabled. */ }
  });
  window.addEventListener("storage", event => {
    if (event.key === "color-scheme" || event.key === null) {
      STATE = transition(MODEL, STATE, { type: "theme", value: event.newValue });
      reflect();
    }
  });
  dark.addEventListener("change", reflect);
  reflect();
}

/* ---------- Tabs ---------- */
function setupTabs() {
  const tablist = document.getElementById("main-tablist");
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(t => document.getElementById(t.dataset.panel));
  function selectTab(tab, { focus = false } = {}) {
    dispatch({ type: "tab", tab: tab.id.slice(4), focus });
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => selectTab(tab));
  });

  tablist.addEventListener("keydown", (ev) => {
    const idx = tabs.indexOf(document.activeElement);
    if (idx < 0) return;
    let next = -1;
    if (ev.key === "ArrowRight") next = (idx + 1) % tabs.length;
    else if (ev.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
    else if (ev.key === "Home") next = 0;
    else if (ev.key === "End") next = tabs.length - 1;
    if (next >= 0) {
      ev.preventDefault();
      selectTab(tabs[next], { focus: true });
    }
  });

  panels.forEach((panel, i) => {
    panel.addEventListener("beforematch", () => selectTab(tabs[i]));
  });

  const [back, more] = document.querySelectorAll(".tab-scroll");
  const reflect = () => {
    back.disabled = tablist.scrollLeft <= 1;
    more.disabled = tablist.scrollLeft + tablist.clientWidth >= tablist.scrollWidth - 1;
  };
  const resize = () => {
    back.hidden = more.hidden = true;
    const fits = tablist.scrollWidth <= tablist.clientWidth + 1;
    back.hidden = more.hidden = fits;
    const active = tabs.find(t => t.getAttribute("aria-selected") === "true");
    active?.scrollIntoView({ block: "nearest", inline: "nearest" });
    reflect();
  };
  for (const [button, direction] of [[back, -1], [more, 1]]) {
    button.addEventListener("click", () => tablist.scrollBy(direction * tablist.clientWidth * .8, 0));
  }
  new ResizeObserver(resize).observe(tablist.parentElement);
  tablist.addEventListener("scroll", reflect, { passive: true });
  resize();
}

/* ---------- Evidence Inspector Dialog ---------- */
function setupDialog() {
  const dialog = document.getElementById("inspector-dialog");
  const close = () => dispatch({ type: "close" });
  document.getElementById("inspector-close").addEventListener("click", close);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("close", () => {
    if (!dialog.open && STATE.inspect) close();
  });

  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = null;
    dialog.addEventListener("pointercancel", () => { pressedOutside = null; });
    dialog.addEventListener("pointerdown", (event) => {
      pressedOutside = outside(event) ? event.pointerId : null;
    });
    dialog.addEventListener("pointerup", (event) => {
      if (pressedOutside === event.pointerId && outside(event)) close();
      pressedOutside = null;
    });
  }
}

function refLink(refId, observation) {
  const r = ATLAS.references[refId] || observation?.ref;
  if (!r) return `<code>${esc(refId)}</code>`;
  const href = doiUrl(r.doi) || pubmedUrl(r.pmid) || safeUrl(r.url);
  if (!href) return `<code>${esc(refId)} (${esc(r.year || "n.d.")})</code> — ${esc(r.title)}`;
  const label = r.pubtype?.includes("Preprint") ? '<span class="pill pill-warn">Preprint</span> ' : "";
  const notices = (r.integrity?.notices || []).map(n => {
    const match = /^(correction|erratum):(10\..+)$/.exec(n);
    if (!match) return "";
    const label = match[1] === "erratum" ? "Published erratum" : "Published correction";
    return externalLink(doiUrl(match[2]), label, "pill pill-warn") + " ";
  }).join("");
  const citation = externalLink(href, `${refId} (${r.year || "n.d."})`, "ref-link");
  return `${label}${notices}${citation} — ${esc(r.title)}`;
}

/* ---------- Browser adapter for the pure transitions in state.js ---------- */
function controlsFor(tab) {
  return Object.entries(fieldsFor(ATLAS)[tab]).map(([key, suffix]) =>
    [key, document.getElementById(`${tab}-${suffix}`)]);
}

function setupControls() {
  const controls = {};
  for (const tab of Object.keys(fieldsFor(ATLAS))) {
    controls[tab] = {};
    for (const [key, el] of controlsFor(tab)) {
      // Browsers can restore .value during history traversal. Only markup defines defaults.
      const check = el.type === "checkbox";
      const opts = el.options && [...el.options];
      const initial = check ? el.defaultChecked : opts
        ? (opts.find(o => o.defaultSelected) || opts[0])?.value || "" : el.defaultValue;
      controls[tab][key] = { initial, options: opts?.map(o => o.value) };
      const continuous = el.type === "range" || key === "q" || key === "age";
      el.addEventListener(continuous ? "input" : "change", () => {
        if (STATE.tab === tab) dispatch({ type: "change", key, value: check ? el.checked : el.value, continuous });
      });
    }
  }
  return controls;
}

function writeControls(tab) {
  const view = STATE.views[tab];
  for (const [key, el] of controlsFor(tab)) {
    if (el.type === "checkbox") el.checked = view[key];
    else if (key === "check" && !view[key]) el.selectedIndex = 0;
    else if (el.value !== view[key]) el.value = view[key];
  }
}

function change(key, value) {
  dispatch({ type: "change", key, value });
}

function openInspector(id) {
  dispatch({ type: "inspect", id });
}

function renderTab(tab, focus) {
  for (const button of document.querySelectorAll('#main-tablist [role="tab"]')) {
    const active = button.id === `tab-${tab}`;
    button.setAttribute("aria-selected", active);
    button.toggleAttribute("focusgroupstart", active);
    button.tabIndex = active ? 0 : -1;
    const panel = document.getElementById(button.dataset.panel);
    if (active) panel.removeAttribute("hidden");
    else panel.hidden = "until-found";
  }
  const button = document.getElementById(`tab-${tab}`);
  if (focus) button.focus({ preventScroll: true });
  button.scrollIntoView({ block: "nearest", inline: "nearest" });
}

const renderView = { wiring: renderWiring, systems: renderSystems, tracer: runBrowserTrace,
  ledger: renderLedger, research: renderResearch, telemetry: renderTelemetry, clouds: renderClouds };

function renderClouds() {
  renderCloudsSidebar();
  renderProbe();
}

function renderProbe() {
  const { text, submitted } = STATE.probe;
  const input = document.getElementById("cloud-probe-input");
  if (input.value !== text) input.value = text;
  if (!submitted) return renderSelectedCloud();
  if (!text) return renderSelectedCloud(null, "Enter a positive finite number to place in this cloud.");
  const value = Number(text);
  if (!Number.isFinite(value) || value <= 0) return renderSelectedCloud(null, "Candidate value must be a positive finite number.");
  renderSelectedCloud(value);
}

let writeLocation;
const rendered = new Set();

// Local reading position for an expanded guide. A pasted link carries no focus target.
let returnToGuide;

function dispatch(action) {
  const previous = STATE;
  STATE = transition(MODEL, previous, action);
  if (previous === STATE) return;
  const { tab, views, inspect } = STATE;
  if (tab !== "systems" || inspect) clearTimeout(readoutTimer);
  const initial = action.initial;
  const restoreGuide = returnToGuide && action.type === "link" && previous.tab === "research"
    && !inspect && tab === "systems" && linkFor(MODEL, STATE) === returnToGuide.hash;
  const guideTarget = restoreGuide && returnToGuide.target;
  if (tab !== "research" || views.research.question !== previous.views.research.question) returnToGuide = null;
  const dialog = document.getElementById("inspector-dialog");
  if (!inspect && dialog.open) {
    dialog.close();
    if (document.activeElement === document.body) {
      document.getElementById(`tab-${tab}`).focus({ preventScroll: true });
    }
  }
  if (!initial && tab !== previous.tab && !["link", "navigate"].includes(action.type)) window.scrollTo(0, 0);
  if (action.type === "navigate") document.getElementById("main-content").focus({ preventScroll: true });
  if (initial || tab !== previous.tab || action.type === "tab") {
    renderTab(tab, action.focus || (!initial && tab !== previous.tab && action.type !== "navigate"));
  }
  // The search catalogue is built from records, independently of mounted views.
  if (!rendered.has(tab)) {
    writeControls(tab);
    renderView[tab]();
    rendered.add(tab);
  } else if (views[tab] !== previous.views[tab]) {
    writeControls(tab);
    if (tab === "research" && views.research.question === previous.views.research.question) {
      const announcement = document.getElementById("research-announcement");
      if (views.research.check !== previous.views.research.check) {
        renderRobustness(selectedQuestion());
        const check = selectedQuestion().robustness.checks?.find(c => c.id === views.research.check);
        announcement.textContent = check ? `Showing check for ${check.endpoint}` : "Showing default check";
      }
      if (views.research.origin !== previous.views.research.origin) {
        renderDependents();
        const info = ATLAS.impacts[views.research.origin];
        announcement.textContent = info ? `Questions using this evidence · ${info.questions.length}` : "No dependencies";
      }
      if (views.research.assume !== previous.views.research.assume) {
        renderScenario();
        announcement.textContent = document.querySelector("#research-scenario p")?.textContent || "";
      }
    } else if (tab === "clouds" && views.clouds.cloud === previous.views.clouds.cloud) {
      renderProbe();
    } else renderView[tab]();
  } else if (STATE.probe !== previous.probe && (STATE.probe.submitted || previous.probe.submitted || !STATE.probe.text)) {
    renderProbe();
  }
  // Form restoration can be independent of the hash (including Back/Forward cache).
  if (!initial && previous.views[tab] === views[tab] && ["link", "change", "tab"].includes(action.type)) {
    writeControls(tab);
  }
  if (initial || STATE.search !== previous.search) renderSearch(STATE.search);
  if (initial || inspect !== previous.inspect || tab !== previous.tab) {
    document.getElementById("ledger-claim-share").hidden = !ledgerClaimLink(MODEL, STATE);
  }
  if (inspect && (inspect !== previous.inspect || ledgerQuery(STATE) !== ledgerQuery(previous) ||
      ledgerDepth(STATE) !== ledgerDepth(previous))) {
    renderInspector(inspect);
  }
  if (previous.copy !== STATE.copy) {
    const messages = { pending: "Copying…", copied: "Copied!", copyFailed: "Retry copy" };
    for (const button of document.querySelectorAll('button[id$="-copy-link"]')) {
      const phase = STATE.copy?.button === button.id ? STATE.copy.phase : null;
      button.textContent = messages[phase] || button.dataset.label;
      button.setAttribute("aria-busy", phase === "pending");
    }
  }
  if (initial || ["link", "navigate"].includes(action.type) || tab !== previous.tab || inspect !== previous.inspect || views !== previous.views) {
    writeLocation(action, STATE);
  }
  if ((initial || action.type === "navigate") && tab === "research" && !inspect) {
    const { check, origin } = views.research;
    const requested = new URLSearchParams(action.hash.slice(1)).get("origin");
    if (check) return focusReviewTarget(document.getElementById("research-robustness"));
    if (requested && requested === origin) return focusReviewTarget(document.getElementById("research-evidence"));
  }
  if (guideTarget) {
    const link = document.querySelector(`.pupil-route [data-review-target="${CSS.escape(guideTarget)}"]`);
    if (link) {
      link.closest("details").open = true;
      link.focus({ preventScroll: true });
      link.scrollIntoView({ block: "center" });
    }
  }
  if (action.type === "navigate") window.scrollTo(0, 0);
}

function restoreLink(initial = false) {
  dispatch({ type: "link", hash: location.hash, initial });
}

/* Research questions use a separate task graph. The scenario only changes this panel. */
function questionLink(q) {
  return `<a href="#tab=research&amp;question=${encodeURIComponent(q.id)}">${esc(q.title)}</a>`;
}

function relatedResearch(id) {
  if (!id) return "";
  const path = ATLAS.derived_human_pathways.find(p => p.id === id);
  const ids = new Set([id]);
  if (path) {
    for (const study of pathwayStudies(path)) {
      ids.add(study.edge_id);
    }
  }
  const links = ATLAS.research_questions.filter(q => q.node === id || q.mapping === id ||
    q.impact?.pathway_ids.includes(id) || q.sources.some(s => ids.has(s.target) || ids.has(s.target.split("#")[0])));
  if (!links.length) return "";
  return `<nav class="questions" aria-label="Related research"><strong>Research</strong>
    ${links.map(q => questionLink(q) + (q.investigation
      ? `<span class="card-sub">Investigation history · ${historyCount(q.investigation)}</span>`
      : "")).join("")}</nav>`;
}

// An output has implicit status semantics. Opening a parent must leave
// every still-collapsed child silent, even when nested comparisons rebind.
function syncReadouts(root) {
  for (const result of root.querySelectorAll("output, [aria-live]")) {
    result.setAttribute("aria-live", result.closest("details:not([open])") ? "off" : "polite");
  }
}

function setupResearch() {
  document.getElementById("research-summary").addEventListener("toggle", event => syncReadouts(event.target), true);
  const select = document.getElementById("research-question");
  select.innerHTML = ATLAS.research_questions.map(q =>
    `<option value="${esc(q.id)}">${q.work === "reviewed" ? "AI review" : q.work === "ready" ? "Starting packet ready" : esc(cleanLabel(q.work))} · ${esc(q.title)}</option>`).join("");
}

// Section navigation is local. It leaves the question, origin and URL intact.
function focusReviewTarget(section) {
  section.focus({ preventScroll: true });
  section.scrollIntoView({ block: "start" });
}

function renderReviewIndex(question) {
  const sections = [...document.querySelectorAll("#review-body > [data-section]:not([hidden])")];
  const select = document.getElementById("review-jump");
  const links = document.getElementById("review-jumps");
  links.replaceChildren(...sections.map(section => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = section.dataset.section;
    button.addEventListener("click", () => focusReviewTarget(section));
    return button;
  }));
  select.replaceChildren(new Option("Jump to section", ""),
    ...sections.map(section => new Option(section.dataset.section, section.id)));
  select.onchange = () => {
    if (select.value) focusReviewTarget(document.getElementById(select.value));
    select.value = "";
  };
  const count = new Set(question.sources.map(s => s.ref)).size;
  document.getElementById("review-source-count").textContent = question.investigation
    ? `${sourceCount(count, question.investigation.entries ? "starting" : "comparison")} · ${historyCount(question.investigation)}`
    : `${count} ${count === 1 ? "source" : "sources"} · ${question.sources.length} ${question.sources.length === 1 ? "entry" : "entries"}`;
}

function selectedQuestion() {
  return ATLAS.research_questions.find(q => q.id === STATE.views.research.question);
}

function renderScenario() {
  const gap = selectedQuestion().impact;
  const scenario = gap?.scenario;
  document.getElementById("research-impact").hidden = !scenario;
  if (!scenario) {
    document.getElementById("research-scenario").replaceChildren();
    return;
  }
  const { assume } = STATE.views.research;
  document.getElementById("research-assume-label").textContent =
    `Assume the proposed ${gap.species_name} to human regional match`;
  const area = document.getElementById("research-scenario");
  const expanded = STATE.scenarioExpanded;
  const rows = gap.pathway_ids.map(id => {
    const hp = ATLAS.derived_human_pathways.find(p => p.id === id);
    const other = hp.source === gap.node_id ? hp.target_label : hp.source_label;
    const result = !assume ? application(hp).label
      : scenario.steps_cleared?.includes(id) ? "Both endpoints covered" : `Still needs ${cleanLabel(other)}`;
    return `<tr><th scope="row"><button type="button" class="row-inspect-btn" data-inspect="${esc(id)}">
      ${esc(cleanLabel(hp.source_label))} ${pathSymbol(hp)} ${esc(cleanLabel(hp.target_label))}</button></th><td>${esc(result)}</td></tr>`;
  }).join("");
  area.innerHTML = `<p>${assume
    ? `<strong>Hypothetical</strong> · ${scenario.paths_cleared} of ${gap.affected_paths} routes would have no further mapping gaps. ${scenario.paths_still_blocked} would still need other mappings.`
    : `<strong>Recorded evidence</strong> · ${gap.pathway_ids.length} connections on ${gap.affected_paths} routes depend on this unresolved mapping.`}
    </p><p class="card-sub">This scenario counts proposed routes of up to ${ATLAS.sensitivity.max_hops} steps with source T2 or higher. A proposed route can include unresolved directions. Partial matches and missing species-specific atlas references still limit transfer. This test leaves the evidence, tracer and ratings unchanged.</p>
    <details${expanded ? " open" : ""}><summary>Inspect the ${gap.pathway_ids.length} affected connections</summary>
      <div class="table-wrapper"><table><thead><tr><th>Recorded connection</th>
      <th>${assume ? "If supported" : "Mapping"}</th></tr></thead>
      <tbody>${rows}</tbody></table></div></details>`;
  const details = area.querySelector("details");
  details.addEventListener("toggle", () => {
    if (details.isConnected) dispatch({ type: "scenario", expanded: details.open });
  });
  bindInspectButtons(area);
}

function setupOrigins(q) {
  const select = document.getElementById("research-origin");
  const index = ATLAS.evidence;
  const { uses, pubs, samples, materials, analyses } = MODEL.sources.get(q.id);
  const label = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  document.getElementById("research-coverage").textContent =
    `${label(pubs.length, "publication")} · ${label(uses.length, "claim–source pair")}. Multiple readings can use the same tissue.`;
  select.replaceChildren();
  function group(title, ids, name) {
    if (!ids.length) return;
    const section = document.createElement("optgroup");
    section.label = title;
    for (const id of ids) section.append(new Option(name(id), id));
    select.append(section);
  }
  group("Shared material and experiments", materials, k => index.materials[k].label);
  group("Publications", pubs, k => {
    const ref = uses.find(u => u.publication === k).ref;
    const name = ref.startsWith("pmid-") ? studyName({id: uses.find(u => u.ref === ref).claim}) : ref;
    return `${name} · ${index.publications[k].title}`;
  });
  group("Study samples", samples, k => index.samples[k].description);
  group("Analyses", analyses, k => index.analyses[k].label);
  select.value = STATE.views.research.origin;
}

function renderDependents() {
  const key = STATE.views.research.origin;
  const info = ATLAS.impacts[key];
  const box = document.getElementById("research-dependents");
  if (!info) { box.replaceChildren(); return; }
  const index = ATLAS.evidence;
  const material = index.materials[key], pub = index.publications[key];
  const overlapLabel = { shared: "Shared material", likely: "Likely overlap", possible: "Possible overlap",
    single: "Single experiment", unknown: "Overlap unknown" };
  // A replay consumes its target claims. Changing it does not change those observations.
  const analysis = index.analyses[key];
  const claims = (analysis ? analysis.targets : info.claims).map(id => {
    const claim = ALL_ASSERTIONS.find(a => a.id === id);
    const obs = OBSERVATIONS.get(id);
    const hom = ATLAS.homology.find(h => h.id === id);
    if (!claim && !obs && !hom) {
      const m = ATLAS.value_clouds.find(c => c.observations.some(o => o.id === id));
      return m ? `<li><a href="#tab=clouds&amp;cloud=${encodeURIComponent(m.measures)}">${esc(id)}</a></li>` : "";
    }
    const label = claim?.text || (obs ? studyName(obs) + " · " + countLabel(obs.stats.mean) + " neurons" : hom.note || id);
    return `<li><button class="row-inspect-btn" type="button" data-inspect="${esc(id)}">${esc(label)}</button></li>`;
  }).filter(Boolean);
  const links = ids => ids.map(id => ATLAS.research_questions.find(q => q.id === id)).filter(Boolean)
    .map(q => `<li>${questionLink(q)}</li>`).join("");
  const checks = (info.robustness || []).flatMap(id => {
    const qid = index.robustness[id]?.question;
    const q = ATLAS.research_questions.find(q => q.id === qid);
    const check = q?.robustness.checks?.find(c => c.id === id);
    if (!check) return [];
    const params = new URLSearchParams({ tab: "research", question: qid, origin: key, check: id });
    return [`<li><a href="#${esc(params.toString())}">${esc(check.choice)}</a></li>`];
  });
  const quantities = info.measures.map(id => `<li><a href="#tab=clouds&amp;cloud=${encodeURIComponent(id)}">${esc(cleanLabel(id.replaceAll(".", " · ")))}</a></li>`);
  const paths = info.pathways.map(id => ATLAS.derived_human_pathways.find(p => p.id === id)).filter(Boolean)
    .map(p => `<li><button type="button" class="row-inspect-btn" data-inspect="${esc(p.id)}">${esc(p.source_label)} ${pathSymbol(p)} ${esc(p.target_label)}</button> · ${esc(cleanLabel(p.human_applicability))}</li>`);
  box.innerHTML = `
    ${material ? `<p><strong>${esc(overlapLabel[material.overlap])}</strong> · ${esc(material.basis)}</p>` : ""}
    ${pub ? `<p>${esc(pub.title)}</p><p class="card-sub">${esc(pub.aliases.join(" · "))}${pub.doi ? " · " + esc(pub.doi) : ""}</p>` : ""}
    ${index.samples[key] ? donorDetails(index.samples[key]) : ""}
    ${info.publications.map(id => index.publications[id]).filter(p => p.updates.length || p.failed_match)
        .map(p => `<p class="pill pill-warn">${esc(p.id)} · ${esc(p.updates.join(", "))} ${p.failed_match ? "Source match needs review" : ""}</p>`).join("")}
    <p><strong>Questions using this evidence</strong></p><ul>${links(info.questions)}</ul>
    ${info.revisit.length ? `<details><summary>Related follow-ups · ${info.revisit.length}</summary>
      <p>These questions follow an affected review. Check their scope before repeating the work.</p><ul>${links(info.revisit)}</ul></details>` : ""}
    ${checks.length ? `<p><strong>Analytical checks using this evidence</strong></p><ul>${checks.join("")}</ul>` : ""}
    ${info.analyses.map(id => {
      const a = index.analyses[id];
      return `<details${id === key ? " open" : ""}><summary>Reproduce · ${esc(a.label)}</summary><p><code>tools/${esc(a.script)}</code></p>
        <p class="card-sub">SHA-256 checksums identify the analysis version and its inputs.</p>
        <ul>${Object.entries({Script: a.script_sha256, ...a.inputs}).map(([name, hash]) => `<li>${esc(name)} · <code>${esc(hash)}</code></li>`).join("")}</ul></details>`;
    }).join("")}
    ${claims.length ? `<details><summary>${analysis ? "Inputs to this analysis" : "Claims and observations"} · ${claims.length}</summary><ul>${claims.join("")}</ul></details>` : ""}
    ${paths.length || quantities.length ? `<details><summary>Dependent pathways and quantities · ${paths.length + quantities.length}</summary>
       <p>These records use the selected evidence. A change calls for review without automatically changing the outcome.</p>
       <ul>${[...paths, ...quantities].join("")}</ul></details>` : ""}`;
  bindInspectButtons(box);
}

function discrepancyDetails(reading) {
  const d = reading.discrepancy;
  if (!d) return "";
  const resolution = d.resolution;
  const impact = { interpretation: "May change the interpretation", estimate: "May change the estimate",
    detail: "Detail to verify" }[reading.triage?.priority];
  return `<details class="discrepancy">
    <summary>${esc(impact || "Reporting check")} · ${esc(cleanLabel(d.status))}</summary>
    <p>${esc(reading.locator)}</p><p>${esc(d.check)}</p>
    ${impact ? `<p><strong>Why it matters</strong> · ${esc(reading.triage.reason)}</p>` : ""}
    <p><strong>Atlas decision</strong> · ${esc(d.effect)}</p>
    ${resolution
      ? `<p>${externalLink(resolution.source, "Resolved " + resolution.date)} · ${esc(resolution.explanation)}</p>`
      : `<p><strong>Next check</strong> · ${esc(d.next)}</p>`}
    <p class="card-sub">This check describes a discrepancy. Its cause remains a separate question.</p>
  </details>`;
}

function screenLabel({ status, pending, reassessed }) {
  if (status === "not_screened") return ATLAS.discovery?.date
    ? `Outside the literature screen (automated search on ${ATLAS.discovery.date})`
    : "Outside the literature screen";
  if (status === "no_leads") return "Literature screen · No leads selected";
  const total = pending.length + reassessed.length;
  return `Literature screen · ${reassessed.length} of ${total} ${total === 1 ? "lead" : "leads"} reassessed`;
}

function sourceCount(count, kind) {
  return `${count} ${kind} ${count === 1 ? "source" : "sources"}`;
}

// These checks are separate from the starting claims and the automated search.
// Keep each version of a paper with its original access depth and assessment.
function historyCount(history) {
  if (history.entries) return sourceCount(history.entries.length, "additional");
  const n = history.milestones.length;
  return `${n} dated ${n === 1 ? "step" : "steps"}`;
}

const milestoneLabels = { scope: "Question defined", review: "AI review", follow_up: "Follow-up" };

function historyOverview(q) {
  const h = q.investigation;
  if (!h) return "";
  const title = h.entries ? "Advisory AI findings" : q.work === "reviewed" ? "Review in brief" : "What remains open";
  const jumps = h.entries || h.milestones.map((step, i) => ({
    id: `step-${i}`, label: `${i + 1}. ${milestoneLabels[step.kind]} · ${step.date}`,
  }));
  return `<div class="investigation-overview">
    <p><strong>${title}</strong> · ${esc(h.conclusion)}</p>
    <nav aria-label="Jump to an investigation step" class="proof-row">
      <strong>${h.entries ? historyCount(h) : "Investigation history"}</strong>
      ${jumps.map(e => `<button type="button" class="row-inspect-btn"
        data-investigation-jump="${esc(e.id)}">${esc(e.label)}${e.correction ? " and correction" : ""}</button>`).join("")}
    </nav>
  </div>`;
}

function milestoneList(q) {
  const { milestones, as_of, review_material } = q.investigation;
  const access = ATLAS.question_states[q.id].access;
  const depths = { full_text: "Full text", abstract_only: "Abstract only" };
  const sources = new Map(q.sources.map(s => [s.ref, OBSERVATIONS.get(s.target)]));
  return `<div class="card-head"><h3 id="investigation-title">Investigation history</h3>
      <small>Through <time>${esc(as_of)}</time></small></div>
    <p class="card-sub">Selected steps in this investigation. Dates refer to our work. These summaries leave source grades unchanged.</p>
    ${milestones.map(({ date, kind, refs, observed, limit }, i) => `
      <article data-investigation-entry="step-${i}" tabindex="-1" aria-labelledby="investigation-step-${i}">
        <header><h4 id="investigation-step-${i}">${i + 1}. ${milestoneLabels[kind]}</h4><time>${esc(date)}</time>
          <p class="card-sub">AI summary · No human endorsement</p>
        </header>
        <div>
          <p>${esc(observed)}</p>
          <p><strong>Limit</strong> · ${esc(limit)}</p>
          ${kind === "follow_up" && access === "sources" ? '<p class="card-sub">Detailed results are available only in the local research edition.</p>' : ""}
          <details><summary>Related sources (${refs.length})</summary>
            <ul>${refs.map(ref => `<li>${refLink(ref, sources.get(ref))}
              <div class="card-sub">${review_material ? `Material in this question’s AI review · ${esc(depths[review_material[ref]])}` : "This question awaits its own review."}</div>
            </li>`).join("")}</ul>
          </details>
        </div>
      </article>`).join("")}`;
}

function renderInvestigation(q, summary) {
  const { investigation } = q;
  const box = document.getElementById("research-investigation");
  box.hidden = !investigation;
  if (!investigation) { box.replaceChildren(); return; }
  const outcomes = {
    insufficient: "Insufficient for this question", excluded: "Excluded from this question",
    pending: "Assessment pending", access_recorded: "Access recorded",
  };
  const { entries, as_of, scope, threshold } = investigation;
  box.innerHTML = investigation.milestones ? milestoneList(q) : `<div class="card-head"><h3 id="investigation-title">Investigation history</h3>
      <small>As of <time>${esc(as_of)}</time></small></div>
    <p>${esc(scope)}</p>
    <p><strong>Evidence needed</strong> · ${esc(threshold)}</p>
    <p class="card-sub">These advisory AI checks carry no human endorsement and leave source grades unchanged.</p>
    ${entries.map(({ id, label, doi, pmid, correction, steps }) => `
      <article data-investigation-entry="${esc(id)}" tabindex="-1" aria-labelledby="investigation-${esc(id)}">
        <header>
          <h4 id="investigation-${esc(id)}">${externalLink(doiUrl(doi), label)}</h4>
          ${pmid ? externalLink(pubmedUrl(pmid), `PMID ${pmid}`) : ""}
          ${correction ? `<p class="investigation-correction">
            <strong>${externalLink(doiUrl(correction.doi), "Published correction")}</strong>
            ${esc(correction.note)}</p>` : ""}
        </header>
        <ol role="list">${steps.map(step => `<li data-outcome="${esc(step.outcome)}">
          <div class="proof-row">
            <strong>${esc(({ abstract: "Abstract only", manuscript: "Accepted manuscript" })[step.material] || cleanLabel(step.material))}</strong>
            <time>${esc(step.date)}</time>
            <span class="pill pill-neutral">${esc(outcomes[step.outcome])}</span>
          </div>
          <p>${esc(step.observed)}</p>
          ${step.limit ? `<p><strong>Limit</strong> · ${esc(step.limit)}</p>` : ""}
        </li>`).join("")}</ol>
      </article>`).join("")}`;
  for (const button of summary.querySelectorAll("[data-investigation-jump]")) {
    const heading = document.getElementById(`investigation-${button.dataset.investigationJump}`);
    button.addEventListener("click", () => focusReviewTarget(heading.closest("article")));
  }
}

function renderDiscovery(q) {
  const box = document.getElementById("research-discovery");
  const run = ATLAS.discovery;
  const entry = run?.questions[q.id];
  box.hidden = !entry;
  if (!entry) {
    box.replaceChildren();
    return;
  }
  const counts = run.summary;
  const progress = ATLAS.screen_progress[q.id];
  box.innerHTML = `<h3 id="discovery-title">Literature screen · ${esc(run.date)}</h3>
    ${run.historical ? '<p class="pill pill-warn">Historical screen · Evidence or questions have changed</p>' : ""}
    ${progress.reassessed.length ? "<p>The original screen led to the reassessment above.</p>"
      : `<p><strong>${esc(entry.action)}</strong> · ${esc(entry.reason)}</p>`}
    <ul>${entry.leads.map(id => {
      const study = run.leads[id];
      return `<li>${externalLink(pubmedUrl(id), study.label)}
        <span class="card-sub"> · ${esc(study.depth)} · PMID ${esc(id)}</span>
        ${progress.reassessed.includes(id) ? '<span class="pill pill-neutral">Reassessed</span>' : `<br>${esc(study.finding)}`}</li>`;
    }).join("")}</ul>
    ${progress.pending.length ? '<p class="card-sub">Unreviewed leads do not change the recorded answer or evidence grades.</p>' : ""}
    <details><summary>Search coverage and limits</summary>
      <p>For this question, topic searches returned ${entry.topic.returned} records, including ${entry.topic.retrieved} of the ${entry.topic.cited} cited at the time.
        Earlier papers can fall outside the search window. We checked citations separately by identifier.</p>
      <strong>Across all ${counts.questions} questions</strong>
      <p>${counts.unique} distinct PubMed results. ${counts.hits} of ${counts.controls} prespecified papers found by topic.</p>
      <p>Identifier checks covered ${counts.pubmed} cited papers in PubMed and ${counts.crossref} in Crossref.
        ${counts.alerts} cited papers with linked alerts. ${counts.incomplete} incomplete checks.</p>
      <p>${esc(run.limits)}</p>
    </details>`;
}

const RETINAL_PATH = ["retinal_rod_cell", "rod_bipolar_cell", "aii_amacrine_cell",
  "off_midget_bipolar_cell", "retinal_ganglion_cell"];

function renderFindings({ findings = [] }) {
  const box = document.getElementById("research-findings");
  box.hidden = findings.length === 0;
  if (box.hidden) { box.replaceChildren(); return; }
  const labels = { same_data: "Same data", independent_sample: "Reported independent sample", held_out: "Reported held-out data",
    prior_art: "Prior work", null_result: "No match in scope", unmatched_in_scope: "No match in this search" };
  const label = value => esc(labels[value] || cleanLabel(value));
  box.innerHTML = `<h3>Research leads</h3>
    <p>These observations suggest things to test. The atlas makes no claim of novelty. Each check records which evidence it used.</p>
    ${findings.map(f => `<details class="research-lead" data-finding="${esc(f.id)}">
      <summary><span class="pill pill-neutral">${label(f.kind)} · ${label(f.status)}</span>
        ${f.inputs_changed ? '<span class="pill pill-warn">Inputs changed · Recheck</span>' : ""}
        ${esc(f.observation)}</summary>
      <p><strong>Where to look</strong> · ${esc(f.locator)}</p>
      <p><strong>Search scope</strong> · ${esc(f.scope)}</p>
      <p><strong>Alternative explanation</strong> · ${esc(f.alternative)}</p>
      <p><strong>Test</strong> · ${esc(f.test)}</p>
      <p class="card-sub">${label(f.by)} · ${esc(f.date)} · ${esc(f.id)} · Prior work · ${label(f.prior_art)}</p>
      ${(f.checks || []).map(c => `<p><strong>${label(c.basis)} · ${label(c.result)}</strong>
        <small>${label(c.by)} · ${esc(c.date)}</small><br>${esc(c.evidence)}
        ${c.sample ? `<br>${esc(c.sample)} · ${esc(c.separation)} Data separation has not been independently verified.` : ""}</p>`).join("")}
    </details>`).join("")}`;
}

function reconciliationDetails(row) {
  const labels = { reported: "Reported", reproduced: "Reproduced from the same data",
    sensitivity: "Sensitivity", unresolved: "Still unresolved", next: "Next check" };
  return `<details data-reconciliation="${esc(row.id)}">
    <summary>Evidence reconciliation · ${esc(row.title)}</summary>
    <p class="card-sub">${esc(row.date)} · Advisory analysis of existing data. Independent replication remains
      unestablished. Source verification and human applicability are unchanged.</p>
    ${Object.entries(labels).map(([key, label]) =>
      `<p><strong>${label}</strong> · ${esc(row.checks[key])}</p>`).join("")}
    <details><summary>Check the numbers and sources · ${row.files.length} files</summary>
      <ul>${row.files.map(file => `<li>${externalLink(file.url, file.locator)}
        ${row.measures.filter(m => m.role === file.role).map(m =>
          `<div>${esc(m.scope)} · <strong>${esc(m.value)} ${esc(m.unit.replaceAll("_", " "))}</strong></div>`).join("")}
        </li>`).join("")}</ul>
    </details>
  </details>`;
}

function renderRobustness(question) {
  const select = document.getElementById("research-check");
  const box = document.getElementById("check-result");
  const withheld = question.robustness.status === "withheld";
  document.getElementById("research-robustness").hidden = withheld;
  const checks = question.robustness.checks || [];
  const active = STATE.views.research.check;
  select.closest("label").hidden = checks.length < 2;
  document.getElementById("check-count").textContent = `Compare methods and samples · ${checks.length} checks`;
  select.replaceChildren(...checks.map((c, i) => new Option(`${i + 1} · ${c.label || c.choice}`, c.id)));
  if (active) select.value = active;
  box.innerHTML = withheld ? "" : robustnessPanel(question.robustness, active);
  bindInspectButtons(box);
}

function renderResearch() {
  const q = selectedQuestion();
  const { investigation } = q;
  const review = q.review;
  const checks = localReview?.scientificArguments(q) || [];
  renderDiscovery(q);
  renderFindings(q);
  renderRobustness(q);
  setupOrigins(q);
  renderDependents();
  const { access, target_tiers, observations } = ATLAS.question_states[q.id];
  const { count, note } = verificationSummary(target_tiers);
  const grades = Object.entries(target_tiers).map(([tier, n]) => `${n} at ${tier}`).join(", ");
  const refs = new Set(q.sources.map(s => s.ref)).size;
  const onlyClaims = !observations && !q.sources.some(s => ATLAS.homology.some(h => h.id === s.target));
  const scope = onlyClaims ? (count === 1 ? "Claim" : "Claims") : "Graded targets";
  const references = investigation ? sourceCount(refs, investigation.entries ? "starting" : "comparison") : `${refs} ${refs === 1 ? "reference" : "references"}`;
  const caveat = [
    count ? note || `${scope} · ${grades}.` : "",
    count && (investigation || q.sources.length > count + observations)
      ? `${count} ${scope.toLowerCase()} across ${references}.` : "",
    observations ? `${observations} quantitative observations${count ? "" : ` across ${references}`} carry no claim tier.` : "",
    "Human applicability is assessed separately.",
  ].filter(Boolean).join(" ");
  const availability = {
    question: investigation && q.work === "ready" ? "Starting packet ready" : cleanLabel(q.work),
    sources: "AI review · Summary and sources", table: "Aggregate results available",
    review: review?.reassessment ? "Reassessment complete" : "Review complete",
  }[access];
  document.getElementById("research-announcement").textContent =
    `${q.title} ${availability}. Answer · ${cleanLabel(q.status)}. ${note}` +
    (investigation ? ` Investigation history with ${historyCount(investigation)}.` : "");
  const summary = document.getElementById("research-summary");
  summary.dataset.access = access;
  summary.innerHTML = `<h3>${esc(q.title)}</h3>
    <div class="proof-row"><span class="pill pill-neutral">${esc(availability)}</span>
    <span class="pill pill-neutral">Answer · ${esc(cleanLabel(q.status))}</span>
    <span class="pill pill-neutral">${esc(screenLabel(ATLAS.screen_progress[q.id]))}</span>
    <button type="button" class="entity-chip" data-inspect="${esc(q.node)}">${esc(cleanLabel(NODES_BY_ID.get(q.node).label))}</button>
    ${q.mapping ? `<button type="button" class="entity-chip" data-inspect="${esc(q.mapping)}">Inspect original mapping</button>` : ""}</div>
    <p class="${note ? "study-verification" : "card-sub"}" data-question-verification><strong>Source verification</strong> · ${esc(caveat)}</p>
    <p>${esc(review?.answer || q.question)}</p>
    ${historyOverview(q)}
    ${q.release_notice ? `<p class="release-notice">${esc(q.release_notice)}</p>` : ""}
    ${checks.map(a => localReview.argumentViews[a.id].render(a)).join("")}
    ${q.contact_trace ? localReview.retinalProfile(q, EDGES_BY_ID, RETINAL_PATH) : ""}
    ${["rq-vision-crossing", "rq-vision", "rq-vision-retina", "rq-retina-cell-ids", "rq-pupil", "rq-circadian"].includes(q.id)
      ? '<a class="experiment-link" href="#tab=systems&amp;system=light">Follow the light · Compare three routes →</a>' : ""}
    ${experimentLinks(q.node)}
    ${comparisonLink(OBSERVATIONS.get(q.sources[0].target))}
    ${review ? `<p><strong>Limits</strong> · ${esc(review.limits)}</p>
      <p class="card-sub">Advisory AI review · ${esc(review.date)} · ${esc(review.agents)} No change to source tiers.</p>` : ""}
    ${review?.reassessment ? `<div id="research-change">
      <h4>What changed after reassessment?</h4>
      <p>${esc(review.reassessment.changed)}</p>
      <p><strong>What stays the same</strong> · ${esc(review.reassessment.unchanged)}</p>
      <details><summary>Previous answer · ${esc(cleanLabel(q.previous_review.outcome))}</summary>
        <p>${esc(q.previous_review.answer)}</p>
        <p><strong>Previous limits</strong> · ${esc(q.previous_review.limits)}</p></details>
    </div>` : ""}
    ${(q.reconciliations || []).map(reconciliationDetails).join("")}
    <details><summary>Review criteria</summary>${review ? `<p>${esc(q.question)}</p>` : ""}<p>${esc(q.criterion)}</p></details>`;
  syncReadouts(summary);
  bindInspectButtons(summary);
  renderInvestigation(q, summary);
  for (const a of checks) localReview.argumentViews[a.id].bind(summary, a);
  renderScenario();

  const analysis = review?.analysis ?? q.analysis;
  const results = document.getElementById("research-analysis");
  results.hidden = !analysis;
  results.innerHTML = analysis ? `<h3>Atlas reanalysis</h3>
    ${measurementScope(q.id)}
    <p>${esc(analysis.method)}</p>
    <div class="table-wrapper" tabindex="0" role="region" aria-label="${esc(analysis.caption)}">
      <table class="${analysis.columns.length >= 4 ? "wide-analysis" : ""}">
      <caption>${esc(analysis.caption)}</caption>
      <thead><tr>${analysis.columns.map(c => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${analysis.rows.map(([id, ...values]) => `<tr><th scope="row">${esc(id)}</th>
        ${values.map((value, i) => `<td data-label="${esc(analysis.columns[i+1])}">${esc(value)}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>
    <p><strong>Sensitivity checks</strong> · ${esc(analysis.sensitivity)}</p>` : "";

  const studies = document.getElementById("research-studies");
  studies.dataset.section = investigation?.entries ? "Starting sources" : investigation ? "Comparison sources" : "Source findings";
  studies.innerHTML = `<h3>${review ? "What the studies establish" : studies.dataset.section}</h3>
    ${count ? '<p class="card-sub">A grade covers the claim or mapping across its sources. Each citation has its own verdict.</p>' : ""}
    ${review ? `<p><strong>Study overlap</strong> · ${esc(cleanLabel(review.overlap.status))}. ${esc(review.overlap.reason)}</p>
      <p><strong>What the blind reading added</strong> · ${esc(review.comparison)}</p>
      <p class="card-sub">The two assessments below concern each complete claim as written. Open the original to compare.</p>` : ""}
    ${questionSources(q)}`;
  bindInspectButtons(studies);

  const list = ids => (ids || []).map(id => {
    const other = ATLAS.research_questions.find(x => x.id === id);
    return `<li>${questionLink(other)} · ${esc(cleanLabel(other.work))}</li>`;
  }).join("");
  document.getElementById("research-next").innerHTML = `<h3>Next steps</h3>
    ${investigation ? `<p><strong>Next check</strong> · ${esc(investigation.next_check)}</p>` : ""}
    <p>${investigation && q.work === "ready" ? "Formal review of the starting packet remains open. Blind readers must seal their initial readings before seeing this history."
      : q.release_notice ? "Open a study above to inspect its source and verification history." : review ? esc(review.next) : q.work === "blocked" ? "Complete the prerequisite reviews first." : "Ready for a blind extraction and separate anatomy and methods reviews."}</p>
    ${q.depends_on?.length ? `<strong>Prerequisite reviews</strong><ul>${list(q.depends_on)}</ul>` : ""}
    ${q.follow_ups?.length ? `<strong>Follow-up questions</strong><ul>${list(q.follow_ups)}</ul>` : ""}`;
  renderReviewIndex(q);
}

// Grade a target once. Keep every claim–reference address available to deep links.
function questionSources(q) {
  const groups = new Map();
  for (const s of q.sources) {
    if (!groups.has(s.target)) groups.set(s.target, []);
    groups.get(s.target).push(s);
  }
  return [...groups].map(([id, sources]) => {
    const claim = ALL_ASSERTIONS.find(a => a.id === id);
    const mapping = ATLAS.homology.find(h => h.id === id);
    const observation = OBSERVATIONS.get(id);
    const structural = isStructuralClaim(claim);
    const grade = claim ? tierPill(claim.tier, "Claim")
      : mapping ? tierPill(mapping.verification.tier, "Mapping")
      : '<span class="pill pill-neutral">Observation · ungraded</span>';
    const subject = structural ? `${speciesName(claim.species)} structural link` : "";
    const rows = sources.map(s => {
      const r = q.review?.readings.find(row => row.target === id && row.ref === s.ref);
      const citations = (claim || mapping)?.citations?.filter(c => c.ref === s.ref) || [];
      return `<article class="assertion-card" id="reading-${esc(id)}-${esc(s.ref)}" tabindex="-1">
        ${refLink(s.ref, observation)}
        ${observation ? donorDetails(observation.sample) : ""}
        ${citations.map(c => `${citationVerdict(c, structural, !!mapping)}${sampleDetails(c)}`).join("")}
        ${r ? `<p>${esc(r.finding)}</p><p><strong>Limit</strong> · ${esc(r.limit)}</p>
          ${discrepancyDetails(r)}
          <details><summary>Sample, source location and reviewer findings</summary>
          <p>${esc(r.sample)}</p><p>${esc(r.locator)} · ${esc(cleanLabel(r.depth))}${r.source_route ? ` · ${esc(({ pubmed: "PubMed", pmc_api: "PMC API" })[r.source_route] || cleanLabel(r.source_route))}` : ""}</p>
          ${r.source_version ? `<p>${esc(r.source_version)} · ${esc(r.access_basis || "")}</p>` : ""}
          ${(r.inspections || []).map(i => `<aside class="card-sub"><strong>Separate inspection · ${esc(cleanLabel(i.actor))}</strong>
            <p>${esc(i.note)}</p><p>${externalLink(i.source, i.locator)} · ${esc(i.date)} · ${esc(i.version)} · ${esc(cleanLabel(i.route))} · ${esc(cleanLabel(i.scope))}</p>
            <p>Reuse · ${esc(cleanLabel(i.reuse))}. ${i.basis ? esc(i.basis) + ' ' : ''}This observation carries no verification credit.</p></aside>`).join("")}
          ${r.extraction ? `<p><strong>Blind extraction</strong> · ${esc(r.extraction)}</p>` : ""}
          <p>Anatomy · ${esc(cleanLabel(r.anatomy))} &nbsp; Methods · ${esc(cleanLabel(r.methods))}</p></details>` : ""}
        <button type="button" class="entity-chip" data-inspect="${esc(s.target)}">${observation ? "Inspect count" : "Inspect original claim"}</button></article>`;
    }).join("");
    return `<div class="source-group" data-target="${esc(id)}">
      <div class="proof-row">${grade}${claim ? `<small>${esc(reviewSummary(claim))}</small>` : ""}${sources.length > 1 ? `<small>${sources.length} citations</small>` : ""}</div>
      ${claim ? `<div class="source-claim">${claimText(claim)}</div>` : ""}
      ${structural ? `<strong>${esc(subject)} · direction unresolved by this evidence</strong>` : ""}
      ${rows}</div>`;
  }).join("");
}

function isStructuralClaim(a) {
  return EDGES_BY_ID.get(a?._itemId)?.relation === "structurally_connected_to";
}

// A recorded verdict, reader disagreement and any outstanding review are separate facts.
function citationStatus(c, scope) {
  const warnings = citationCautions(c, { includeAssessment: false });
  const labels = {
    supports: `Supports ${scope}`,
    partial: `Partial support for ${scope}`,
    does_not_support: assessmentLabel(c),
    cannot_assess: "Cannot assess", pending: "Formal review pending",
  };
  const cls = c.assessment === "counterevidence" ? "danger" : warnings.length || c.support === "does_not_support" ? "warn" :
    ({supports: "ok", partial: "warn"})[c.support] || "neutral";
  const verdict = labels[c.support] || cleanLabel(c.support || "unknown");
  const depth = readingDepth(c);
  const flagged = c.support === "does_not_support";
  return `<span class="pill pill-${cls}">${warnings.length && !flagged ? "Recorded verdict · " : ""}${esc(verdict)}</span>
    ${depth ? `<small class="reading-depth">Read · ${esc(depth)}</small>` : ""}
    ${warnings.map(note => `<span class="pill pill-warn">${esc(note)}</span>`).join("")}`;
}

function citationVerdict(c, structural, mapping = false) {
  const scope = structural ? "the structural link" : mapping ? "this mapping" : "this claim";
  const readings = (c.readers || []).map(r => r.verdict === "does_not_support" ? "no_support_found" : r.verdict);
  const split = new Set(readings).size > 1;
  const readerType = c.readers?.every(r => r.model) ? "AI readings" : "Readings";
  const detail = split ? readings.map(cleanLabel).join(" / ")
    : readings.length > 1 ? `${readings.length} × ${cleanLabel(readings[0])}` : "";
  return `<div class="citation-verdict" data-ref="${esc(c.ref)}" data-verdict="${esc(c.assessment || c.support)}">
    ${citationStatus(c, scope)}
    ${detail ? `<small>${readerType} · ${esc(detail)}</small>` : ""}
  </div>`;
}

function ledgerCitations(a, query, inspector = false) {
  const citations = a.citations || [];
  const hits = matchingCitations(a, query, ledgerDepth(STATE));
  if (inspector && (citations.length < 2 || !hits.length)) return "";
  // Never hide open reviews behind the query or the button for other citations.
  const flagged = citations.filter(c => !hits.includes(c) && citationCautions(c).length);
  const entry = (c, label) => `<div class="ledger-citation">
    ${label} · <strong>${esc(c.ref)}</strong>${citationVerdict(c, isStructuralClaim(a))}
    ${citations.length > 1 && c.locator ? `<small>${esc(c.locator)}</small>` : ""}
  </div>`;
  const matched = hits.map(c => entry(c, "Matched citation")).join("");
  const warnings = flagged.map(c => entry(c, "Citation review")).join("");
  const more = citations.filter(c => !hits.includes(c) && !flagged.includes(c));
  if (!hits.length || !more.length) return matched + warnings;
  if (inspector) return matched + warnings + more.map(c => entry(c, "Also cited")).join("");
  const count = new Set(citations.map(c => c.ref)).size;
  return matched + warnings + `<button type="button" class="entity-chip" data-inspect="${esc(a.id)}">
    See ${count === 2 ? "both" : `all ${count}`} sources for this claim</button>`;
}

function excludedVote(reader) {
  return reader.support_withheld
    ? '<span class="pill pill-warn">Excluded from support · Reader flagged a failed part</span>' : "";
}

function methodRows(profile) {
  const roles = { design: "Experimental design", intervention: "Intervention", measurement: "Measurement", analysis: "Analysis" };
  return `<dl>${Object.entries(roles).map(([key, title]) => {
      const terms = profile[key].map(cleanLabel);
      return `<div><dt>${title}</dt><dd>${terms.length
        ? esc(terms.join(" · ")) : '<span class="unclassified">Unclassified in the atlas</span>'}
        ${profile.details?.[key] ? `<span class="method-detail">${esc(profile.details[key])}</span>` : ""}</dd></div>`;
    }).join("")}</dl>`;
}

// Animal or participant counts belong to the arm. Each result keeps its
// own denominator and locator, even when adjacent results share them.
function studyArms(profile) {
  return `<p>The source tier applies to the claim and the label to the citation. Individual observations are ungraded.</p>
    <p class="study-limit"><strong>Across arms</strong> · ${esc(profile.limit)}</p>
    ${profile.arms.map(({id, title, population, sample, roles, observations, limit}) => `
      <section class="study-arm" data-arm="${esc(id)}">
        <h4>${esc(title)}</h4>
        <div>${esc(population)}</div>
        <p><strong>Sample · ${esc(sample.n)} ${esc(sample.unit)}</strong> · ${esc(sample.sampling)}</p>
        <p class="study-limit"><strong>Limit</strong> · ${esc(limit)}</p>
        <ul class="arm-results">${observations.map(o => `
          <li data-observation="${esc(o.id)}">
            <div><strong>${esc(o.label)}</strong> <b>${esc(o.value)}${o.unit === "%" ? "" : " "}${esc(o.unit)}</b></div>
            <span>Denominator · ${esc(o.denominator)}</span>
            <small>${esc(o.locator)}</small>
            ${[...new Set([o.graphic?.note, o.marker_caution].filter(Boolean))]
              .map(note => `<p class="study-limit">${esc(note)}</p>`).join("")}
          </li>`).join("")}</ul>
        <details>
          <summary>Arm methods<span class="sr-only"> · ${esc(title)}</span></summary>
          ${methodRows(roles)}
        </details>
      </section>`).join("")}`;
}

// As in the pupil viewer, fix the illuminated eye across each row. Look up
// observations by both axes so a change in source order cannot swap sides.
function repeatedPupils(series) {
  const sides = ["A", "B"];
  const cells = series.observations.filter(o => o.outcome === "amplitude");
  const ratios = series.observations.filter(o => o.outcome === "ratio");
  const mean = o => `<b>${o.mean.toFixed(1)}</b> <span>(${o.sd.toFixed(1)})</span>`;
  const amplitude = (lit, pupil) => {
    const o = cells.find(row => row.illuminated === lit && row.recorded === pupil);
    return `<td data-observation="${esc(o.id)}" data-response="${esc(o.response)}">
      <small>${esc(cleanLabel(o.response))}</small>${mean(o)}${o.baseline_check === "discrepant" ? "<sup>*</sup>" : ""}</td>`;
  };
  return `<section class="study-arm repeated-pupils" data-series="${esc(series.id)}">
    <h4>Repeated measurements · ${esc(series.people)} people</h4>
    <p class="study-limit">${esc(series.sequence)} The number of people with complete response pairs is ${esc(series.paired_n)}.</p>
    <p><strong>A</strong> · ${esc(series.side_a)}<br><strong>B</strong> · ${esc(series.side_b)}</p>
    <p>Read across for the same illuminated eye and down for the same pupil.
      The response is direct in the lit eye and consensual in the other eye.
      Parentheses show standard deviations.</p>
    <table><caption>Mean constriction (mm)</caption>
      <thead><tr><th scope="col">Eye lit</th><th scope="col">Pupil A</th><th scope="col">Pupil B</th></tr></thead>
      <tbody>${sides.map(lit => `<tr><th scope="row">${lit}</th>${sides.map(pupil => amplitude(lit, pupil)).join("")}</tr>`).join("")}</tbody>
    </table>
    ${cells.filter(o => o.baseline_check === "discrepant").map(o => `
      <p class="study-limit"><strong>* Eye ${esc(o.illuminated)} lit, pupil ${esc(o.recorded)}</strong> · Assuming the same baseline, people and weights,
        ${o.rest_mm.toFixed(1)} mm at rest minus ${o.minimum_mm.toFixed(1)} mm at minimum cannot give the reported
        ${o.mean.toFixed(1)} mm even with rounding.</p>`).join("")}
    <table><caption>Consensual ÷ direct</caption>
      <thead><tr><th scope="col">Pupil</th><th scope="col">Mean of ratios</th><th scope="col">Ratio of means</th></tr></thead>
      <tbody>${ratios.map(o => `<tr data-observation="${esc(o.id)}"><th scope="row">${esc(o.recorded)}</th>
        <td>${mean(o)}</td><td>${esc(o.ratio_of_means)}</td></tr>`).join("")}</tbody>
    </table>
    <p>The study averaged individual ratios. The atlas also divides the two printed means for each pupil.</p>
    <p class="study-limit">${esc(series.limit)}</p>
    <details>
      <summary>Source rows and baseline check</summary>
      <p>${esc(series.baseline)}</p>
      <ul>${cells.map(o => `<li><strong>Eye ${esc(o.illuminated)} lit, pupil ${esc(o.recorded)}</strong> · ${esc(o.locator)}.
        Rest ${o.rest_mm.toFixed(1)} mm, minimum ${o.minimum_mm.toFixed(1)} mm.</li>`).join("")}
      ${ratios.map(o => `<li><strong>Pupil ${esc(o.recorded)} ratio</strong> · ${esc(o.locator)}</li>`).join("")}</ul>
    </details>
  </section>`;
}

// Wave totals describe scans. The attendance breakdown counts people, and
// the grouping levels belong to the fit. None supplies a visit-to-ID map.
function longitudinalMRI(series) {
  const waves = series.observations.filter(o => o.kind === "wave").sort((a, b) => a.wave - b.wave);
  const attendance = series.observations.filter(o => o.kind === "attendance").sort((a, b) => a.visits - b.visits);
  const model = series.observations.find(o => o.kind === "model_counts");
  return `<section class="study-arm longitudinal-series" data-series="${esc(series.id)}">
    <h4>Repeat MRI · The ${esc(attendance[0].locator)} implies ${esc(series.repeat_people)} of ${esc(series.people)} children had scans at two or more waves</h4>
    <p class="study-limit"><strong>${esc(series.measure)}</strong> · ${esc(series.limit)}</p>
    <table>
      <caption>Mean age and range in ${esc(series.age_unit)}</caption>
      <thead><tr><th scope="col">Wave and scanner</th><th scope="col">Scans</th>
        <th scope="col">Age</th></tr></thead>
      <tbody>${waves.map(w => `<tr data-observation="${esc(w.id)}">
        <th scope="row">Wave ${esc(w.wave)}<span>${esc(w.scanner)}</span></th>
        <td>${esc(w.scans)}</td><td>${esc(w.mean_age)}<span>${esc(w.min_age)}–${esc(w.max_age)}</span></td>
      </tr>`).join("")}</tbody>
    </table>
    <p>The wave totals alone cannot identify which children took part in more than one wave.</p>
    <p class="study-limit" data-observation="${esc(model.id)}">
      <strong>Visit linkage · ${esc(cleanLabel(series.linkage))}</strong><br>
      The waves total ${esc(series.reported_scans)} scans. The figure caption implies ${esc(series.caption_visits)} visits.
      Each model in ${esc(model.locator)} lists ${esc(model.observations)} observations and ${esc(model.levels)} grouping IDs.
      How those IDs correspond to children remains unclear.</p>
    ${series.within_person_age_effect === "not_separated" ? `<p>The age term does not separate changes within children
      from age differences between children.</p>` : ""}
    <details>
      <summary>Attendance, schedule and sources</summary>
      <ul>${attendance.map(a => `<li data-observation="${esc(a.id)}">${esc(a.people)} children with
        ${esc(a.visits)} ${a.visits === 1 ? "visit" : "visits"} · ${esc(a.locator)}</li>`).join("")}</ul>
      <p>Follow-up schedule · ${esc(waves[0].timing_locator)}. Scanners · ${esc(waves[0].scanner_locator)}.
        ${esc(series.timing)}</p>
      <ul>${waves.map(w => `<li>${esc(w.locator)} · age standard deviation ${esc(w.sd_age)}
        ${esc(series.age_unit)}. Follow-up around ${esc(w.planned_month)} months after ${esc(series.time_origin)}.</li>`).join("")}</ul>
      <p>Model counts · Supplementary workbook, ${esc(model.locator)}</p>
    </details>
  </section>`;
}

// Keep methods on the exact citation. One paper can support the same claim
// through multiple methods, and each reader retains their own original label.
function citationMethods(c) {
  const profile = c.method_roles ?? ATLAS.method_roles[c.evidence || "unclassified"];
  const { basis, locator } = profile;
  const depth = profile.annotation_depth === "abstract_only" ? "Abstract only" : "Full text";
  const origin = { source: "Agent annotation · " + depth, label: "From citation label", unclassified: "Unclassified" }[basis];
  const label = c.evidence ? cleanLabel(c.evidence) : "";
  const classification = c.source_class ?? ATLAS.source_classes[c.evidence];
  const source = { primary: "Primary study", synthesis: "Synthesis" }[classification] ?? "Unclassified";
  return `<details class="method-roles" data-basis="${esc(basis)}"${basis === "source" ? " open" : ""}>
    <summary>Study methods · ${origin}<span class="sr-only"> · ${esc(c.ref)}${label ? " · Citation label · " + esc(label) : ""}</span></summary>
    <p><strong>Source type</strong> · ${source}</p>
    ${profile.longitudinal ? longitudinalMRI(profile.longitudinal) : ""}
    ${profile.repeated?.design === "bilateral_light" ? repeatedPupils(profile.repeated) : ""}
    ${profile.arms?.length ? studyArms(profile) : methodRows(profile)}
    ${locator ? `<p><strong>Methods source</strong> · ${esc(locator)}</p>` : ""}
    <p>These entries describe this citation. Source support and applicability to humans are assessed separately.</p>
  </details>`;
}

function citationLabel(c) {
  return c.evidence ? `<span class="pill pill-neutral citation-label">Citation label · ${esc(cleanLabel(c.evidence))}</span>` : "";
}

function readerMethods(r) {
  const label = r.evidence_class ? `<div class="reader-label">Reader label · ${esc(cleanLabel(r.evidence_class))}</div>` : "";
  if (!r.method_roles) return label;
  return `${label}<details class="method-roles" data-basis="reader">
    <summary>Methods reported by this reader<span class="sr-only"> · ${esc(r.model_id || r.model)}</span></summary>
    ${methodRows(r.method_roles)}
  </details>`;
}

function sampleDetails(citation) {
  return donorDetails(ATLAS.references[citation.ref]?.samples?.[citation.sample]);
}

function donorDetails(sample) {
  if (!sample) return "";
  const { age, stage, reported_sex: sex, individuals: n } = sample;
  const ageLabel = age === "unknown" ? "age unknown"
    : `${age.min === age.max ? age.min : age.min + "–" + age.max} ${age.unit} (${age.at})`;
  const sexCounts = sex === "unknown" ? [] : Object.entries(sex);
  const remaining = Number.isInteger(n) ? n - sexCounts.reduce((total, [, count]) => total + count, 0) : 0;
  const labels = sexCounts.map(([category, count]) => `${count} ${category}`);
  if (labels.length && remaining > 0) labels.push(`${remaining} unspecified`);
  const size = n === "unknown" ? "individual count unknown" : `${n} individual${n === 1 ? "" : "s"}`;
  return `<details class="sample-details">
    <summary>Study sample · ${esc(size)} · ${esc(stage === "unknown" ? "stage unknown" : stage)} · ${esc(ageLabel)}</summary>
    <p>${esc(sample.description)} Reported sex counts · ${esc(labels.join(", ") || "unknown")}.</p>
    <p class="card-sub">${esc(sample.locator)}. These are sample characteristics. Age or sex differences require separate evidence.</p>
  </details>`;
}

function nodeChip(id) {
  return `<button type="button" class="entity-chip" data-inspect="${esc(id)}">${esc(cleanLabel(NODES_BY_ID.get(id)?.label || id))}</button>`;
}

function passageRow(edge) {
  if (!edge?.waypoints?.length || edge.human_direction?.state === "admitted") return "";
  return `<div class="proof-row"><strong>Passes through</strong> ${edge.waypoints.map(nodeChip).join(" · ")}</div>`;
}

function pathSymbol(hp) {
  if (hp.result === "absent") return "· reported absent ·";
  const selection = humanConnection(hp, EDGES_BY_ID);
  return selection ? glyph(selection.kind) : "· no eligible route ·";
}

function projectionNote(proof) {
  if (proof?.state !== "admitted") return "";
  const { claim, ref } = proof.observations[0];
  return `<div class="connection-limit">
    <strong>${esc(directionLabel(proof))}</strong>
    <p>${proof.route === "ribbon"
      ? "One identified release zone and receiving membrane in this specimen. Transmission, prevalence and the next step remain open."
      : "At least one terminal in CA3 is attributable to these cells in this preparation. This observation cannot establish a synapse, a signal effect or a second step."}</p>
    <button class="row-inspect-btn" type="button" data-inspect="${esc(claim)}">Inspect ${esc(claim)}</button> · ${esc(ref)}
  </div>`;
}

function scopePill(a) {
  const labels = { broader: "Broader taxon", outside: "Different taxon", narrower: "Narrower taxon" };
  if (!labels[a.taxon_scope]) return a.context_only ? '<span class="pill pill-neutral">Context only for this connection</span>' : "";
  return `<span class="pill pill-warn">${labels[a.taxon_scope]} · context only</span>`;
}

function mappingSummary(h) {
  const endpoint = role => {
    const part = h[role];
    const taxon = h[role + "_species"];
    return `<div><strong>${esc(speciesName(taxon))}</strong>
      <span class="card-sub">${esc(taxon)}</span>
      <div>${esc(part.label)}</div>
      <div class="atlas-term">${esc(part.id)} · ${esc(part.atlas || "Atlas ID pending")}</div></div>`;
  };
  const reasons = [];
  if (h.correspondence_conflict) reasons.push("The studies propose different degrees of correspondence for this pair.");
  if (h.transfer_limits?.includes("nonspecific_taxon")) reasons.push("The taxon label is broader than a single species. This comparison needs a species-specific observation.");
  if (h.transfer_limits?.includes("multiple_human_targets")) reasons.push("This source region has more than one proposed human counterpart.");
  if (!h.endpoints_grounded) reasons.push("Both sides need a species-specific atlas reference.");
  if (!h.independent_basis) reasons.push("The proposal needs separate evidence from development, gene expression or tissue structure.");
  if (!h.regional_limit && h.correspondence === "partial") reasons.push("A partial regional match leaves the connection unresolved.");
  if (h.transfer_limits?.includes("source_review_incomplete")) reasons.push("The source review has yet to establish this match.");
  return `<div class="mapping-pair">${endpoint("subject")}${endpoint("object")}</div>
    <p class="connection-limit"><strong>${h.transfer_limits?.length ? "Human direction unresolved" : "Check the connection separately"}</strong>
      ${esc(h.regional_limit || "")} ${esc(reasons.join(" "))} Identifying a region cannot establish a pathway.</p>
    ${h.related_mappings?.length ? `<p>Other studies of this pair ${h.related_mappings.map(i =>
      `<button type="button" class="entity-chip" data-inspect="${esc(i)}">${esc(i)}</button>`).join(" ")}</p>` : ""}`;
}

function sourceStatus(item) {
  const label = statusPill(item.status);
  if (!item.projection_status || item.status === item.projection_status) return label;
  return `Report ${label} · Relation ${statusPill(item.projection_status)}`;
}

function connectionGrade(item) {
  if (item?.association_tier != null) return routePill("Association", item.association_tier);
  if (item?.connection_tier == null) return "";
  if (item.result === "ambiguous") return '<span class="pill pill-neutral">Ambiguous result</span>';
  if (item.result === "absent") return '<span class="pill pill-neutral">Reported absent</span>';
  const structural = item.relation === "structurally_connected_to";
  return routePill(structural ? "Structure" : "Connection", item.connection_tier);
}

function directionNote(edge) {
  const review = edge.direction_review;
  if (!review) return "";
  return `<div class="connection-limit endpoint-note">
    <strong>Direction inferred from anatomy</strong>
    <p>${esc(review.observation)} ${esc(review.interpretation)}</p>
    <p>${esc(review.limit)} This record supplies no directed step.</p>
    <small>What would settle it? ${esc(review.needed)}</small>
  </div>`;
}

function endpointNote(edge, compact = false) {
  const review = edge.endpoint_review;
  if (!review) return "";
  const local = review.decision === "study_only";
  const heading = local ? "Study only" : "Endpoint held";
  const node = NODES_BY_ID.get(edge[review.role]);
  const scope = node?.species?.map(speciesName).join(", ");
  const boundary = local
    ? "The animal observation applies to this study alone. It supports no human inference."
    : "This observation is excluded from tracing at every tier.";
  return `<div class="connection-limit endpoint-note">
    <strong>${heading} · ${esc(speciesName(review.taxon))}</strong>
    <p>${esc(review.observed)} ${esc(review.limit)}</p>
    ${compact ? "" : `<small>The ${esc(review.role)} record for ${esc(node?.label)} covers ${esc(scope)}. ${boundary}</small>`}
  </div>`;
}

function combinedRegion(row, selection) {
  if (selection.tier >= 2) return "";
  const observations = selection.studies?.length ? selection.studies : [row];
  const labels = observations.map(s => s.anatomical_limit?.observed).filter(Boolean);
  return labels.length ? `Combined region · ${[...new Set(labels)].join(", ")}` : "";
}

function anatomicalNote(edge) {
  const limit = edge?.anatomical_limit;
  if (limit?.basis !== "combined_region") return "";
  const region = NODES_BY_ID.get(edge[limit.role]);
  return `<p class="connection-limit"><strong>Combined region · ${esc(limit.observed)}</strong>
    The study measured these fields together. It cannot establish this connection for
    ${esc(region?.label || cleanLabel(edge[limit.role]))} alone. An exact species match does not resolve that boundary.</p>`;
}

function evidenceRow(e) {
  const edge = EDGES_BY_ID.get(e.edge_id);
  const proof = e.species === "NCBITaxon:9606" && e.relation !== "structurally_connected_to"
    ? humanDirection(edge, e) : undefined;
  const assertions = edge?.assertions || [];
  const refs = proof?.state === "admitted" ? [proof.observations[0].ref]
    : [...new Set(assertions.flatMap(a => (a.citations || []).map(c => c.ref)))];
  const label = [cleanLabel(e.relation), ...refs.slice(0, 2)].join(" · ") + (refs.length > 2 ? " …" : "");
  return `<div class="proof-row">
    <button type="button" class="entity-chip" data-inspect="${esc(e.edge_id)}" title="${esc(e.edge_id)}">${esc(label)}</button>
    ${sourceStatus(e)} ${tierPill(`T${e.tier}`)} ${connectionGrade(e)} <span class="pill pill-neutral">${esc(speciesName(e.species))}</span>
  </div>${anatomicalNote(edge)}${directionNote(e)}${projectionNote(proof)}${passageRow(edge)}`;
}

function partLabel(claim, part) {
  const family = claim.parts.filter(p => p.kind === part.kind);
  const label = part.kind === "observation" ? "Observation" : "Interpretation";
  return family.length === 1 ? label : label + " " + (family.indexOf(part) + 1);
}

function claimText(claim) {
  if (!claim.parts) return esc(claim.text);
  return `<dl class="claim-parts">${claim.parts.map(p => `
    <div class="claim-${esc(p.kind)}"><dt>${partLabel(claim, p)}</dt>
      <dd>${esc(p.text)}</dd></div>`).join("")}</dl>`;
}

function partReview(claim, reader) {
  if (!reader.parts) return "";
  return `<ul class="part-review">${reader.parts.map(d => {
    const part = claim.parts.find(p => p.id === d.id);
    const refs = d.spans.map(index => index + 1).join(", ");
    const label = d.spans.length === 1 ? "Passage" : "Passages";
    return `<li><strong>${partLabel(claim, part)}</strong> · ${esc(cleanLabel(d.verdict))}
      ${refs ? `<span>${label} ${esc(refs)}</span>` : ""}</li>`;
  }).join("")}</ul>`;
}

function passageDetails(reader) {
  const receipt = reader.receipt;
  if (!receipt) return reader.quote_verified
    ? '<div class="card-sub">No source positions were saved for this check. The earlier rules allowed wording differences.</div>'
    : "";
  const count = receipt.spans.length;
  const summary = `Bound to this claim and source · ${count} checked passage${count === 1 ? "" : "s"}`;
  return `<details class="passage-details"><summary>${summary}</summary>
    <p>Character positions in the reviewed text, starting at zero. The end position is excluded. Matching text alone cannot establish the interpretation.</p>
    <ol>${receipt.spans.map(([start, end]) => `<li>${esc(start)} to ${esc(end)} · ${end - start} characters</li>`).join("")}</ol>
    </details>`;
}


// Match the exact claim and publication, even when the inspector was reached
// from another view. The reading requirement gives no credit to a verdict.
function figureRequirement(target, ref) {
  const needed = Object.values(ATLAS.light_comparisons || {}).some(study =>
    study.sources.some(row => row.target === target && row.ref === ref && row.route === "figure"));
  return needed
    ? '<p class="figure-requirement"><strong>Figure required</strong> Read the image alongside the article. A text match alone cannot verify its interpretation.</p>'
    : "";
}

function transmitterLabel(claim) {
  return `${cleanLabel(claim.transmitter)} · ${claim.sign || "effect unresolved"}`;
}

function renderInspector(id) {
  const dialog = document.getElementById("inspector-dialog");
  const titleEl = document.getElementById("inspector-title");
  const kindEl = document.getElementById("inspector-kind");
  const bodyEl = document.getElementById("inspector-body");

  function show() {
    if (!dialog.open) dialog.showModal();
    else document.getElementById("inspector-close").focus();
    // A hidden dialog has no scroll box. Reset after showing the new claim.
    bodyEl.scrollTop = 0;
  }

  const focusAssertion = ALL_ASSERTIONS.find(a => a.id === id);
  const itemId = focusAssertion?._itemId || id;
  const assay = ATLAS.assays.find(a => a.id === itemId);
  const item = assay || NODES_BY_ID.get(itemId) || EDGES_BY_ID.get(itemId) || ATLAS.values.find(v => v.id === itemId);
  let hp = ATLAS.derived_human_pathways.find((p) => p.id === id);
  const hom = ATLAS.homology.find(h => h.id === id);
  const observation = OBSERVATIONS.get(id);
  if (!hp && !item && !hom && !observation) return;
  if (observation) {
    const o = observation;
    kindEl.textContent = "Human postmortem study · " + cleanLabel(o.read_depth);
    titleEl.textContent = studyName(o) + " · " + countLabel(o.stats.mean) + " neurons";
    bodyEl.innerHTML = `${comparisonLink(o)}${relatedResearch(o.id)}
      <p><strong>${esc(sideLabel(o))} · ${esc(cellLabel(o))}</strong> · ${esc(countOrigin(o))}</p>
      <p>${esc(o.method)}</p>
      <p>${esc(spreadLabel(o))} · ${o.stats.n} donors
      ${o.stats.min != null && o.stats.max != null ? ` · Range ${countLabel(o.stats.min)}–${countLabel(o.stats.max)}` : ""}</p>
      ${donorDetails(o.sample)}
      <p><strong>Comparison limit</strong> · ${esc(o.exclude_reason)}</p>
      ${ATLAS.research_questions.flatMap(q => q.review?.readings || []).filter(r => r.target === id).map(discrepancyDetails).join("")}
      <p>${refLink("pmid-" + o.ref.pmid, o)}</p><p>${esc(o.locator)}</p>
      <p class="card-sub">${o.ref.mechanical.ok ? "Reference matched" : "Reference unchecked"} · ${esc(o.ref.mechanical.checked)}. This check identifies the publication. It cannot establish accuracy or comparability.</p>`;
    show();
    return;
  }
  if (hom) {
    kindEl.textContent = "Species mapping";
    titleEl.textContent = `${cleanLabel(hom.object.label)} · ${speciesName(hom.subject_species)} to human`;
    bodyEl.innerHTML = `${relatedResearch(id)}<p class="proof-row">${tierPill(hom.verification.tier)} ${statusPill(hom.status)}</p>
      <p class="card-sub">Mapping source · ${sourceMeaning(hom.verification.tier)} ${esc(reviewSummary(hom.verification))}</p>
      ${mappingSummary(hom)}
      <p>Proposed correspondence <strong>${esc(hom.correspondence)}</strong> · ${esc(hom.basis.map(cleanLabel).join(", "))}</p>
      ${hom.note ? `<p><strong>Original proposal</strong> · ${esc(hom.note)}</p>` : ""}
      ${hom.verification.has_dissent ? '<p class="banner banner-warn">At least one reader recorded a reservation.</p>' : ""}
      ${(hom.citations || []).map(c => `<article class="assertion-card">${refLink(c.ref)}
        <p>${citationStatus(c, "this mapping")} ${citationLabel(c)} · ${esc(c.locator || "")}</p>
        ${citationMethods(c)}
        ${localReview?.recheckNote(c) || ""}
        ${(c.readers || []).map(r => `<div class="reader-box"><strong>${esc(r.model_id)}</strong> · ${esc(cleanLabel(r.verdict))} · ${esc(cleanLabel(r.source_read))} ${excludedVote(r)}
          ${readerMethods(r)}
          ${r.evidence ? `<p>${esc(r.evidence)}</p>` : ""}</div>`).join("")}</article>`).join("")}`;
    bindInspectButtons(bodyEl);
    show();
    return;
  }
  if (hp) {
    kindEl.textContent = "Human pathway evidence";
    titleEl.textContent = `${cleanLabel(hp.source_label)} ${pathSymbol(hp)} ${cleanLabel(hp.target_label)}`;
    const html = [];
    const structure = hp.structural_tier >= 2;
    const selection = humanConnection(hp, EDGES_BY_ID);
    const directed = selection?.kind === "directed";
    const signal = directed ? signalAt(hp, selection, 2, false) : {};
    const method = (hp.direct_human_structural || []).some(s => s.effective_tier >= 2 &&
      EDGES_BY_ID.get(s.edge_id)?.evidence?.includes("diffusion_mri"));
    if (hp.result === "absent") {
      html.push('<p class="connection-limit">Only a negative result is recorded. Check the age and population studied.</p>');
    } else if (structure && !directed) {
      html.push(`<p class="connection-limit"><strong>Human structure supported. Direction unresolved.</strong>
        ${method ? "Diffusion MRI can trace a route between these regions. The choice of seed does not establish the direction of signalling." : "The available structural observations leave the direction of signalling open."}
        ${(hp.animal_directional || []).some(e => e.connection_tier >= 2) ? "The cross-species mapping is insufficient to transfer the animal direction to humans." : ""}</p>`);
    } else if (structure && directed) {
      html.push('<p class="connection-limit">Independent evidence supports structure and direction. The arrow applies only in the direction shown. A structural route can be explored in either order.</p>');
    } else if (selection?.kind === "proposal") {
      html.push('<p class="banner banner-warn">The arrow shows a proposed direction. Human direction remains unverified.</p>');
    }
    const bestGrades = new Set(pathwayStudies(hp).filter(s => s.tier === hp.best_tier)
      .map(s => EDGES_BY_ID.get(s.edge_id)?.verification?.tier));
    const best = bestGrades.size === 1 ? [...bestGrades][0] : null;
    const grade = best && tierNum(best) === hp.best_tier ? best : `T${hp.best_tier}`;
    html.push(`<dl class="proof-grid">
      <div><dt>Source verification</dt><dd>${tierPill(grade)}<small>Highest across studies. ${sourceMeaning(grade)}</small></dd></div>
      <div><dt>Human structure</dt><dd>${structure ? routePill("Structure", hp.structural_tier) : "No eligible observation"}
        <small>${structure ? "Undirected" : "No conclusion about absence"}</small></dd></div>
      <div><dt>Human direction</dt><dd>${directed ? routePill("Direction", selection.tier) : "Unresolved"}
        <small>${directed ? esc(directionLabel(selection.human_direction) || "Inferred from equivalent mappings") : "No eligible arrow"}</small></dd></div>
      <div><dt>Human applicability by pair</dt><dd>${applicationPill(hp)}</dd></div>
      <div><dt>Predicted effect</dt><dd>${signal.sign ? signPill(signal.sign) : "No definite sign"}
        ${signal.species ? `<small>Sign from ${esc(signal.species)}</small>` : ""}</dd></div>
      <div><dt>Transmitter</dt><dd>${signal.transmitters?.length ? esc(signal.transmitters.map(cleanLabel).join(", ")) : "Unresolved"}</dd></div>
    </dl>${relatedResearch(id)}`);

    if ((hp.direct_human_structural || []).length) {
      html.push(`<h3>Human structural evidence (undirected)</h3>`);
      html.push(...hp.direct_human_structural.map(evidenceRow));
    }
    if ((hp.direct_human_directional || []).length) {
      html.push(`<h3>Directional claims about humans</h3>`);
      html.push(...hp.direct_human_directional.map(evidenceRow));
    }
    if ((hp.animal_directional || []).length) {
      html.push(`<h3>Animal direction and cross-species mappings</h3>`);
      for (const e of hp.animal_directional) {
        html.push(`<div class="assertion-card">
          ${evidenceRow(e)}
          ${e.endpoint_review ? endpointNote(e, true) : `<p class="mapping-label">${esc(cleanLabel(e.homology_status))}</p>`}
          ${["source","target"].map(end => `<div class="proof-row">
              <strong>${esc(cleanLabel(hp[end + "_label"]))}</strong>
              ${(e[end + "_homology"] || []).map(h => `<button type="button" class="entity-chip" data-inspect="${esc(h.id)}">${esc(h.id)} · Status · ${esc(h.status)} · Proposed match · ${esc(cleanLabel(h.correspondence))} · Mapping source T${h.tier}${h.tier === 1 ? " · Reference check only" : ""}</button>`).join("") || "No mapping on file"}
            </div>`).join("")}
        </div>`);
      }
    }
    bodyEl.innerHTML = html.join("");
    bindInspectButtons(bodyEl);
    show();
    return;
  }

  if (!item) return;

  const isEdge = Boolean(item.source && item.target);
  const projection = isEdge && humanDirection(item);
  const v = item.verification || {};
  kindEl.textContent = isEdge ? `${relationScopeText(item) ? "RELATION HELD" : "EDGE"} · ${item.relation.toUpperCase()}` : `${(item.kind || (assay ? "ASSAY" : "VALUE")).toUpperCase()}`;
  titleEl.textContent = isEdge
    ? `${cleanLabel(NODES_BY_ID.get(item.source)?.label || item.source)} ${edgeGlyph(item)} ${cleanLabel(NODES_BY_ID.get(item.target)?.label || item.target)}`
    : cleanLabel(item.label || item.id);

  const parts = [relatedResearch(id), experimentLinks(item.id)];
  // A copied link can open here without ever showing the ledger or tracer.
  const claims = focusAssertion ? [focusAssertion] : item.assertions || [];
  const notices = new Set(claims.flatMap(a => (a.citations || []).flatMap(c =>
    citationCautions(c).map(note => `${c.ref} · ${note}`))));
  if (notices.size) {
    parts.unshift(`<div class="proof-row inspector-review">${[...notices].map(note =>
      `<span class="pill pill-warn">${esc(note)}</span>`).join("")}</div>`);
  }
  if (assay) {
    parts.push(`<p><strong>${esc(assayScope(assay))}</strong> · ${esc(cleanLabel(assay.intervention))}</p>
      ${assayContext(assay)}
      <p>${esc(assay.preparation)}</p><p><strong>Limit</strong> · ${esc(assay.limit)}</p>
      <div class="proof-row">${[assay.system, assay.site, assay.cell_type, assay.recording_site].filter(Boolean).map(nodeChip).join("")}</div>`);
  }
  if (isEdge) {
    if (projection?.state === "admitted") parts.push(projectionNote(projection));
    if (projection === null && !item.direction_review) {
      parts.push(item.id === RIBBON
        ? '<p class="connection-limit"><strong>Direction held.</strong> The published matrix reports connections between cell classes. No individual release zone and receiving membrane have passed review together. This step is excluded from tracing.</p>'
        : '<p class="connection-limit">Direction held. This record supplies no directed step.</p>');
    }
    if (item.connection_tier != null) {
      if (item.connection_tier < 2 && tierNum(v.tier) >= 2) {
        parts.push(`<p class="connection-limit"><strong>Connection limited to T${item.connection_tier}.</strong>
          This source tier covers individual claims. The full link falls short of the support required for a T2 route.</p>`);
      }
      if (item.relation === "structurally_connected_to") {
        parts.push('<p class="connection-limit">A structural link leaves direction, signal effect and transmitter unresolved.</p>');
      }
    }
    if (item.association_tier != null) {
      const limit = relationScopeText(item, true);
      parts.push(`<p class="connection-limit"><strong>Association T${item.association_tier}${limit ? " · Relation held" : ""}</strong>
        ${limit ? esc(limit) : item.association_tier < 2 ? "Insufficient evidence for a T2 route." : ""}
        An association alone cannot establish the direction or net effect of a neural signal.</p>`);
    }
    if (item.anatomical_limit) parts.push(anatomicalNote(item));
    if (item.direction_review) parts.push(directionNote(item));
    if (item.endpoint_review) {
      parts.push(endpointNote(item));
    }
    for (const [role, scope] of Object.entries(item.endpoint_scope || {})) {
      if (role !== item.endpoint_review?.role && ["outside", "broader"].includes(scope)) {
        parts.push(`<p class="banner banner-warn">The recorded ${esc(role)} does not cover ${esc(speciesName(item.species))} at this scope. This edge remains a proposal.</p>`);
      }
    }
    parts.push(passageRow(item));
  } else {
    const traversals = ATLAS.edges.filter(e => e.waypoints?.includes(item.id) && e.human_direction?.state !== "admitted");
    if (traversals.length) {
      parts.push(`<h3>Passage along a connection</h3><p>This site adds no relay to these routes.</p>`);
      for (const edge of traversals) {
        const label = n => cleanLabel(NODES_BY_ID.get(n)?.label || n);
        parts.push(`<div class="proof-row"><button type="button" class="entity-chip" data-inspect="${esc(edge.id)}">
          ${esc(label(edge.source))} ${edgeGlyph(edge)} ${esc(label(edge.target))}
          · ${esc(speciesName(edge.species))}</button> ${sourceStatus(edge)} ${tierPill(edge.verification.tier)} ${connectionGrade(edge)}</div>`);
      }
    }
    const children = ATLAS.nodes.filter(n => n.parent === item.id);
    if (children.length) parts.push(`<div class="proof-row"><strong>Explore within</strong> ${children.map(n => nodeChip(n.id)).join(" ")}</div>`);
  }
  const subject = focusAssertion || item;
  const limited = claims.filter(a => a.access_limited).length;
  if (subject.status === "contested") {
    parts.push(`<div class="banner banner-danger"><strong>Contested ${focusAssertion ? "claim" : "record"}</strong> · Two blind readers returned negative votes on the same citation. The source tier is capped at T1 pending review.</div>`);
  } else if (subject.status === "provisional") {
    parts.push(`<div class="banner banner-warn"><strong>Provisional report</strong> · At least one required reading relies on an abstract and lacks independent blind agreement.</div>`);
  }
  if (limited) {
    parts.push(`<div class="banner banner-warn"><strong>Access-limited${focusAssertion ? "" : ` · ${limited} of ${claims.length} claims`}</strong> · An earlier reading found full-text support. The later review lacked the full text of at least one source. Missing access leaves that material unassessed.</div>`);
  }
  const focusTier = focusAssertion?.tier || v.tier;
  if (focusTier === "T1") {
    parts.push(`<p class="study-verification"><strong>Source T1</strong> Reference identity only. This tier establishes neither support for the claim nor human applicability.</p>`);
  }
  if (v.evidence_level === "review") {
    parts.push(`<div class="banner banner-info"><strong>Evidence role for the record</strong> · Supporting citations are used for background or review. The same paper may report experiments for a different claim.</div>`);
  }

  const linkedCloud = !isEdge ? (ATLAS.node_value_clouds || {})[item.id] : null;
  if (linkedCloud) {
    const comparing = ATLAS.value_clouds.some(m => m.measures === linkedCloud && m.comparison_only);
    parts.push(`<div class="banner banner-info" style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">
      <span><strong>${comparing ? "Compare study counts" : "Quantitative Value Cloud available"} ·</strong> <code>${esc(linkedCloud)}</code></span>
      <button type="button" class="btn btn-primary" data-open-cloud="${esc(linkedCloud)}">Open in Value Clouds Lab &rarr;</button>
    </div>`);
  }

  const signal = isEdge ? signalAt(item, { kind: item.connection_tier == null ? "association" :
    item.relation === "structurally_connected_to" ? "structural" : "directed" }, 2, false) : {};
  const tag = item.attribute_support?.find(a => a.id === id && a.transmitter);
  if (tag) parts.push(`<p><strong>Selected claim ${esc(focusTier)} · ${esc(transmitterLabel(tag))}</strong>
    · ${sourceMeaning(focusTier)}</p>`);
  parts.push(`<div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.85rem;">
    ${tag ? "<strong>Whole pair</strong>" : focusAssertion ? "<strong>Whole record</strong>" : ""}
    ${sourceStatus(item)} ${tierPill(v.tier)} ${connectionGrade(item)} ${evLevelPill(v.evidence_level)}
    ${item.species ? `<span class="pill pill-neutral">${esc(Array.isArray(item.species) ? item.species.map((s) => SPECIES_LABEL[s] || s).join(", ") : (SPECIES_LABEL[item.species] || item.species))}</span>` : ""}
    ${isEdge ? signPill(signal.sign, item.relation === "structurally_connected_to") : ""}
    ${signal.transmitters?.length ? `<span class="pill pill-purple">${esc(signal.transmitters.map(cleanLabel).join(" + "))}</span>` : ""}
    <span class="pill pill-neutral mono">${esc(item.id)}</span>
  </div>`);

  if (!tag && focusTier && focusTier !== "T1") {
    parts.push(`<p class="card-sub">${focusAssertion ? "Selected claim" : "Source"} ${esc(focusTier)} · ${sourceMeaning(focusTier)}${focusAssertion ? `<br>${esc(reviewSummary(focusAssertion))}` : ""}</p>`);
  }
  if (focusAssertion) parts.push(ledgerCitations(focusAssertion, ledgerQuery(STATE), true));
  if (item.xrefs && Object.keys(item.xrefs).length) {
    parts.push(`<p style="font-size:0.82rem;color:var(--ink-muted);">Cross-references: ${Object.entries(item.xrefs).map(([k, val]) => `<code>${esc(val.includes(":") ? val : k + ":" + val)}</code>`).join(" · ")}</p>`);
  }

  const assertions = item.assertions || [];
  if (assertions.length) {
    const ordered = focusAssertion
      ? [focusAssertion, ...assertions.filter((a) => a.id !== focusAssertion.id)]
      : assertions;
    parts.push(`<h3>Assertions (${assertions.length})</h3>`);
    for (const a of ordered) {
      parts.push(`<article class="assertion-card ${a.status === "contested" ? "is-contested" : ""}">
        <div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-bottom:0.4rem;">
          <code style="font-weight:700;">${esc(a.id)}</code>
          ${statusPill(a.status)} ${tierPill(a.tier)} ${evLevelPill(a.evidence_level)}
          ${a.has_dissent ? '<span class="pill pill-warn">Reader disagreement or caveat</span>' : ""}
          <span class="pill pill-neutral">${esc(speciesName(a.species))} · ${esc(speciesBasis(a))}</span>
          ${scopePill(a)}
          ${a.reflex_step ? '<span class="pill pill-neutral">Reflex model · review</span>' : ""}
          ${a.laterality ? `<span class="pill pill-neutral">${esc(a.laterality)} to source</span>` : ""}
          ${a.access_limited ? `<span class="pill pill-warn">access-limited</span>` : ""}
        </div>
        <div style="margin:0.25rem 0 0.5rem;">${claimText(a)}</div>
        <div class="review-summary">${a.read_depth ? "Credited support · " : ""}${esc(reviewSummary(a))}</div>
        ${a.measurement ? measurementDetails(a.measurement, assay) : ""}
        ${(a.citations || []).map((c) => `
          <div style="margin-top:0.5rem;padding-top:0.45rem;border-top:1px dashed var(--border);">
            <div style="font-size:0.82rem;">${refLink(c.ref)} ${citationStatus(c, isEdge && item.relation === "structurally_connected_to" ? "the structural link" : "this claim")} ${citationLabel(c)}</div>
            ${projection?.state === "admitted" ? `<small>${projection.observations[0].claim === a.id && projection.observations[0].ref === c.ref
              ? "Supports this projection" : "Separate evidence · no projection credit"}</small>` : ""}
            ${figureRequirement(a.id, c.ref)}
            ${c.locator ? `<div style="font-size:0.78rem;color:var(--ink-muted);margin-top:0.2rem;">Locator: ${esc(c.locator)}</div>` : ""}
            ${ATLAS.research_questions.flatMap(q => q.review?.readings || [])
              .filter(r => r.target === a.id && r.ref === c.ref)
              .map(r => `${isEdge ? `<p class="card-sub"><strong>Study limit</strong> · ${esc(r.limit)}</p>` : ""}${discrepancyDetails(r)}`).join("")}
            ${citationMethods(c)}
            ${sampleDetails(c)}
            ${localReview?.recheckNote(c) || ""}
            ${(c.readers || []).map((r) => `
              <div class="reader-box verdict-${c.assessment === "cited_figure_unread" ? "unassessed" : r.support_withheld ? "partial" : esc(r.verdict)}">
                <strong>${esc(r.model_id || r.model)}</strong> &middot; Recorded vote <code>${esc(r.verdict)}</code> &middot; <span>${esc((r.source_read || "").replace("_", " "))}</span>${r.quote_verified ? ` &middot; <span class="pill pill-neutral">${r.receipt ? "Wording matched" : "Earlier quote check passed"}</span>` : r.quote_verified === false ? '<span class="pill pill-warn">No verified quotation · excluded</span>' : ""}
                ${readerMethods(r)}${excludedVote(r)}${partReview(a, r)}${passageDetails(r)}
                ${r.evidence ? `<div style="margin-top:0.25rem;">${esc(r.evidence)}</div>` : ""}
                ${(r.failed_parts || []).length ? `<ul style="margin:0.3rem 0 0 1.1rem;color:var(--ink-muted);">${r.failed_parts.map((fp) => `<li>${esc(fp)}</li>`).join("")}</ul>` : ""}
              </div>`).join("")}
          </div>`).join("")}
      </article>`);
    }
  } else {
    if (item.summary) parts.push(`<p>${esc(item.summary)}</p>`);
    if (item.note) parts.push(`<p style="color:var(--ink-muted);">${esc(item.note)}</p>`);
    if ((v.citations || []).length) {
      parts.push(`<h3>Legacy Citations</h3><ul>${v.citations.map((c, i) => {
        const source = item.citations?.[i];
        return `<li>${refLink(c.ref)} (${esc(c.tier)}, ${esc(assessmentLabel(c) || cleanLabel(c.support))}, ${esc(cleanLabel(c.read_depth || "unknown"))})
          ${source?.ref === c.ref ? citationLabel(source) + citationMethods(source) : ""}</li>`;
      }).join("")}</ul>`);
    }
  }

  // Also show any homology records attached to a node's UBERON
  const ub = item.xrefs?.uberon || item.xrefs?.UBERON;
  if (!isEdge && ub) {
    const homs = (ATLAS.homology || []).filter((h) => h.subject?.id === ub || h.object?.id === ub);
    if (homs.length) {
      parts.push(`<h3>Cross-Species Homology Records (${homs.length})</h3>`);
      for (const h of homs) {
        parts.push(`<article class="assertion-card">
          <div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-bottom:0.35rem;">
            <button type="button" class="entity-chip" data-inspect="${esc(h.id)}">${esc(h.id)}</button> ${statusPill(h.status)} ${tierPill(h.verification.tier)}
            <span class="pill pill-neutral">${esc(SPECIES_LABEL[h.subject_species] || h.subject_species)} &rarr; ${esc(SPECIES_LABEL[h.object_species] || h.object_species)}</span>
            <span class="pill pill-purple">${esc(h.correspondence)}</span>
          </div>
          ${h.note ? `<p style="margin:0.2rem 0 0.35rem;font-size:0.84rem;">${esc(h.note)}</p>` : ""}
          <div style="font-size:0.8rem;color:var(--ink-muted);">Basis: ${esc((h.basis || []).join(", "))} · Citations: ${(h.citations || []).map((c) => refLink(c.ref)).join("; ")}</div>
        </article>`);
      }
    }
  }

  bodyEl.innerHTML = parts.join("");
  bindInspectButtons(bodyEl);
  bodyEl.querySelectorAll("[data-open-cloud]").forEach((btn) => {
    btn.addEventListener("click", () => dispatch({ type: "cloud", measure: btn.dataset.openCloud }));
  });
  show();
}

function bindInspectButtons(root) {
  root.querySelectorAll("[data-inspect]").forEach((el) => {
    el.addEventListener("click", (ev) => {
      if (el.tagName === "TR" && ev.target.closest("button, a")) return;
      openInspector(el.dataset.inspect);
    });
  });
}

/* ---------- VIEW 1: CIRCUIT PLATES & ADJACENCY MATRIX ---------- */
function edgeDashArray(group, status) {
  if (group) {
    if (group === "unbridged" || group === "candidate") return "2.5 4.5";
    return group === "limited" ? "9 4.5" : "";
  }
  if (status === "contested" || status === "unverified") return "2.5 3.5";
  if (status && status !== "supported") return "8 4.5";
  return "";
}

function edgeWeightOpacity(tierStr) {
  const n = tierNum(tierStr);
  if (n >= 4) return { w: 2.65, op: 0.94 };
  if (n >= 3) return { w: 2.05, op: 0.84 };
  if (n >= 2) return { w: 1.65, op: 0.76 };
  return { w: 1.2, op: 0.5 };
}

function markerForLink(l) {
  if (l.undirected) return { start: "url(#marker-dot)", end: "url(#marker-dot)" };
  if (l.sign === "excitatory") return { start: "", end: "url(#marker-exc)" };
  if (l.sign === "inhibitory") return { start: "", end: "url(#marker-inh)" };
  if (l.sign === "modulatory") return { start: "", end: "url(#marker-mod)" };
  return { start: "", end: "url(#marker-mix)" };
}

const STRUCTURE_FILTER = "“Direct or equivalent” includes human structural links even when animal evidence for direction has incomplete mappings.";

function renderWiring() {
  const { circuit, species, color: colorBy, primary: primaryOnly, hide: supportedOnly, tier } = STATE.views.wiring;
  const colorBySel = document.getElementById("wiring-color-by");
  colorBySel.disabled = species !== "human-derived";
  colorBySel.parentElement.hidden = colorBySel.disabled;
  const minTier = Number(tier);
  document.getElementById("wiring-hide-label").textContent = species === "human-derived" ? "Hide candidates" : "Supported only";
  const scope = document.getElementById("wiring-scope");
  scope.disabled = species !== "human-derived";
  scope.parentElement.hidden = scope.disabled;

  document.getElementById("wiring-scope-hint").textContent = STRUCTURE_FILTER;

  const activeLayout = (ATLAS.layouts && ATLAS.layouts[circuit]) || ATLAS.layouts.all;
  const plate = activeLayout.plate || { index: "PLATE", title: "Connectivity Schematic", subtitle: "" };
  document.getElementById("plate-index").textContent = plate.index;
  document.getElementById("plate-title").textContent = plate.title;
  document.getElementById("plate-subtitle").textContent = plate.subtitle;

  const { nodes } = activeLayout;
  const matches = plateConnections(ATLAS, STATE.views.wiring);
  function displayLink(row, selected) {
    const { kind, tier } = selected;
    const undirected = kind === "structural";
    const derived = species === "human-derived";
    const category = derived ? application(row, selected) : null;
    const source = selectedSourceTier(row, selected);
    const labels = derived ? scopeLabels(row, selected) : [directionLabel(selected.human_direction) || speciesName(row.species)];
    const anatomy = combinedRegion(row, selected);
    if (anatomy) labels.push(anatomy);
    const label = labels.join(" · ");
    const sign = signalAt(row, selected, minTier, primaryOnly).sign || "unknown";
    const color = colorBy === "derivation" && category ? category.color
      : undirected ? "var(--dmri)" : (SIGN_COLOR[sign] || "var(--ink-muted)");
    const status = derived ? selectedStatus(row, selected) : row.projection_status;
    const shortLabel = routeLabel(selected);
    const observation = selected.human_direction?.observations[0];
    const detail = observation ? `One preparation · ${observation.claim} · ${observation.ref} · no relay established`
      : derived ? selectedEvidence(row, kind) : cleanLabel(row.relation);
    const { w, op } = edgeWeightOpacity(`T${tier}`);
    const ends = [row.source, row.target].map(id => cleanLabel(nodes[id]?.label || id));
    return {
      id: row.id, path: derived ? row : null, source: row.source, target: row.target,
      kind, sign, color, status, shortLabel, detail, strokeWidth: w, opacity: op, undirected,
      application: label, labels, group: category?.group, tier: `T${tier}`, sourceTier: source,
      dash: edgeDashArray(category?.group, status),
      title: `${ends.join(` ${glyph(kind)} `)} · ${shortLabel} T${tier} · ${label} · Best source ${source} · ${status} · ${undirected ? "no direction or sign implied" : sign} · ${detail}`,
    };
  }
  const links = matches.map(row => {
    const link = displayLink(row, row.match);
    if (row.reverse) link.reverse = displayLink(row, row.reverse);
    return link;
  });

  const isMatrix = STATE.views.wiring.mode === "matrix";
  document.getElementById("wiring-tier-hint").textContent = isMatrix
    ? "Cell tiers grade connections. T4 can reflect AI agreement alone."
    : "Line width grades connections. Cards show region source tiers. T4 can reflect AI agreement alone.";
  const caveat = document.getElementById("wiring-caveat");
  const lens = document.getElementById("wiring-species").selectedOptions[0].textContent;
  const suggestion = STATE.views.wiring.scope !== "all" ? "Try All levels under Human applicability by step."
    : primaryOnly ? "Try including non-primary sources."
    : minTier > 0 ? "Try a lower minimum connection tier."
    : supportedOnly ? "Try including candidates."
    : species !== "all" ? "Try All Recorded Species." : "Try another circuit plate.";
  caveat.innerHTML = !links.length
    ? (circuit === "vision" ? "No connections match these filters. This first pass has T1 reference checks only." : `No connections match. ${suggestion}`)
    : species === "human-derived"
      ? `<span><strong>Human evidence</strong> ${esc(humanPlateSummary(matches))}</span>`
      : `<span><strong>${esc(lens)}</strong> Structural links (${STRUCTURE}) are unsigned and undirected.</span>`;

  const passage = document.getElementById("wiring-passage");
  passage.hidden = circuit !== "vision";
  if (circuit === "vision") {
    const hint = !links.length
      ? '<a href="#tab=wiring&amp;circuit=vision&amp;species=NCBITaxon%3A9606&amp;tier=1&amp;hide=0">Show human candidates at T1</a>'
      : '<span>Arrows show proposed directions. Dots show structure only.</span>';
    passage.innerHTML = `<strong>Candidate routes</strong> ${hint}
      <a href="#tab=systems&amp;system=light">Follow the light · Compare vision, pupils and the body clock</a>
      <a href="#tab=research&amp;question=rq-vision-retina">Check rod pathway continuity</a>
      <a href="#tab=research&amp;question=rq-retina-cell-ids">Review retinal contact evidence</a>
      <a href="#tab=research&amp;question=rq-vision">Compare LGN–V1 studies</a>
      <a href="#tab=tracer&amp;src=retinal_rod_cell&amp;tgt=primary_visual_cortex&amp;species=NCBITaxon%3A9606&amp;hops=6&amp;tier=1">See where the human rod route stops</a>`;
    const visibleEdges = matches.flatMap(row => row.match.studies || [row]);
    const sites = [...new Set(visibleEdges.flatMap(e => e.waypoints || []))];
    if (sites.length) {
      passage.insertAdjacentHTML("beforeend", `<div class="proof-row"><strong>Passage sites</strong> ${sites.map(nodeChip).join(" ")} <small>These add no relays.</small></div>`);
      bindInspectButtons(passage);
    }
  }

  const related = document.getElementById("connected-plates");
  related.hidden = !STATE.views.wiring.node;
  if (STATE.views.wiring.node) {
    const others = Object.entries(ATLAS.layouts).filter(([id, l]) =>
      id !== circuit && Object.hasOwn(l.nodes, STATE.views.wiring.node));
    related.innerHTML = `<button class="entity-chip" type="button" data-inspect="${esc(STATE.views.wiring.node)}">Inspect ${esc(cleanLabel(nodes[STATE.views.wiring.node].label))}</button>` +
      (others.length ? "<strong>Also on</strong>" : "") +
      others.map(([id, l]) => `<button class="row-inspect-btn" type="button" data-plate="${esc(id)}">${esc(id === "all" ? "All circuits" : l.plate.title)}</button>`).join("");
    bindInspectButtons(related);
    related.querySelectorAll("[data-plate]").forEach(btn => btn.addEventListener("click", () => {
      const select = document.getElementById("wiring-circuit");
      dispatch({ type: "followPlate", circuit: btn.dataset.plate });
      select.focus({ preventScroll: true });
    }));
  }

  const activeNodeSet = new Set();
  links.forEach((l) => { activeNodeSet.add(l.source); activeNodeSet.add(l.target); });

  document.getElementById("wiring-kpis").innerHTML = links.length
    ? `<b>${activeNodeSet.size}</b> connected regions · <b>${links.length}</b> ${links.length === 1 ? "pathway" : "pathways"}`
    : "No pathways match these filters";

  // Toggle schematic vs matrix display
  const svgWrap = document.getElementById("wiring-svg-wrap");
  const matrixWrap = document.getElementById("wiring-matrix-wrap");
  svgWrap.hidden = isMatrix;
  matrixWrap.hidden = !isMatrix;
  document.getElementById("wiring-mode-schematic").setAttribute("aria-pressed", String(!isMatrix));
  document.getElementById("wiring-mode-matrix").setAttribute("aria-pressed", String(isMatrix));
  document.getElementById("wiring-export-svg").disabled = isMatrix;
  document.getElementById("wiring-zoom-in").disabled = isMatrix || STATE.views.wiring.zoom === 200;
  document.getElementById("wiring-zoom-out").disabled = isMatrix || STATE.views.wiring.zoom === 75;
  document.getElementById("wiring-zoom-reset").disabled = isMatrix;
  const zReset = document.getElementById("wiring-zoom-reset");
  if (zReset) zReset.textContent = `${STATE.views.wiring.zoom}%`;

  zReset.closest(".zoom-controls").hidden = isMatrix;
  if (isMatrix) {
    renderMatrix(matrixWrap, ATLAS, STATE.views.wiring, matches, links, change, SIGN_GLYPH);
    bindInspectButtons(matrixWrap);
  } else {
    matrixWrap.replaceChildren();
    renderWiringSvg(activeLayout, links, activeNodeSet, svgWrap);
  }

  const lensDerived = species === "human-derived";
  const displayed = links.flatMap(l => l.reverse ? [l, l.reverse] : [l]);
  // Partial candidates can also be purple with two dots.
  document.getElementById("wiring-structure-key").hidden = isMatrix || colorBy !== "sign" || !displayed.length ||
    !displayed.every(l => l.undirected && l.status === "supported" && tierNum(l.tier) >= 2);
  const signs = new Set(displayed.filter(l => !l.undirected).map(l => l.sign));
  const byEvidence = lensDerived && colorBy === "derivation";
  const palette = byEvidence
    ? [...new Map(displayed.map(l => [l.application, l.color]))]
    : Object.entries(SIGN_COLOR).filter(([sign]) => signs.has(sign)).map(([sign, color]) =>
      [({ excitatory: "Excitatory (▸ +)", inhibitory: "Inhibitory (⊣ −)", modulatory: "Modulatory (◇ ~)",
        mixed: "Mixed (±)", unknown: "Unknown effect (?)" })[sign], color]);
  if (!byEvidence && displayed.some(l => l.undirected)) {
    palette.unshift(["Structure only · direction and effect unresolved", "var(--dmri)"]);
  }
  document.getElementById("wiring-legend").innerHTML = palette
    .map(([label, color]) => `<span class="legend-item"><span class="legend-swatch${color === "var(--dmri)" ? " dot-ends" : ""}" aria-hidden="true" style="background:${color}"></span>${esc(label)}</span>`).join("") +
    (isMatrix ? `<span class="legend-item">●—● Structure only · ${STATE.views.wiring.axis === "to" ? "⇠" : "⇢"} Proposed · ? Unknown signal · — No match in this view</span>` :
    `<span class="legend-item">${lensDerived ? "Solid · direct or equivalent / Dashed · limited / Dotted · missing or candidate" : "Broken lines · limited support"}</span>
    <span class="legend-item">Weight · connection tier</span>`);
  document.getElementById("wiring-marginalia").hidden = isMatrix;
  updatePlate(STATE.views.wiring, MODEL.defaults.wiring, activeLayout);
  if (isMatrix) document.getElementById("wiring-reset-selection").hidden = true;
  else document.getElementById("matrix-status").textContent = "";
}

function renderWiringSvg(activeLayout, links, activeNodeSet, wrap) {
  const { width, height, groups, nodes, mode, backdrop, tracts } = activeLayout;
  const isLoop = Boolean(mode && mode.endsWith("_loop"));
  const pairCount = new Map();
  const seenLabels = new Set();

  const zoomStyle = ` style="--zoom:${STATE.views.wiring.zoom / 100}"`;
  const svgParts = [
    `<svg class="wiring-svg"${!isLoop && groups.length > 4 ? ' data-wide="true"' : ""}${zoomStyle} viewBox="0 0 ${width} ${height}" role="graphics-document" aria-label="${esc(activeLayout.plate?.title || "Neuroanatomy connectivity plate")}">`,
    `<defs>
      <marker id="marker-exc" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="6.8" markerHeight="6.8" orient="auto-start-reverse">
        <path d="M 0.5 1.4 L 9.2 5 L 0.5 8.6 z" fill="context-stroke"/>
      </marker>
      <marker id="marker-inh" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
        <line x1="7.5" y1="1.2" x2="7.5" y2="8.8" stroke="context-stroke" stroke-width="2.2" stroke-linecap="round"/>
      </marker>
      <marker id="marker-mod" viewBox="0 0 12 12" refX="9.5" refY="6" markerWidth="7.5" markerHeight="7.5" orient="auto">
        <path d="M 1.5 6 L 6 1.8 L 10.5 6 L 6 10.2 Z" fill="var(--surface)" stroke="context-stroke" stroke-width="1.8"/>
      </marker>
      <marker id="marker-mix" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.8" markerHeight="6.8" orient="auto">
        <path d="M 1.5 1.6 L 8.2 5 L 1.5 8.4" fill="none" stroke="context-stroke" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      </marker>
      <marker id="marker-dot" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="5" markerHeight="5" orient="auto">
        <circle cx="4" cy="4" r="2.7" fill="context-stroke"/>
      </marker>
    </defs>`,
  ];

  // Backdrop layer (supports Plate I Hippocampus, Plate II Basal Ganglia, Plate III Cerebellum)
  if (isLoop && backdrop) {
    const p1 = backdrop.primary_contour || backdrop.ca_arch;
    const p2 = backdrop.secondary_contour || backdrop.dg_crescent;
    svgParts.push(`<g class="svg-backdrop" aria-hidden="true">`);
    if (p1) svgParts.push(`<path class="svg-anatomy-arch" d="${p1}"/>`);
    if (p2) svgParts.push(`<path class="svg-anatomy-dg" d="${p2}"/>`);
    for (const arc of backdrop.laminar_arcs || []) {
      svgParts.push(`<path class="svg-laminar-arc" d="${arc.d}"/>`);
      svgParts.push(`<text class="svg-laminar-lbl" x="${arc.lx}" y="${arc.ly}" text-anchor="middle">${esc(arc.label)}</text>`);
    }
    for (const z of backdrop.zones || []) {
      svgParts.push(`<text class="svg-zone-lbl" x="${z.x}" y="${z.y}">${esc(z.label)}</text>`);
    }
    svgParts.push(`</g>`);
  } else {
    for (const g of groups) {
      svgParts.push(`<g>
        <rect class="svg-group-box" x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="9"/>
        <text class="svg-group-title" x="${g.x + 12}" y="${g.y + 18}">${esc(g.title)} (${g.count})</text>
      </g>`);
    }
  }

  const connectedToSel = new Set();
  if (STATE.views.wiring.node) {
    connectedToSel.add(STATE.views.wiring.node);
    links.forEach((l) => {
      if (l.source === STATE.views.wiring.node) connectedToSel.add(l.target);
      if (l.target === STATE.views.wiring.node) connectedToSel.add(l.source);
    });
  }

  // Edges layer (rendered with Beck/Vignelli surface-colored under-stroke halo)
  const linkMetaById = new Map();
  for (const l of links) {
    linkMetaById.set(l.id, l);
    const s = nodes[l.source];
    const t = nodes[l.target];
    const pk = `${l.source}::${l.target}`;
    // Separate reciprocal projections and multiple studies on the same column arc.
    const pair = isLoop ? pk : [l.source, l.target].sort().join("::");
    const idx = pairCount.get(pair) || 0;
    pairCount.set(pair, idx + 1);
    const offset = (idx % 2 === 0 ? 1 : -1) * Math.ceil(idx / 2) * 9;

    let d;
    let tractLbl = null;
    const spec = isLoop && tracts ? (tracts[pk] || tracts[`${l.target}::${l.source}`]) : null;
    if (spec) {
      const reversed = !tracts[pk];
      const sx = reversed ? spec.tx : spec.sx;
      const sy = (reversed ? spec.ty : spec.sy) + offset * 0.45;
      const tx = reversed ? spec.sx : spec.tx;
      const ty = (reversed ? spec.sy : spec.ty) + offset * 0.45;
      const c1x = (reversed ? spec.c2x : spec.c1x) + offset * 0.8;
      const c1y = (reversed ? spec.c2y : spec.c1y) + offset * 0.8;
      const c2x = (reversed ? spec.c1x : spec.c2x) + offset * 0.8;
      const c2y = (reversed ? spec.c1y : spec.c2y) + offset * 0.8;
      d = `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tx} ${ty}`;
      // A schematic tract name can imply a cell of origin that a structural
      // study did not establish. Keep it off unsigned links and the saved SVG.
      if (spec.label && !l.undirected && !seenLabels.has(pk)) {
        seenLabels.add(pk);
        const suffix = SIGN_GLYPH[l.sign] && l.sign !== "unknown" ? ` (${SIGN_GLYPH[l.sign]})` : "";
        tractLbl = { text: `${spec.label}${suffix}`, x: spec.lx, y: spec.ly, anchor: spec.anchor || "middle" };
      }
    } else if (s.col === t.col) {
      const x = s.x + s.w;
      const sy = s.y + s.h / 2 + offset * 0.4;
      const ty = t.y + t.h / 2 + offset * 0.4;
      const bow = 42 + Math.abs(ty - sy) * 0.14 + 14 * idx;
      d = `M ${x} ${sy} C ${x + bow} ${sy}, ${x + bow} ${ty}, ${x} ${ty}`;
    } else {
      const forward = s.col < t.col;
      const sx = forward ? s.x + s.w : s.x;
      const tx = forward ? t.x : t.x + t.w;
      const sy = s.y + s.h / 2 + offset * 0.4;
      const ty = t.y + t.h / 2 + offset * 0.4;
      const dx = Math.abs(tx - sx) * 0.45;
      const c1x = forward ? sx + dx : sx - dx;
      const c2x = forward ? tx - dx : tx + dx;
      d = `M ${sx} ${sy} C ${c1x} ${sy + offset}, ${c2x} ${ty + offset}, ${tx} ${ty}`;
    }

    const isHit = STATE.views.wiring.node && (l.source === STATE.views.wiring.node || l.target === STATE.views.wiring.node);
    const isDim = STATE.views.wiring.node && !isHit;
    const mk = markerForLink(l);
    const w = isHit ? Math.max(2.6, l.strokeWidth + 0.6) : l.strokeWidth;
    const op = isHit ? 0.98 : l.opacity;

    svgParts.push(`<g class="svg-edge-group ${isHit ? "is-highlight" : ""} ${isDim ? "is-dim" : ""}"
      tabindex="0" role="button" aria-label="${esc(l.title)}"
      data-link-kind="${l.kind}" data-application="${esc(l.application)}" data-edge-id="${esc(l.id)}" data-src="${esc(l.source)}" data-tgt="${esc(l.target)}" data-tract="${esc(tractLbl?.text || "")}">
      <title>${esc(l.title)}</title>
      <path class="svg-edge-halo" d="${d}" stroke-width="${(w + 3.8).toFixed(1)}"/>
      <path class="svg-edge" d="${d}" stroke="${l.color}" stroke-width="${w.toFixed(2)}" stroke-opacity="${op}"
        ${l.dash ? `stroke-dasharray="${l.dash}"` : ""}
        ${mk.start ? `marker-start="${mk.start}"` : ""}
        ${mk.end ? `marker-end="${mk.end}"` : ""}/>
      <path class="svg-edge-hit" d="${d}"/>
      ${tractLbl ? `<text class="svg-tract-lbl" x="${tractLbl.x}" y="${tractLbl.y}" text-anchor="${tractLbl.anchor}">${esc(tractLbl.text)}</text>` : ""}
    </g>`);
  }

  // Nodes layer
  for (const n of Object.values(nodes)) {
    const isSel = STATE.views.wiring.node === n.id;
    const isDim = STATE.views.wiring.node ? !connectedToSel.has(n.id) : (!activeNodeSet.has(n.id) && links.length > 0);
    const tierShort = (n.tier || "T0").replace("-blind", "").replace("-cross", "+");
    const famCol = FAMILY_COLOR[n.family] || "var(--accent)";

    if (isLoop) {
      const rightTag = tierNum(n.tier) > 0 ? `Region ${tierShort}` : (n.uberon ? n.uberon.replace("UBERON:", "UB:") : "");
      svgParts.push(`<g class="svg-node ${isSel ? "is-selected" : ""} ${isDim ? "is-dim" : ""}" data-node-id="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.label)} (${esc(n.lamina || "")}, ${esc(n.uberon || "")}) · Region source ${esc(n.tier || "T0")}">
        <rect class="node-card" style="--family:${famCol}" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="7"/>
        <rect x="${n.x + 1}" y="${n.y + 1}" width="4.5" height="${n.h - 2}" rx="2.5" fill="${famCol}"/>
        <text class="node-title" x="${n.x + 14}" y="${n.y + 21}">${esc(n.short_label || n.label)}</text>
        <text class="node-lamina" x="${n.x + 14}" y="${n.y + 38}">${esc(n.lamina || "")}${n.cloud_id ? " · Value Cloud" : ""}</text>
        ${rightTag ? `<text class="node-tier" x="${n.x + n.w - 10}" y="${n.y + 21}" text-anchor="end">${esc(rightTag)}</text>` : ""}
      </g>`);
    } else {
      const maxChars = n.w < 260 ? 27 : 34;
      const shortLbl = n.label.length > maxChars ? n.label.slice(0, maxChars - 1) + "…" : n.label;
      svgParts.push(`<g class="svg-node ${isSel ? "is-selected" : ""} ${isDim ? "is-dim" : ""}" data-node-id="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.label)} · Region source ${esc(n.tier || "T0")}">
        <rect class="node-card" style="--family:${famCol}" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="6"/>
        <rect x="${n.x + 1}" y="${n.y + 1}" width="3.5" height="${n.h - 2}" rx="2" fill="var(--accent)" opacity="0.55"/>
        <text class="node-title-sans" x="${n.x + 11}" y="${n.y + 20}">${esc(shortLbl)}</text>
        <text class="node-tier" x="${n.x + n.w - 8}" y="${n.y + 20}" text-anchor="end">Region ${esc(tierShort)}</text>
      </g>`);
    }
  }

  svgParts.push(`</svg>`);
  const prevFocusedNode = document.activeElement?.closest?.(".svg-node")?.dataset?.nodeId || null;
  wrap.innerHTML = svgParts.join("");

  const svgEl = wrap.querySelector("svg");
  // Keep the full name and grade on crowded cards. Measure all rows before
  // updating any text, so the browser can share a single layout pass.
  const crowded = [...svgEl.querySelectorAll(".node-tier")].filter(tag => {
    if (!tag.textContent.startsWith("Region ")) return false;
    const title = tag.parentElement.querySelector(".node-title, .node-title-sans").getBBox();
    return title.x + title.width + 8 > tag.getBBox().x;
  });
  for (const tag of crowded) tag.textContent = tag.textContent.slice("Region ".length);
  const margEl = document.getElementById("wiring-marginalia");
  const defaultMargHtml = '<span class="marginalia-hint">Select a region to highlight its connections. Select a line to inspect the evidence.</span>';
  margEl.innerHTML = defaultMargHtml;

  function clearHover() {
    svgEl.classList.remove("has-hover");
    svgEl.querySelectorAll(".is-hover-hit").forEach((el) => el.classList.remove("is-hover-hit"));
    margEl.innerHTML = defaultMargHtml;
  }

  function highlightEdge(edgeGroup) {
    const eid = edgeGroup.dataset.edgeId;
    const src = edgeGroup.dataset.src;
    const tgt = edgeGroup.dataset.tgt;
    const tract = edgeGroup.dataset.tract;
    const meta = linkMetaById.get(eid);
    svgEl.classList.add("has-hover");
    svgEl.querySelectorAll(".is-hover-hit").forEach((el) => el.classList.remove("is-hover-hit"));
    edgeGroup.classList.add("is-hover-hit");
    svgEl.querySelector(`.svg-node[data-node-id="${CSS.escape(src)}"]`)?.classList.add("is-hover-hit");
    svgEl.querySelector(`.svg-node[data-node-id="${CSS.escape(tgt)}"]`)?.classList.add("is-hover-hit");
    if (meta) {
      margEl.innerHTML = `<div class="marginalia-main">
        <strong>${esc(cleanLabel(nodes[src]?.label || src))} ${glyph(meta.kind)} ${esc(cleanLabel(nodes[tgt]?.label || tgt))}</strong>
        ${tract ? `<span class="pill pill-neutral">${esc(tract)}</span>` : ""}
        ${signPill(meta.sign, meta.undirected)}
        ${routePill(meta.shortLabel, tierNum(meta.tier))}
        ${tierPill(meta.sourceTier)}
        <span class="pill ${meta.dash ? "pill-warn" : "pill-neutral"}">${esc(meta.application)}</span>
        ${statusPill(meta.status)}
      </div>
      <span style="color:var(--ink-muted);font-size:0.79rem;">${esc(meta.detail)}</span>`;
    }
  }

  function highlightNode(nodeGroup) {
    const nid = nodeGroup.dataset.nodeId;
    const nd = nodes[nid];
    svgEl.classList.add("has-hover");
    svgEl.querySelectorAll(".is-hover-hit").forEach((el) => el.classList.remove("is-hover-hit"));
    nodeGroup.classList.add("is-hover-hit");
    let inc = 0, out = 0, structural = 0;
    svgEl.querySelectorAll(".svg-edge-group").forEach((eg) => {
      if (eg.dataset.src === nid || eg.dataset.tgt === nid) {
        eg.classList.add("is-hover-hit");
        if (linkMetaById.get(eg.dataset.edgeId)?.undirected) structural++;
        else if (eg.dataset.src === nid) out++;
        else inc++;
        svgEl.querySelector(`.svg-node[data-node-id="${CSS.escape(eg.dataset.src)}"]`)?.classList.add("is-hover-hit");
        svgEl.querySelector(`.svg-node[data-node-id="${CSS.escape(eg.dataset.tgt)}"]`)?.classList.add("is-hover-hit");
      }
    });
    const fullNode = NODES_BY_ID.get(nid);
    const ub = fullNode?.xrefs?.uberon ? `<code>${esc(fullNode.xrefs.uberon)}</code>` : "";
    margEl.innerHTML = `<div class="marginalia-main">
      <strong>${esc(nd?.label || nid)}</strong> ${ub}
      ${nd?.lamina ? `<span class="pill pill-neutral mono">${esc(nd.lamina)}</span>` : ""}
      ${tierPill(nd?.tier || "T0")} ${sourceMeaning(nd?.tier)}
      <span class="pill pill-neutral">${inc} in · ${out} out${structural ? ` · ${structural} undirected` : ""}</span>
    </div>
    <span style="color:var(--ink-muted);font-size:0.79rem;">Select once to highlight connections. Select again to inspect the evidence.</span>`;
  }

  wrap.querySelectorAll(".svg-edge-group").forEach((el) => {
    const act = () => openInspector(el.dataset.edgeId);
    el.addEventListener("pointerenter", () => highlightEdge(el));
    el.addEventListener("pointerleave", clearHover);
    el.addEventListener("focusin", () => highlightEdge(el));
    el.addEventListener("focusout", clearHover);
    el.addEventListener("click", act);
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); act(); }
      else if (ev.key === " ") { ev.preventDefault(); }
    });
    el.addEventListener("keyup", (ev) => {
      if (ev.key === " ") { ev.preventDefault(); act(); }
    });
  });

  wrap.querySelectorAll(".svg-node").forEach((el) => {
    const act = () => {
      const nid = el.dataset.nodeId;
      if (STATE.views.wiring.node === nid) {
        openInspector(nid);
      } else {
        change("node", nid);
      }
    };
    el.addEventListener("pointerenter", () => highlightNode(el));
    el.addEventListener("pointerleave", clearHover);
    el.addEventListener("focusin", () => highlightNode(el));
    el.addEventListener("focusout", clearHover);
    el.addEventListener("click", act);
    el.addEventListener("dblclick", () => openInspector(el.dataset.nodeId));
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); act(); }
      else if (ev.key === " ") { ev.preventDefault(); }
    });
    el.addEventListener("keyup", (ev) => {
      if (ev.key === " ") { ev.preventDefault(); act(); }
    });
  });

  if (prevFocusedNode) {
    wrap.querySelector(`.svg-node[data-node-id="${CSS.escape(prevFocusedNode)}"]`)?.focus();
  }
}

/* ---------- VIEW 2: SYSTEMS AND STUDIES ---------- */
// Only carry settings with a matching meaning in the destination study.
function lightStudyContext(system, id) {
  if (STATE.tab !== "systems" || STATE.views.systems.system !== "light") return "";
  const { lit, band } = STATE.views.systems;
  if (system === "pupillary_light_reflex" && id === "assay-plr-age") {
    return `&amp;lit=${lit}&amp;band=${encodeURIComponent(band)}`;
  }
  if (system === "circadian_rhythms") {
    const assay = ATLAS.assays.find(a => a.id === id && a.system === system);
    if (assay) return "&amp;level=" + encodeURIComponent(assay.level);
  }
  return "";
}

function experimentLinks(id) {
  const systems = new Set(ATLAS.assays.filter(a => a.id === id || a.system === id ||
    a.odor?.receptor === id || a.challenge_hormone === id || a.response_hormone === id || a.task_context?.regions?.includes(id) ||
    a.lifespan?.regions?.includes(id) || a.sleep_event?.regions?.includes(id) ||
    a.assertions.some(row => row.measurement.receptor === id)).map(a => a.system));
  for (const q of ATLAS.research_questions) {
    if (studyProfile(q.node).linkSources &&
        q.sources.some(s => s.target.split("#")[0] === id)) systems.add(q.node);
  }
  return [...systems].map(system => {
    const name = studyProfile(system).link || `${cleanLabel(NODES_BY_ID.get(system).label).toLowerCase()} experiments`;
    return `<a class="experiment-link" href="#tab=systems&amp;system=${encodeURIComponent(system)}${lightStudyContext(system, id)}">Compare ${esc(name)} →</a>`;
  }).join(" ");
}

function sleepContext(t) {
  const method = { expert_consensus: "Expert consensus", automated_eeg: "Automated EEG",
    intracranial_scalp_eeg: "Depth and scalp EEG", stereo_eeg: "Stereo EEG", eeg_emg: "EEG and muscle activity" };
  const states = t.states.map(s => ({ nrem: "Non-REM", wake: "wake" })[s] || s.toUpperCase());
  const scope = states.join(t.aggregation === "compared" ? " vs " : " + ") + (t.aggregation === "pooled" ? " pooled" : "");
  const landmark = { negative_peak: "Deepest trough", onset: "Spindle onset" }[t.landmark];
  const detail = [scope, method[t.method], cleanLabel(t.unit), landmark,
    t.band_hz && t.band_hz.join("–") + " Hz", t.centre_hz && t.centre_hz + " Hz centre",
    t.duration_s && t.duration_s.join("–") + " s"].filter(Boolean);
  const table = t.detectors ? `<details class="spindle-detectors"><summary>Seven detectors on the same recordings</summary>
    <table><caption>Reported medians per minute of N2 · Supplementary Table 5</caption>
    <thead><tr><th scope="col">Detector</th><th scope="col">18–35</th><th scope="col">50–76</th></tr></thead>
    <tbody>${Object.entries(t.detectors).map(([id, v]) => `<tr><th scope="row">${esc(id)}</th>
      <td>${v.younger.toFixed(1)}</td><td>${v.older.toFixed(1)}</td></tr>`).join("")}</tbody></table>
    <p>These are the authors’ reported results for the same recordings.</p></details>` : "";
  return `<p class="card-sub">${detail.map(esc).join(" · ")}</p>
    <p>${esc(t.site)}. ${esc(t.rule)}</p>${table}`;
}

function spindlePanel(review, cutoff, visible) {
  const consensus = visible.some(a => a.id === "assay-spindle-consensus");
  const rows = review?.analysis?.rows || [];
  const row = cutoff === "published" ? rows[0] : rows.find(r => r[0] === `${cutoff} / ${cutoff}`);
  let rates = "";
  if (consensus && row) {
    const [rule, younger, older, difference, , range] = row;
    const [low, high] = range.replaceAll("−", "-").split(" to ").map(Number);
    const scale = Math.ceil(Math.max(...rows.flatMap(r => r.slice(1, 3).map(Number))));
    const bar = (age, value) => `<div class="spindle-rate"><span>${age}</span><div aria-hidden="true"><i style="width:${100 * Number(value) / scale}%"></i></div><strong>${esc(value)}</strong></div>`;
    rates = `<section class="spindle-panel" data-readout>
      <div><h4>How many spindles per minute of N2?</h4>
        <p>Median across people · ${cutoff === "published" ? `Published cutoffs · ${esc(rule)}` : `Shared cutoff · ${esc(cutoff)}`}</p>
        ${bar("18–35 years", younger)}${bar("50–76 years", older)}
      </div>
      <div><h4>${esc(difference)} more per minute</h4>
        <p>Younger minus older · 95% bootstrap range <strong>${esc(range)}</strong></p>
        <p>${low <= 0 && high >= 0 ? "The range includes zero." : "The range excludes zero."} We resampled people within each group, keeping the scorers and sleep segments fixed.</p>
      </div>
      <p>Atlas replay · Younger and older adults. Experts who saw no spindle contribute zero to the average confidence score.
        Change the cutoff to rescore the same markings. The studies below retain their published results.
        <a href="#tab=research&amp;question=rq-spindles">Compare all cutoffs</a></p>
    </section>`;
  }
  return rates + `<details class="spindle-anatomy"><summary>How do the thalamus and cortex interact?</summary>
    <p>In one model, the ${nodeChip("thalamic_reticular_nucleus")} inhibits relay cells (${nodeChip("thalamocortical_relay_neuron")}).
      As inhibition fades, relay cells can fire a burst and excite reticular neurons again. Layer 6 of the cortex sends feedback to both groups.</p>
    <p>Mouse tracing in the touch system shows several routes for feedback.
      <a href="#tab=tracer&amp;src=layer_6_corticothalamic_neuron&amp;tgt=ventral_posteromedial_nucleus&amp;species=NCBITaxon%3A10090&amp;hops=2&amp;tier=1">Trace the mouse projections</a></p>
    <p>Human recordings measure when spindles occur. They cannot identify the synapses responsible or explain the age difference.</p>
    ${systemAnatomy("sleep_spindles")}<p>${esc(review?.overlap.reason)}</p></details>`;
}

function lightContext(light) {
  const marker = {
    dlmo_25: "Dim light melatonin onset at 25% of the fitted baseline amplitude",
    dlmo_saliva: "Salivary onset with individual threshold adjustments",
    melatonin_midpoint: "Midpoint of the melatonin profile",
    onset_offset: "Melatonin onset and offset",
    auc: "Melatonin integrated over time",
  }[light.marker];
  const timing = { onset: "Exposure start", midpoint: "Exposure midpoint", protocol: "Protocol timing" }[light.timing];
  const window = light.auc_min ? ` · ${light.auc_min} min suppression window` : "";
  return `<p class="card-sub">${timing} · ${esc(light.illuminance)}${window}<br>${marker}</p>`;
}

function phasePanel(data, hours, baseline) {
  const base = baseline === "drift" ? data.drift : 0;
  const signed = v => v.toFixed(2).replace("-", "−");
  const when = hours === 0 ? "at onset" : `${Math.abs(hours)} h ${hours < 0 ? "before" : "after"} onset`;
  document.getElementById("phase-offset").textContent = when;
  document.getElementById("systems-phase").setAttribute("aria-valuetext", when);
  const [, value, half] = data.curve[(hours + 12) * 4];
  const shift = value - base;
  const x = h => 41 + (h + 12) * 18;
  const y = v => 101 - 42 * (v - base);
  const band = side => data.curve.map(([h, v, ci]) => `${x(h)},${y(v + side * ci)}`);
  const axis = [-2, -1, 0, 1];
  return `<figure class="phase-plot">
    <figcaption><strong>One hour of bright white light at different internal times</strong>
      <p>The study tracked when melatonin began to rise in dim light (DLMO). Move the slider to see how the shift in that time varied across ${data.points.length} adults.</p>
    </figcaption>
    <svg role="img" viewBox="0 0 496 264" aria-labelledby="phase-title phase-description">
      <title id="phase-title">Shift in melatonin onset by timing of light</title>
      <desc id="phase-description">The fitted curve dips below zero near melatonin onset and rises above it later. Points show digitized observations. The shaded band estimates uncertainty in the mean.</desc>
      <text x="41" y="15">Earlier (+) · hours</text>
      ${axis.map(t => `<line x1="41" x2="473" y1="${y(base+t)}" y2="${y(base+t)}" stroke="var(--border-strong)" stroke-width="${t ? .5 : 1.5}"/>
        <text x="33" y="${y(base+t)+5}" text-anchor="end">${t}</text>`).join("")}
      <polygon fill="var(--accent)" opacity=".15" points="${[...band(1), ...band(-1).reverse()].join(" ")}"/>
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.6" points="${band(0).join(" ")}"/>
      ${data.points.map(([h, v]) => `<circle cx="${x(h)}" cy="${y(v)}" r="3.2" fill="currentColor"/>`).join("")}
      <line x1="${x(hours)}" x2="${x(hours)}" y1="22" y2="206" stroke="currentColor" stroke-dasharray="4 4"/>
      <circle cx="${x(hours)}" cy="${y(value)}" r="5" fill="var(--accent)" stroke="var(--surface)" stroke-width="1.5"/>
      <text x="473" y="219" text-anchor="end">Later (−)</text>
      ${[-12, -6, 0, 6, 12].map(h => `<text x="${x(h)}" y="237" text-anchor="middle">${h > 0 ? "+" : ""}${h}</text>`).join("")}
      <text x="257" y="258" text-anchor="middle">Light start · hours from baseline DLMO</text>
    </svg>
    <div class="phase-readout" data-readout>
      <span>Fitted shift in melatonin onset</span>
      <strong>${Math.abs(shift) < .005 ? "Near zero" : `${Math.abs(shift).toFixed(2)} h ${shift < 0 ? "later" : "earlier"}`}</strong>
      <span>Light ${when} · ${base ? "relative to assumed drift" : "relative to no clock change"}</span>
      <span>95% interval for the mean · ${signed(shift-half)} to ${signed(shift+half)} h</span>
      ${Math.abs(shift) <= half ? `<span>Includes zero. Both earlier and later shifts are plausible.</span>` : ""}
    </div>
    <p class="card-sub">Dots are readings from ${externalLink("https://pmc.ncbi.nlm.nih.gov/articles/PMC3406389/#fig03", "St Hilaire et al., Fig. 3A")}.
      The line and shaded interval describe the fitted group average. They cannot predict an individual’s response.</p>
    <details><summary>Drift, uncertainty and the published fit</summary>
      <p>The authors fitted a maximum delay of ${Math.abs(data.published.fitted[0]).toFixed(2)} h and advance of ${data.published.fitted[1].toFixed(2)} h.
      Our refit gives ${Math.abs(data.extrema[0]).toFixed(2)} and ${data.extrema[1].toFixed(2)} h. Our adjusted R² is ${data.adjusted_r2.toFixed(2)}, compared with ${data.published.adjusted_r2} in the paper. The difference remains open.</p>
      <p>The assumed delay over three cycles is ${Math.abs(data.drift).toFixed(2)} h. The drift option subtracts this assumed change from the points and curve. It uses neither the dim arm nor individual estimates.
      The band is our pointwise interval under the two-harmonic model. It is wider than the published band. It excludes uncertainty from reading the figure and estimating drift.</p>
    </details>
  </figure>`;
}

function clockPath() {
  return ATLAS.trace_examples.find(e => e.source === "retina" && e.target === "pineal_gland");
}

function circadianPanel(view, visible, review) {
  const pulse = visible.some(a => a.id === "assay-clock-pulse");
  const paired = visible.find(a => a.id === "assay-clock-windows");
  const path = clockPath();
  const url = new URLSearchParams({ tab: "tracer", src: path.source, tgt: path.target, species: path.species,
    tier: path.min_tier, hops: path.max_hops });
  return `${pulse ? phasePanel(NODES_BY_ID.get(view.system).phase_curve, Number(view.phase), view.baseline) : ""}
    ${paired ? `<p><strong>Suppression is a fall in melatonin during light exposure. Resetting is a shift in the rhythm measured afterwards.</strong> ${esc(paired.assertions[0].text)}</p>` : ""}
    <details class="clock-anatomy"><summary>From the eye to the pineal gland · three species</summary>
      <p><strong>Human tissue</strong> · Label from the ${nodeChip("optic_nerve")} reached both sides of the
      ${nodeChip("suprachiasmatic_nucleus")} (SCN). The ${nodeChip("retinohypothalamic_tract")} carries retinal fibres into the hypothalamus.</p>
      <p><strong>Mouse</strong> · ${nodeChip("melanopsin_retinal_ganglion_cell")} projections reach the SCN. The human tracing did not identify this subtype.</p>
      <p><strong>Rat</strong> · <a data-clock-route href="#${url}">Trace five regional projections from retina to pineal gland</a>.
      Overlap in the spinal cord leaves the individual contacts unresolved. No study here traces the whole human chain.</p>
      <p>${nodeChip("pineal_gland")} · ${nodeChip("melatonin")} · <a href="#tab=systems&amp;system=melatonin">Explore hormone targets</a></p>
      <p>${esc(review.overlap.reason)}</p>
    </details>`;
}


const hearingCoordinates = {
  basal_offset: "Zero is 1 mm from the base of the organ of Corti",
  window_center: "Zero is at the centre of the round window",
  contact_angle: "Angle of an implanted contact",
  sagittal: "Side view of the midbrain", oblique: "Oblique slice through the thalamus",
  surface: "Cortical surface", flattened: "Flattened cortical surface",
};

function cochlearPlot(view, study) {
  const { maps, landmark, aggregation } = NODES_BY_ID.get(view.system).cochlear_maps;
  const rows = maps[view.frame];
  const row = rows.find(r => String(r.degrees) === view.angle);
  const first = view.frame === "basal_offset";
  const site = first ? "Organ of Corti" : "Basilar membrane";
  const x = a => 61 + a / 990 * 325;
  const y = hz => 18 + Math.log2(22000 / hz) * 18;
  const label = n => n.toLocaleString("en");
  const legend = (values, name) => `<div><span>${name}</span>
    ${values ? `<strong>${label(values[0])} Hz</strong>
      <small>${values[1] == null ? "Range unavailable" : `${label(values[1])}–${label(values[2])} Hz across specimens`}</small>`
      : "<strong>No estimate</strong><small>Beyond the published ganglion map</small>"}</div>`;
  const matched = landmark.filter(s => s.reported_hz != null);
  const span = values => `${label(Math.min(...values))}–${label(Math.max(...values))} Hz`;
  const angle = `${row.degrees}°`;
  document.getElementById("hearing-angle").textContent = angle;
  const summary = `${site} ${label(row.sensory_hz[0])} Hz · Ganglion ${row.ganglion_hz ? label(row.ganglion_hz[0]) + " Hz" : "unavailable"}`;
  document.getElementById("angle-summary").textContent = summary;
  document.getElementById("systems-angle").setAttribute("aria-valuetext", `${row.degrees} degrees. ${summary}`);
  return `<figure class="ear-plot">
    <figcaption><strong>Lower frequencies lie deeper in the cochlea</strong>
      <p>${hearingCoordinates[view.frame]}. A full turn adds 360°. An octave is a doubling in frequency.</p>
    </figcaption>
    <svg role="img" viewBox="0 0 412 244" aria-labelledby="ear-title ear-detail">
      <title id="ear-title">Estimated mean frequency by cumulative angle</title>
      <desc id="ear-detail">Each step to the right goes another quarter turn. Both sets of estimates fall. The spiral ganglion series ends at ${rows.filter(r => r.ganglion_hz).at(-1).degrees} degrees. The scale is logarithmic.</desc>
      ${[20000, 4000, 1000, 250, 50, 20].map(hz => `<text x="54" y="${y(hz)+5}" text-anchor="end">${label(hz)}</text>
        <path d="M61 ${y(hz)}H386" stroke="currentColor" opacity=".2"/>`).join("")}
      ${[0, 180, 360, 540, 720, 990].map(a => `<text x="${x(a)}" y="225" text-anchor="middle">${a}°</text>`).join("")}
      <path d="M${x(row.degrees)} 7V204" stroke="currentColor" stroke-dasharray="4 3"/>
      ${rows.map(r => `<circle cx="${x(r.degrees)}" cy="${y(r.sensory_hz[0])}" r="4.5" fill="var(--accent)"/>
        ${r.ganglion_hz ? `<rect x="${x(r.degrees)-6}" y="${y(r.ganglion_hz[0])-6}" width="12" height="12" stroke="currentColor" stroke-width="1.7" fill="none"/>` : ""}`).join("")}
    </svg>
    <div class="ear-values" data-readout>
      <b>Modelled means at ${angle}</b>
      ${legend(row.sensory_hz, `● ${site}`)}
      ${legend(row.ganglion_hz, "□ Spiral ganglion")}
      ${row.octaves == null ? "" : `<span>Gap between means · ${row.octaves.toFixed(2)} octaves</span>`}
    </div>
    <p class="card-sub">Frequency in Hz on a log scale · <button type="button" class="entity-chip" data-inspect="${esc(study.id)}">${first ? "Stakhovskaya · Table 3" : "Li · Figure 3B"}</button>. Each model starts at a different landmark. Estimates come from tissue. Sound level can shift the electrical response in a living ear.</p>
    ${first ? `<details><summary>How much did the donor ears differ?</summary>
      <p>The model reproduced all ${matched.length} published estimates at a marked location near the vestibule, rounded to 1 Hz. They span ${span(matched.map(s => s.reported_hz))}. At a fixed 20 mm from the base in those same ears, the model gives ${span(matched.map(s => s.fixed_20mm_hz))}.</p>
      <p>Table 2 · The marker was lost in one ear. A different ear lacked a ganglion length. The marked location need not be exactly one turn in each ear.</p>
      <p>The ${matched.length} values average ${label(aggregation.mean_of_printed_hz)} Hz. Applying the model at their mean position gives ${label(aggregation.hz_at_mean_position)} Hz, which rounds to the published ${label(aggregation.printed_mean_hz)} Hz. The paper leaves the order of averaging unclear.</p></details>` : ""}
  </figure>`;
}

function hearingPath(target) {
  return ATLAS.trace_examples.find(e => e.target === target && ["organ_of_corti", "cochlear_nuclei"].includes(e.source));
}

function hearingPanel(view, visible, review) {
  const model = visible.find(a => a.tonotopy.coordinate === view.frame);
  const route = (target, title) => {
    const path = hearingPath(target);
    const url = new URLSearchParams({ tab: "tracer", src: path.source, tgt: path.target,
      species: path.species, tier: path.min_tier, hops: path.max_hops });
    return `<a href="#${url}" data-hearing-route="${target}">${title}</a>`;
  };
  return `<p><strong>Tonotopy</strong> is the arrangement of sound frequencies by place. Nearby locations often respond best to similar frequencies. A map can change direction or repeat. The studies here cannot follow one frequency through the whole human pathway.</p>
    ${model ? cochlearPlot(view, model) : ""}
    ${visible.some(a => a.site === "auditory_cortex") ? `<p>Near Heschl’s gyrus, higher frequencies often flank lower ones.
      <a href="#tab=research&amp;question=rq-hearing&amp;origin=hearing-repeats">Compare the source evidence</a>. A cut across an entire image can miss a local reversal.</p>` : ""}
    <details class="ear-route"><summary>Which connections have human evidence?</summary>
      <p>${route("auditory_cortex", "Trace six human structural links")} · The studies span different people and methods. The tracer draws no conclusion about direction, signal strength or a compulsory sequence.</p>
      <p>In the ${nodeChip("cochlea")}, fibres connect the ${nodeChip("organ_of_corti")} and ${nodeChip("spiral_ganglion")}. The anatomical account follows the ${nodeChip("cochlear_nerve")} to the ${nodeChip("cochlear_nuclei")}.</p>
      <p>Brainstem imaging suggests links on both sides with the ${nodeChip("superior_olivary_complex")}. The ${nodeChip("lateral_lemniscus")} is a tract. Connections higher up involve the ${nodeChip("inferior_colliculus")}, ${nodeChip("medial_geniculate_body")} and ${nodeChip("auditory_cortex")}. The ${nodeChip("acoustic_radiation")} links the thalamus and temporal cortex.</p>
      <p>Animal tracing also shows branches from the cochlear nuclei ${route("inferior_colliculus", "to the midbrain in mice")} and ${route("medial_geniculate_body", "to the thalamus in rats")}. Neither branch supplies human direction.</p>
      ${visible.some(a => a.site === "medial_geniculate_body") ? `<p>${esc(review.overlap.reason)}</p>` : ""}
    </details>`;
}

function assayContext(a) {
  if (a.projection) {
    const { target, territory, selection } = a.projection;
    return `<p class="card-sub">Projection to ${nodeChip(target)} · ${esc(territory)} · ${esc(selection)}</p>`;
  }
  if (a.thirst) {
    const { anchor, route, fluid, state } = a.thirst;
    const unit = a.id === "assay-thirst-exercise-osmolality"
      ? "<p>Figure 3 prints mLOsm/Kg. We interpret the freezing-point measurement in mOsm/kg. One reviewer could verify the values only.</p>" : "";
    return `<p class="card-sub">${[anchor, route, fluid, state].map(k => esc(cleanLabel(k))).join(" · ")}
      ${a.recording_site ? nodeChip(a.recording_site) : ""}</p>${unit}`;
  }
  if (a.navigation) {
    const { population, behavior, frame, window } = a.navigation;
    return `<p class="card-sub">${[population, behavior, frame, window].map(k => esc(cleanLabel(k))).join(" · ")}</p>`;
  }
  if (a.pain) return painContext(a.pain);
  if (a.pupil) return pupilContext(a.pupil);
  if (a.odor) return odorContext(a, nodeChip);
  if (a.tonotopy) {
    const method = { histology: "Tissue reconstruction", phase_contrast_ct: "Phase contrast CT",
      electrophysiology: "Electrical recording", functional_mri: "Functional MRI" };
    return `<p class="card-sub">${nodeChip(a.site)} · ${method[a.tonotopy.method]} · ${hearingCoordinates[a.tonotopy.coordinate]}</p>`;
  }
  if (a.light) return lightContext(a.light);
  if (a.sleep_event) return sleepContext(a.sleep_event);
  if (a.reflex) {
    const { method, eyes, target, window } = a.reflex;
    const viewing = { fixed: "Fixed target", light_dark: "Visible or imagined target",
      varied: "Multiple viewing conditions", unspecified: "Target unspecified" };
    const recording = { left: "Left eye", right: "Right eye", both: "Both eyes", unspecified: "Eye unspecified for full sample" };
    return `<p class="card-sub">${method === "search_coil" ? "Search coils" : "Video eye tracking"} ·
      ${recording[eyes]} · ${viewing[target]}</p><p><strong>Measurement window</strong> · ${esc(window)}</p>`;
  }
  if (a.lifespan) {
    const t = a.lifespan;
    const label = (field, key) => [...document.getElementById(`systems-${field}`).options].find(o => o.value === key)?.text;
    const observations = (t.observations || []).map(v =>
      `${v.count.toLocaleString("en")} ${v.unit.replaceAll("_", " ")} (${v.source})`);
    return `<div class="task-context">
      <div><strong>Design</strong> ${esc(label("design", t.design))}</div>
      <div><strong>Measure</strong> ${esc(MYELIN_MARKERS[t.marker])}</div>
      <div><strong>Analysis by sex</strong> ${esc(label("sex", t.sex_analysis))}</div>
      ${observations.length ? `<div><strong>Repeated measurements</strong> ${observations.map(esc).join(" · ")}</div>` : ""}
      <div class="proof-row">${t.regions.map(nodeChip).join(" ")}</div>
    </div>`;
  }
  if (a.task_context) {
    const t = a.task_context;
    const side = {left: "Left hemisphere", right: "Right hemisphere", bilateral: "Both hemispheres"}[t.hemisphere];
    const unit = t.unit === "positive_site" ? "Positive sites" : "Participants";
    return `<div class="task-context">
      <div><strong>Task</strong> ${esc(t.task)}</div>
      <div><strong>When</strong> ${esc(t.window)}</div>
      <div><strong>Study coverage</strong> ${side} · ${unit}</div>
      <div><strong>Reference space</strong> ${esc(t.space)}</div>
      ${t.regions?.length ? `<div class="proof-row">${t.regions.map(nodeChip).join(" ")}</div>` : ""}
    </div>`;
  }
  if (a.tracer) {
    const entry = {csf: "Cerebrospinal fluid", brain_tissue: "Brain tissue"}[a.tracer.entry];
    return `<div class="proof-row"><strong>Tracer</strong> ${esc(a.tracer.substance)}
      <strong>Starting compartment</strong> ${esc(entry)}</div>`;
  }
  if (a.level !== "endocrine") return "";
  return `<div class="proof-row"><strong>Hormone under test</strong> ${nodeChip(a.challenge_hormone)}
    <strong>Response measured</strong> ${nodeChip(a.response_hormone)}</div>`;
}

function systemAnatomy(id) {
  const sources = ATLAS.research_questions.filter(q => q.node === id).flatMap(q => q.sources);
  const regions = new Set(sources.map(s => s.target.split("#")[0]).filter(node =>
    ["nucleus", "structure", "organ", "cortical_area", "region", "tract", "nerve", "ganglion", "cell_type"].includes(NODES_BY_ID.get(node)?.kind)));
  if (!regions.size) return "";
  return `<div class="proof-row"><strong>Explore the anatomy</strong> ${[...regions].map(nodeChip).join(" ")}</div>`;
}

function assayScope(a) {
  const species = speciesName(a.species);
  return { recombinant: `${species} receptor in a cell line`, tissue: `${species} tissue`,
    slice: `${species} brain slice`, in_vivo: `${species} in vivo` }[a.model];
}

function measurementDetails(m, assay) {
  const { reflex, sleep_event: sleep, light, tonotopy, odor, pupil, level } = assay || {};
  const compact = assay?.thirst || assay?.navigation || light || tonotopy || odor || pupil;
  const negative = level === "neural_decoding" ? "Did not pass regional test" :
    reflex ? "No clear association" : "No clear change";
  if (compact) return `<div class="measurement"><span>${esc(m.group)}</span><span>${esc(m.readout)}</span></div>`;
  const p = m.pKi;
  const result = p ? `${p.mean.toFixed(1)} ± ${p.sd}` :
    { detected: "Detected", increased: "Increased", decreased: "Decreased", not_detected: negative, mixed: reflex ? "Varies by measure" : "Both directions", affinity: "Affinity measured", estimated: sleep ? "Peak estimate" : "Model estimate", mapped: "Mapped", associated: "Association" }[m.response];
  return `<div class="measurement">
    <span>${m.receptor ? `<button type="button" class="entity-chip" data-inspect="${esc(m.receptor)}">${esc(m.group)}</button>` : esc(m.group)}</span>
    <span>${esc(m.condition)}</span><span>${esc(m.readout)} · <strong>${esc(result)}</strong>
    ${p ? `<small>Mean ± SD · ${p.experiments} experiments · ${esc(p.radioligand)}</small>` : ""}</span>
  </div>`;
}

function reflexPanel(turn, visible) {
  const root = NODES_BY_ID.get("horizontal_vor");
  const { slow_phase: slow, eyes } = root.reflex_model[turn];
  const study = visible.find(a => a.reflex?.gains);
  const toward = turn === "leftward" ? "left" : "right";
  const chip = ({ id, side }) => `<button type="button" class="entity-chip" data-inspect="${esc(id)}">${esc(side)} ${esc(cleanLabel(NODES_BY_ID.get(id).label).toLowerCase())}</button>`;
  const branches = ["left", "right"].map(side => {
    const { action, path } = eyes[side];
    const motion = action === "adduction" ? "inward" : "outward";
    return `<section data-eye="${side}">
      <h5>${side === "left" ? "Left" : "Right"} eye moves ${motion} <small>${action}</small></h5>
      <div class="reflex-path">${path.slice(2).map(chip).join(" → ")}</div>
      ${study ? `<p>Measured mean gain <strong>${study.reflex.gains[turn][side].toFixed(2)}</strong></p>` : ""}
    </section>`;
  });
  return `<div class="reflex-panel">
    <h4 data-readout>Head turns ${toward} · both eyes move ${slow}</h4>
    <p>With a distant fixed target, the eyes rotate against the turn. Signals from the horizontal canals travel through the ${nodeChip("vestibulocochlear_nerve")}. Firing increases on the ${toward} and decreases on the ${slow}.</p>
    <div class="reflex-path">${eyes.left.path.slice(0, 2).map(chip).join(" → ")} → two cell groups in the ${slow} ${nodeChip("abducens_nucleus")}</div>
    <div class="reflex-eyes">${branches.join("")}</div>
    ${study ? `<p><button type="button" class="entity-chip" data-inspect="${esc(study.assertions[0].id)}">Human video · Table 2</button>
      The gains come from 39 people viewing a dot 3 m away. A regression gain near one indicates close compensation for head motion.</p>` : ""}
    <p class="card-sub"><button type="button" class="entity-chip" data-inspect="horizontal_vor">Circuit sources</button>
      This model follows two excitatory branches. It omits inhibition and a parallel input through the ascending tract of Deiters.
      Human tissue suggests cell identities. Researchers traced the crossed projection between the two eye movement nuclei in rhesus macaques.</p>
  </div>`;
}

const studyPanels = {
  thirst: (view, visible) => thirstPanel(view, visible, nodeChip, NODES_BY_ID.get(view.system).thirst_replay),
  spatial_navigation: (view, visible) => navigation.navigationPanel(view, visible, nodeChip,
    NODES_BY_ID.get(view.system).navigation_replay),
  motor_learning: (view, visible) => reaching.reachPanel(view, visible, nodeChip,
    NODES_BY_ID.get(view.system).reach_replay),
  touch: (view, visible, review) => touch.touchPanel(view, visible, review, nodeChip,
    NODES_BY_ID.get(view.system).finger_maps),
  decision_making: (view, visible, review) => decisionPanel(view, visible, review, nodeChip,
    NODES_BY_ID.get(view.system).decision_replay),
  baroreflex: (view, visible, review) => baroreflex.baroreflexPanel(view, visible, review, nodeChip,
    NODES_BY_ID.get(view.system).posture_replay),
  pain: (view, visible, review) => painPanel(visible, review, nodeChip),
  pupillary_light_reflex: (view, visible, review, evidence) =>
    pupilPanel(view, visible, review, nodeChip, ATLAS.pupil_route, localReview?.pupilLinks(evidence)),
  olfaction: (view, visible, review) => olfactionPanel(view.odor, visible, review, nodeChip),
  hearing: hearingPanel,
  circadian_rhythms: circadianPanel,
  sleep_spindles: (view, visible, review) => spindlePanel(review, view.cutoff, visible),
  horizontal_vor: (view, visible, review) => reflexPanel(view.turn, visible) +
    `<details><summary>What does the evidence show?</summary><p>${esc(review.answer)}</p>
      <p>${esc(review.limits)}</p>${systemAnatomy(view.system)}<p>${esc(review.overlap.reason)}</p></details>`,
};

function studyIntroduction(view, visible, evidence) {
  const missing = NODES_BY_ID.get(view.system)?.replay_withheld;
  if (missing) return `<p class="release-notice">${esc(missing)}</p>${systemAnatomy(view.system)}`;
  if (!evidence) return "";
  const { review, analysis, release_notice: notice } = evidence;
  const panel = Object.hasOwn(studyPanels, view.system) && studyPanels[view.system];
  if (!review) {
    // A distribution notice describes availability. It is never evidence of sample overlap.
    const summary = { analysis, answer: evidence.question, limits: analysis.sensitivity };
    const detail = panel ? panel(view, visible, summary) : visible.length
      ? `<p>${esc(analysis.caption)}</p>${systemAnatomy(view.system)}` : "";
    return `<p class="release-notice"><strong>Aggregate analysis</strong> · ${esc(notice)}</p>${detail}`;
  }
  if (panel) return panel(view, visible, review, evidence);
  if (!visible.length) return "";
  return `<p><strong>${esc(cleanLabel(NODES_BY_ID.get(view.system).label))} · Full review</strong> · ${esc(review.answer)}</p>
    ${systemAnatomy(view.system)}
    <p><strong>Study overlap</strong> · ${esc(review.overlap.reason)}</p>`;
}

// Keep one live region mounted across replays. Announce changed readouts only,
// after the reader stops moving the cursor. Ignore chart text and action links.
let readoutTimer;
function announceStudy(replay) {
  clearTimeout(readoutTimer);
  const output = document.getElementById("study-announcement");
  if (!replay.childElementCount) {
    output.textContent = "";
    return;
  }
  readoutTimer = setTimeout(() => {
    if (STATE.tab !== "systems" || STATE.inspect) return;
    const values = [...replay.querySelectorAll("[data-readout]")].map(node => {
      const copy = node.cloneNode(true);
      copy.querySelectorAll("svg, a, button, [aria-hidden=true]").forEach(el => el.remove());
      return copy.textContent.replace(/\s+/g, " ").trim();
    });
    const message = values.join(" · ");
    if (output.textContent !== message) output.textContent = message;
  }, 200);
}

function renderExperiments(system) {
  const view = STATE.views.systems;
  const { assays, enabled, levels, visible, profile } = systemView(MODEL, view);
  for (const [key, el] of controlsFor("systems")) {
    if (key !== "system") el.closest("label").hidden = !enabled.has(key);
  }
  document.getElementById("age-guide").hidden = !enabled.has("age");
  const replay = document.getElementById("study-replay");
  const cards = document.getElementById("study-cards");
  const status = document.getElementById("study-status");
  document.getElementById("systems-experiments").hidden = !assays.length;
  if (!assays.length) {
    for (const area of [replay, cards, status]) area.replaceChildren();
    delete cards.dataset.selection;
    delete replay.dataset.system;
    announceStudy(replay);
    return;
  }
  const level = document.getElementById("systems-level");
  for (const option of level.options) {
    option.hidden = option.value !== "all" && !levels.has(option.value);
  }
  const { count, note } = sourceSummary(visible);
  const guidance = system === "dopamine" ? "Researchers measured receptor RNA in human tissue and tested individual human receptors in cell lines. The firing experiments used mice." : "";
  const traceLink = system === "dopamine" ? '<a href="#tab=tracer&amp;src=substantia_nigra_pars_compacta&amp;tgt=substantia_nigra_pars_reticulata&amp;species=NCBITaxon%3A10090&amp;hops=2&amp;tier=2">Trace the mouse pathway through striatum</a>' : "";
  const evidence = ATLAS.research_questions.find(q => q.node === system && (q.review || q.analysis));
  const intro = guidance ? "" : studyIntroduction(view, visible, evidence);
  const nullResult = !["horizontal_vor", "olfaction", "decision_making", "spatial_navigation"].includes(system) &&
    visible.some(a => a.assertions.some(row => row.measurement.response === "not_detected"));
  if (enabled.has("lap")) {
    const control = document.getElementById("systems-lap");
    control.setAttribute("aria-valuetext", navigation.lapLabel(+view.lap));
    control.previousElementSibling.textContent = navigation.lapLabel(+view.lap);
  }
  if (enabled.has("cycle")) {
    const control = document.getElementById("systems-cycle");
    control.setAttribute("aria-valuetext", view.cycle + " · " + reaching.phaseName(+view.cycle));
    control.previousElementSibling.textContent = "Cycle " + view.cycle + " of 100";
    const groups = NODES_BY_ID.get(view.system).reach_replay.studies[view.study].groups;
    for (const option of document.getElementById("systems-target").options) option.hidden = !Object.hasOwn(groups, option.value);
    for (const option of document.getElementById("systems-reacher").options) option.hidden = +option.value > groups[view.target].people.length;
  }
  if (enabled.has("trial")) {
    const slider = document.getElementById("systems-trial");
    slider.setAttribute("aria-valuetext", view.trial === "0" ? "First trial after the switch" : view.trial + " trials from switch");
    slider.previousElementSibling.textContent = `Trial from switch · ${+view.trial > 0 ? "+" : ""}${view.trial}`;
  }
  if (enabled.has("second")) {
    const control = document.getElementById("systems-second");
    control.setAttribute("aria-valuetext", view.second + " seconds from maneuver onset");
    control.previousElementSibling.textContent = `Time from onset · ${view.second} s`;
  }
  // Replays change as the reader moves a cursor. Keep the published results,
  // samples and their disclosure state mounted while the selection is unchanged.
  const disclosureKey = d => d.id || d.querySelector("summary")?.textContent;
  const expanded = new Set(replay.dataset.system === system
    ? [...replay.querySelectorAll("details[open]")].map(disclosureKey) : []);
  replay.dataset.system = system;
  replay.innerHTML = `${relatedResearch(system)}${intro}
    ${guidance ? `<p>${esc(guidance)} Each result describes one measurement under the stated conditions. It adds no sign to the pathway tracer. ${traceLink}</p>` : ""}`;
  for (const details of replay.querySelectorAll("details")) {
    if (expanded.has(disclosureKey(details))) details.open = true;
  }
  if (system === "spatial_navigation") navigation?.bindNavigation(replay, change);
  if (system === "motor_learning") reaching?.bindReach(replay, change);
  if (system === "touch") touch?.bindTouchGrid(replay, change);
  bindInspectButtons(replay);
  announceStudy(replay);

  const selection = JSON.stringify([system, ...visible.map(a => a.id)]);
  if (cards.dataset.selection === selection) return;
  cards.dataset.selection = selection;
  status.innerHTML = `
    ${note ? `<p class="study-verification"><strong>Source verification</strong> ${esc(note)}</p>` : ""}
    <p class="card-sub">${count} ${count === 1 ? "measurement" : "measurements"} across ${visible.length} of ${assays.length} ${profile.unit} · Source tiers do not establish human applicability. ${esc(profile.boundary(visible))} ${nullResult ? "“No clear change” means the experiment did not detect a reliable change. A smaller effect is possible." : ""}</p>`;
  cards.innerHTML = `
    ${visible.length ? "" : '<p>No studies match these filters. <button type="button" class="entity-chip" id="reset-experiments">Show all studies</button></p>'}
    ${visible.map(a => `<article class="assay-card" data-assay="${esc(a.id)}">
      <div class="proof-row"><span class="pill pill-neutral">${esc(assayScope(a))}</span>
        <span>${esc(a.lifespan && a.level === "myelin_sensitive_mri" ? "Myelin-sensitive MRI" : cleanLabel(a.level))} · ${esc(cleanLabel(a.intervention))}</span>
        <button type="button" class="entity-chip" data-inspect="${esc(a.id)}">Source ${esc(a.verification.tier)} · ${esc(a.status)}</button>
      </div>
      <h4>${esc(a.label)}</h4>${assayContext(a)}<p>${esc(a.preparation)}</p>
      ${profile.samples ? donorDetails(studySample(ATLAS, a)) : ""}
      ${profile.findings ? a.assertions.map(r => r.parts ? claimText(r) : `<p><strong>Finding</strong> · ${esc(r.text)}</p>`).join("") : ""}
      ${a.id === "assay-dopamine-pka" ? '<p class="card-sub">The indirect group showed no detectable fall in PKA. The study did not establish equivalence to baseline.</p>' : ""}
      ${a.id === "assay-dopamine-dual" ? '<p class="card-sub">The paper’s summary overlooks a decrease at restored voltage. The p-values below are as reported. <a href="#tab=research&amp;question=rq-dopamine">Check the paired data</a></p>' : ""}
      ${a.level === "binding" && a.assertions.some(row => row.measurement.pKi) ? '<p class="card-sub">pKi measures binding affinity on a logarithmic scale. A higher value indicates tighter binding under the assay conditions.</p>' : ""}
      ${a.assertions.map(row => `<div class="assay-row">
        ${measurementDetails(row.measurement, a)}
        <button type="button" class="entity-chip" data-inspect="${esc(row.id)}" aria-label="Evidence · ${esc(row.tier)} · Inspect ${esc(row.measurement.group)} · ${esc(row.measurement.condition)}">Evidence · ${esc(row.tier)}</button>
      </div>`).join("")}
      <p><strong>Limit</strong> · ${esc(a.limit)}</p>
      <div class="card-sub">${refLink(a.assertions[0].citations[0].ref)}</div>
    </article>`).join("")}`;
  cards.querySelector("#reset-experiments")?.addEventListener("click", () => {
    dispatch({ type: "resetStudies" });
    level.focus();
  });
  bindInspectButtons(cards);
}

function setupSystems() {
  // Announce only the branch the reader changed. Mounting or restoring a
  // guide can rebuild all three panels at once.
  document.getElementById("light-guide").addEventListener("change", event => {
    const branch = event.target.closest(".light-grid article");
    const text = branch?.querySelector("[data-readout]")?.textContent || "";
    document.getElementById("light-announcement").textContent = text.replace(/\s+/g, " ").trim();
  });
  const reacher = document.getElementById("systems-reacher");
  const studies = NODES_BY_ID.get("motor_learning")?.reach_replay?.studies;
  if (studies && reacher.options.length === 1) {
    const size = Math.max(...Object.values(studies).flatMap(s => Object.values(s.groups).map(g => g.people.length)));
    for (let i = 1; i <= size; i++) reacher.add(new Option("Person " + i, String(i)));
  }
  const person = document.getElementById("systems-person");
  if (person && person.options.length === 1) {
    const maps = NODES_BY_ID.get("touch")?.finger_maps?.maps;
    if (maps) person.options[0].textContent = "Average of " + maps.surf_manual_L.digits[0].people.length;
    maps?.surf_manual_L.digits[0].people.forEach((_, i) => person.add(new Option("Person " + (i+1), String(i+1))));
  }
  const animal = document.getElementById("systems-animal");
  if (animal.options.length === 1) {
    const windows = NODES_BY_ID.get("decision_making")?.decision_replay?.models.windows || [];
    for (const w of windows) animal.add(new Option("Mouse " + w.mouse, w.mouse));
  }
  const participant = document.getElementById("systems-participant");
  const replay = NODES_BY_ID.get("baroreflex")?.posture_replay;
  if (replay && participant.options.length === 1) {
    for (const p of replay.participants) participant.add(new Option("Participant " + p.id, p.id));
  }
  const compare = document.getElementById("systems-compare");
  const groups = {retina: "Inside the retina", vision: "Visual field", pupil: "Pupil response", circadian: "Body clock"};
  for (const [branch, label] of Object.entries(groups)) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const [id, study] of Object.entries(ATLAS.light_comparisons ?? {})) {
      if (study.branch === branch) group.append(new Option(study.title, id));
    }
    compare.append(group);
  }
  document.getElementById("light-guide").addEventListener("click", e => {
    const button = e.target.closest("[data-light-compare]");
    if (button) {
      change("compare", button.dataset.lightCompare);
      compare.focus();
    }
  });
  const sel = document.getElementById("systems-filter");
  if (sel.options.length === 1) {
    sel.add(new Option("Follow the light", "light"));
    for (const s of ATLAS.systems) {
      sel.insertAdjacentHTML("beforeend", `<option value="${esc(s.id)}">${esc(s.title)}</option>`);
    }
  }
}

function renderSystems() {
  const chosen = STATE.views.systems.system;
  const guide = document.getElementById("light-guide");
  const light = chosen === "light";
  if (guide.hidden === light) {
    guide.hidden = !light;
    const heading = document.getElementById("systems-heading");
    heading.textContent = light ? "Follow the light" : "Brain systems and studies";
    document.getElementById("systems-lead").textContent = light
      ? "Compare three routes from the retina. Only the visual route here passes through the LGN. Each panel draws on separate studies."
      : "Compare measurements and see which species and methods support each finding.";
    // Keep a single set of pupil controls and their original listeners in both views.
    const inputs = ["lit", "band"].map(key => document.getElementById("systems-" + key).closest("label"));
    if (light) document.getElementById("light-pupil-inputs").append(...inputs);
    else document.getElementById("systems-title").after(...inputs);
  }
  document.getElementById("light-entry").hidden = !["all", "pupillary_light_reflex", "circadian_rhythms"].includes(chosen);
  const { lit, band, level } = STATE.views.systems;
  const context = chosen === "pupillary_light_reflex" ? `&lit=${lit}&band=${encodeURIComponent(band)}`
    : chosen === "circadian_rhythms" && level === "phase_shift" ? "&clock=pulse" : "";
  document.querySelector("#light-entry a").href = "#tab=systems&system=light" + context;
  renderExperiments(chosen);
  if (light) renderLight(guide, STATE.views.systems, ATLAS, ALL_ASSERTIONS, bindInspectButtons, localReview?.lightLinks);
  const grid = document.getElementById("systems-grid");
  if (grid.dataset.system === chosen) return;
  grid.dataset.system = chosen;
  const list = chosen === "all" ? ATLAS.systems : ATLAS.systems.filter((s) => s.id === chosen);

  function edgeChip(eid, system, pathway = false) {
    const e = EDGES_BY_ID.get(eid);
    if (!e) return "";
    const name = id => cleanLabel(NODES_BY_ID.get(id)?.label || id);
    const species = speciesName(e.species);
    if (pathway) {
      // A sign and its tier belong together on the same transmitter assertion.
      const tags = (e.attribute_support || []).filter(a => a.transmitter === system && a.tier >= 2);
      const pair = `${name(e.source)} ${edgeGlyph(e)} ${name(e.target)}`;
      const kind = { functionally_connects_to: "Functional connection", projects_to: "Projection",
        synapses_onto: "Synapse" }[e.relation] || cleanLabel(e.relation);
      return tags.map(tag => `<button type="button" class="entity-chip" data-inspect="${esc(tag.id)}">
        ${esc(pair)} <small>${esc(species)} · ${esc(kind)} · ${esc(transmitterLabel(tag))} · claim T${esc(tag.tier)} · pair connection T${esc(e.connection_tier)}</small>
      </button>`).join("");
    }
    // A grouped system can name neither endpoint (e.g. two orexin peptides).
    const endpoints = e.source === system ? name(e.target) : e.target === system ? name(e.source)
      : `${name(e.source)} · ${name(e.target)}`;
    const relation = { synthesized_in: "synthesis", secreted_by: "secretion" }[e.relation];
    const scope = relationScopeText(e);
    const label = endpoints + (relation && !scope ? ` · ${relation}` : "");
    const contested = e.status === "contested";
    return `<button type="button" class="entity-chip ${contested ? "is-contested" : ""}" data-inspect="${esc(eid)}"
      title="${esc(e.relation)} (report ${esc(e.status)}, relation ${esc(e.projection_status)}, ${esc(e.verification?.tier)})">
      ${esc(label)}${contested ? " ⚠" : ""} <small>${esc(species)} · source T${tierNum(e.verification?.tier)}</small>
      ${e.association_tier != null ? `<small class="relation-summary">${esc(scope || cleanLabel(e.projection_status))} · association T${e.association_tier}</small>` : ""}</button>`;
  }

  grid.innerHTML = list
    .map((s) => `<article class="sys-card" style="--sys-accent:${esc(s.accent)};">
      <div class="sys-head">
        <button type="button" class="sys-title-btn" data-inspect="${esc(s.id)}">${esc(s.title)}</button>
        <div style="display:flex;gap:0.3rem;flex-wrap:wrap;">${statusPill(s.status)} ${tierPill(s.tier)} ${evLevelPill(s.evidence_level)}</div>
      </div>
      ${chosen === "all" ? experimentLinks(s.id) + systemAnatomy(s.id) : ""}
      ${s.precursor_edges.length ? `<div class="sys-section"><div class="sys-section-title">Precursors</div><div class="chip-list">${s.precursor_edges.map(id => edgeChip(id, s.id)).join("")}</div></div>` : ""}
      ${s.synthesis_edges.length ? `<div class="sys-section"><div class="sys-section-title">Synthesis &amp; Release Sites</div><div class="chip-list">${s.synthesis_edges.map(id => edgeChip(id, s.id)).join("")}</div></div>` : ""}
      ${s.receptor_edges.length ? `<div class="sys-section"><div class="sys-section-title">Receptors &amp; Targets</div><div class="chip-list">${s.receptor_edges.map(id => edgeChip(id, s.id)).join("")}</div></div>` : ""}
      ${s.projection_edges.length ? `<div class="sys-section"><div class="sys-section-title">Tagged Pathways</div><div class="chip-list">${s.projection_edges.map(id => edgeChip(id, s.id, true)).join("")}</div></div>` : ""}
    </article>`)
    .join("");
  bindInspectButtons(grid);
}

/* ---------- VIEW 3: VALUE CLOUDS LAB (Student-t Slab-and-Interval + REML Diamond Forest Plot) ---------- */
function comparisonLink(row) {
  return row ? `<a class="experiment-link" href="#tab=clouds&amp;cloud=${encodeURIComponent(row.measures)}">Compare study counts →</a>` : "";
}

function studyName(o) {
  return cleanLabel(o.id.replace(/^obs-[^-]+-/, "").replace(/(\d{4})-\d+$/, " $1"));
}

function countLabel(n) {
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function countOrigin(o) {
  return o.comparison.origin === "donor_table" ? "Calculated from donor rows" : "Reported mean";
}

function spreadLabel(o) {
  const s = o.stats;
  if (o.comparison.disputed) return `Disputed SD ${countLabel(s.sd)}`;
  if (s.sd != null) return `SD ${countLabel(s.sd)}`;
  if (s.sem != null) return `SEM ${countLabel(s.sem)}`;
  return s.unclassified_spread == null ? "Spread unavailable" : `± ${countLabel(s.unclassified_spread)} · type unclear`;
}

function sideLabel(o) {
  return { left: "Left", right: "Right", both: "Both sides combined", one_side: "One side",
    per_side: "Per side", unspecified: "Side unresolved" }[o.comparison.side];
}

function cellLabel(o) {
  const marker = { th_positive: "TH-positive", pigmented: "Pigmented", mid_large: "All mid-sized and large" }[o.comparison.target];
  return marker + (o.comparison.territory === "lc_and_subcoeruleus" ? " · LC + subcoeruleus" : " · LC as defined by authors");
}

function renderComparison(m) {
  const { side, cells } = STATE.views.clouds;
  const studies = m.observations.filter(o => (side === "all" || o.laterality === side) &&
    (cells === "all" || o.comparison.target === cells));
  const sources = new Set(m.observations.map(r => r.id));
  const question = ATLAS.research_questions.find(q => q.review && q.sources.some(s => sources.has(s.target)));
  document.getElementById("comparison-intro").innerHTML = `
    ${question ? `<nav class="questions" aria-label="Count review"><strong>Research</strong> ${questionLink(question)}</nav>
      <p>${esc(question.review.answer)}</p>` : ""}
    <p class="card-sub">${esc(m.pooling_note)} SD describes variation between donors. SEM describes uncertainty in the mean.</p>`;
  const wrap = document.getElementById("comparison-rows");
  const counter = document.getElementById("comparison-status");
  counter.textContent = `Showing ${studies.length} of ${m.observations.length} reports. ${studies.length ? "Some reports may share donors." : "Reset the filters to see other studies."}`;
  wrap.replaceChildren();
  for (const [basis, label] of [["unilateral", "One side or per side"], ["bilateral", "Both sides combined"], ["unstated", "Side unresolved"]]) {
    const rows = studies.filter(o => o.laterality === basis);
    if (!rows.length) continue;
    rows.sort((a, b) => a.comparison.target.localeCompare(b.comparison.target) || a.ref.year - b.ref.year);
    wrap.insertAdjacentHTML("beforeend", `<h4>${label}</h4>${rows.map(o => `
      <article class="count-study" data-study="${esc(o.id)}">
        <div><button class="row-inspect-btn" type="button" data-inspect="${esc(o.id)}">${esc(studyName(o))} ↗</button>
          <small>${esc(cleanLabel(o.read_depth))} · ${o.stats.n} donors</small></div>
        <div><strong>${esc(sideLabel(o))}</strong><small>${esc(cellLabel(o))}</small></div>
        <div class="num"><strong>${countLabel(o.stats.mean)}</strong> neurons<small>${esc(spreadLabel(o))} · ${esc(countOrigin(o))}</small></div>
        <p>${o.comparison.overlap ? `<span class="pill pill-warn">${esc(cleanLabel(o.comparison.overlap))} overlap</span> ` : ""}${esc(o.exclude_reason)}</p>
      </article>`).join("")}`);
  }
  bindInspectButtons(wrap);
}

function renderCloudsSidebar() {
  const wrap = document.getElementById("clouds-list");
  const compact = document.getElementById("clouds-quantity");
  if (!compact.options.length) {
    compact.replaceChildren(...ATLAS.value_clouds.map(c =>
      new Option(cleanLabel(c.measures.replace(/^human\./, "").replaceAll(".", " — ")), c.measures)));
    compact.addEventListener("change", () => dispatch({ type: "cloud", measure: compact.value }));
  }
  compact.value = STATE.views.clouds.cloud;
  wrap.innerHTML = ATLAS.value_clouds
    .map((c) => {
      const pretty = cleanLabel(c.measures.replace(/^human\./, "").replaceAll(".", " — "));
      const meta = (c.comparison_only || c.overlap_warning) ? `${c.n_observations} reports · Compare separately` : c.n_pooled ? `${c.n_pooled}/${c.n_observations} included · ${Object.keys(c.by_method || {}).length} method(s)` : `0/${c.n_observations} poolable`;
      return `<button type="button" class="cloud-btn" data-measure="${esc(c.measures)}" aria-current="${c.measures === STATE.views.clouds.cloud ? "true" : "false"}">
        <span class="cloud-btn-title">${esc(pretty)}</span>
        <span class="cloud-btn-meta">${esc(meta)}</span>
      </button>`;
    })
    .join("");
  wrap.querySelectorAll(".cloud-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      dispatch({ type: "cloud", measure: btn.dataset.measure });
      // Only a sidebar choice can put the new warning above the viewport.
      const stage = document.querySelector(".clouds-stage");
      if (stage.getBoundingClientRect().top < document.querySelector(".site-header").getBoundingClientRect().bottom) {
        stage.scrollIntoView({ block: "start" });
      }
      // The selected button may now be below the fold. Keep keyboard focus in view.
      const current = wrap.querySelector('[aria-current="true"]');
      if (current.getBoundingClientRect().bottom <= window.innerHeight) {
        current.focus({ preventScroll: true });
      } else {
        const heading = stage.querySelector("#cloud-header h3");
        heading.tabIndex = -1;
        if (!document.getElementById("cloud-caveat").hidden) heading.setAttribute("aria-describedby", "cloud-caveat");
        heading.focus({ preventScroll: true });
      }
    });
  });
}

function predictiveCloud(estimate, cloud = estimate?.person_cloud) {
  // Check each method separately, even if a legacy bundle supplies a single-study prediction.
  return Number.isInteger(estimate?.k) && estimate.k >= 5 && cloud?.quantile_df === estimate.k - 2
    && Number.isFinite(cloud.mu_log) && cloud.sigma_total_log > 0 ? cloud : null;
}

function renderSelectedCloud(candidateVal = null, probeError = null) {
  const m = ATLAS.value_clouds.find((c) => c.measures === STATE.views.clouds.cloud);
  if (!m) return;

  const pretty = cleanLabel(m.measures.replace(/^human\./, "").replaceAll(".", " — "));
  const comparing = Boolean(m.comparison_only);
  document.getElementById("cloud-model").hidden = comparing;
  document.getElementById("cloud-comparison").hidden = !comparing;
  if (comparing) {
    document.getElementById("cloud-caveat").hidden = true;
    document.getElementById("cloud-header").innerHTML = `<h3>${esc(pretty)}</h3><span class="pill pill-neutral">Study comparison</span>`;
    renderComparison(m);
    return;
  }
  const withheld = Boolean(m.overlap_warning);
  const methods = withheld
    ? [...new Set(m.comparison_studies.map(r => r.method_class))].sort().map(k => [k, {}])
    : Object.entries(m.by_method || {});
  const i2Pills = methods.length > 1
    ? methods
        .filter(([, sub]) => sub && sub.k >= 2 && sub.i2_percent !== undefined)
        .map(([mc, sub]) => `<span class="pill pill-neutral num">${esc(cleanLabel(mc))} I&sup2; = ${esc(sub.i2_percent)}%</span>`)
        .join(" ")
    : (m.n_pooled >= 2 && m.overall?.i2_percent !== undefined
        ? `<span class="pill pill-neutral num">I&sup2; = ${esc(m.overall.i2_percent)}%</span>`
        : "");
  document.getElementById("cloud-header").innerHTML = `
    <div>
      <h3>${esc(pretty)}</h3>
      <span class="mono" style="font-size:0.8rem;color:var(--ink-muted);">${esc(m.measures)} &middot; ${esc(m.generated_by)}</span>
    </div>
    <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
      ${m.laterality ? `<span class="pill pill-purple">${esc(cleanLabel(m.laterality))}</span>` : ""}
      <span class="pill pill-accent">${esc(m.n_pooled)} / ${esc(m.n_observations)} observations included</span>
      ${i2Pills}
    </div>`;

  const caveats = [];
  if (m.overall?.warning) caveats.push("Counting methods differ. Compare study estimates by method.");
  if (m.laterality_warning) caveats.push(`Laterality note: ${m.laterality_warning}`);
  if (m.pooling_note || m.prediction_note) caveats.push(m.pooling_note || m.prediction_note);
  else if (m.n_pooled === 0) caveats.push("No observations met the pooling criteria. See the exclusion reasons below.");
  if (m.n_pooled === 1) caveats.push(m.sample_cloud?.description || "One study cannot establish between-study variation.");
  if (m.overlap_warning) {
    for (const [k, msg] of Object.entries(m.overlap_warning)) caveats.push(`Possible cohort overlap (${k}): ${msg}`);
  }
  const cavEl = document.getElementById("cloud-caveat");
  if (caveats.length) {
    cavEl.hidden = false;
    cavEl.innerHTML = `<strong>Methodological caveats:</strong> ${caveats.map(esc).join(" · ")}`;
  } else {
    cavEl.hidden = true;
  }

  const predictions = methods.filter(([, sub]) => predictiveCloud(sub));
  const canPlace = predictions.length > 0;
  for (const id of ["cloud-probe-input", "cloud-probe-btn", "cloud-probe-clear"]) {
    document.getElementById(id).disabled = !canPlace;
  }
  document.getElementById("candidate-privacy").textContent = canPlace
    ? "Changing quantities clears your candidate. Shared links omit it. The exported density chart includes the plotted value."
    : "To compute centiles, a counting method needs at least five independent studies and an eligible prediction model.";
  const probeBox = document.getElementById("cloud-probe-result");
  const probeCentiles = [];
  probeBox.hidden = true;
  probeBox.replaceChildren();
  if (!canPlace) {
    candidateVal = null;
  } else if (probeError) {
    probeBox.hidden = false;
    probeBox.innerHTML = `<strong>Invalid candidate:</strong> ${esc(probeError)}`;
  } else if (candidateVal !== null && Number.isFinite(candidateVal) && candidateVal > 0) {
    const lines = predictions.map(([mc, { person_cloud: cloud }]) => {
      const z = (Math.log(candidateVal) - cloud.mu_log) / cloud.sigma_total_log;
      const rounded = (tCdf(z, cloud.quantile_df) * 100).toFixed(1);
      const pct = rounded === "100.0" ? ">P99.9" : rounded === "0.0" ? "<P0.1" : `P${rounded}`;
      probeCentiles.push({ mc, pct });
      return `<strong>${esc(cleanLabel(mc))}</strong> · <strong>${esc(pct)}</strong> (t = ${esc(Number(z.toFixed(2)).toFixed(2))}, df = ${esc(cloud.quantile_df)}, median ${esc(fmtNum(cloud.median))})`;
    });
    probeBox.hidden = false;
    probeBox.innerHTML = `Candidate value <strong class="num">${esc(fmtNum(candidateVal))}</strong> (${esc(cleanLabel(m.laterality || "unstated"))}) · predictions by method<br>${lines.join("<br>")}`;
  }

  // Single studies show fitted sample spread on the log scale. Only predictive curves use t.
  const densEl = document.getElementById("cloud-density-svg");
  const density = (z, df) => df ? tPdf(z, df) : Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  const cloudCurves = methods.flatMap(([mc, sub], i) => {
    const curve = sub.k === 1 ? sub.sample_cloud : predictiveCloud(sub);
    if (!curve) return [];
    const df = sub.k === 1 ? null : curve.quantile_df;
    const q50 = df ? tQuantile(0.75, df) : 0.674489750196;
    const { mu_log: mu, sigma_total_log: sigma, median, interval95: iv95 } = curve;
    const study = sub.k === 1 && m.studies?.find(s => s.method_class === mc);
    const centile = probeCentiles.find(p => p.mc === mc);
    const label = `${df ? "Predicted" : "Fitted"} median ${fmtNum(median)}`
      + (centile ? ` · Candidate ${centile.pct}` : "")
      + (study ? ` · Observed mean ${fmtNum(study.mean)}` : "");
    const model = df ? `Individual prediction (Student t, ${df} df)` : "Lognormal fit to one study · Within-study intervals";
    const iqrLog = [mu - q50 * sigma, mu + q50 * sigma];
    const intervals = `Central 95% ${iv95.map(fmtNum).join("–")} · Central 50% ${iqrLog.map(Math.exp).map(fmtNum).join("–")}`;
    return [{
      key: mc,
      name: cleanLabel(mc), label, model, intervals,
      mu, sigma, df, iqrLog,
      iv95Log: iv95.map(Math.log),
      color: METHOD_PALETTE[i % METHOD_PALETTE.length],
    }];
  });

  if (!cloudCurves.length) {
    densEl.innerHTML = `<p style="color:var(--ink-muted);padding:1rem 0;">${esc(m.pooling_note || m.prediction_note || "No individual model available. See the observations below.")}</p>`;
  } else {
    const studies = m.studies || [];
    let minL = Math.min(...cloudCurves.map((c) => Math.min(c.iv95Log[0] - 0.18 * c.sigma, c.mu - 3.1 * c.sigma)));
    let maxL = Math.max(...cloudCurves.map((c) => Math.max(c.iv95Log[1] + 0.18 * c.sigma, c.mu + 3.1 * c.sigma)));
    for (const s of studies) {
      if (s.mean > 0) {
        minL = Math.min(minL, Math.log(s.mean) - 0.15);
        maxL = Math.max(maxL, Math.log(s.mean) + 0.15);
      }
    }
    if (candidateVal && candidateVal > 0) {
      minL = Math.min(minL, Math.log(candidateVal) - 0.25);
      maxL = Math.max(maxL, Math.log(candidateVal) + 0.25);
    }

    const railH = cloudCurves.length * 16 + 14;
    // Reserve a row per method so nearby peaks and candidate labels cannot obscure the fit.
    const W = 740, padL = 44, padR = 40, padT = 44 * cloudCurves.length + (candidateVal ? 32 : 0), padB = 46 + railH;
    const plotW = W - padL - padR, plotH = 186;
    const H = padT + plotH + padB;
    const xs = (lx) => padL + ((lx - minL) / Math.max(1e-6, maxL - minL)) * plotW;

    const samples = 180;
    let maxPdf = 0;
    const curvePts = cloudCurves.map((c) => {
      const pts = [];
      for (let i = 0; i <= samples; i++) {
        const lx = minL + (i / samples) * (maxL - minL);
        const z = (lx - c.mu) / c.sigma;
        const pdf = density(z, c.df) / c.sigma;
        if (pdf > maxPdf) maxPdf = pdf;
        pts.push([lx, pdf]);
      }
      return { ...c, pts };
    });

    const ys = (pdf) => padT + plotH - (pdf / (maxPdf * 1.15)) * plotH;
    const ticks = niceLogTicks(minL, maxL);
    const tickEls = ticks.map((tk) => {
      const tx = xs(tk.log);
      return `<line x1="${tx.toFixed(1)}" y1="${padT}" x2="${tx.toFixed(1)}" y2="${padT + plotH}" stroke="var(--border)" stroke-dasharray="2 4"/>
        <text x="${tx.toFixed(1)}" y="${H - 26}" class="density-tick" text-anchor="middle" font-size="13" fill="var(--ink-muted)">${esc(fmtNum(tk.val))}</text>`;
    });

    const paths = curvePts.map((c, idx) => {
      const fullLine = c.pts.map(([lx, pdf], i) => `${i === 0 ? "M" : "L"} ${xs(lx).toFixed(1)} ${ys(pdf).toFixed(1)}`).join(" ");
      const fullArea = `${fullLine} L ${xs(maxL).toFixed(1)} ${padT + plotH} L ${xs(minL).toFixed(1)} ${padT + plotH} Z`;
      // Shade the central 95% of the fitted curve.
      const innerPts = c.pts.filter(([lx]) => lx >= c.iv95Log[0] && lx <= c.iv95Log[1]);
      let innerArea = "";
      if (innerPts.length >= 2) {
        const l0 = innerPts[0][0], l1 = innerPts[innerPts.length - 1][0];
        const innerLine = innerPts.map(([lx, pdf], i) => `${i === 0 ? "M" : "L"} ${xs(lx).toFixed(1)} ${ys(pdf).toFixed(1)}`).join(" ");
        innerArea = `<path d="${innerLine} L ${xs(l1).toFixed(1)} ${padT + plotH} L ${xs(l0).toFixed(1)} ${padT + plotH} Z" fill="${c.color}" fill-opacity="0.22"/>`;
      }
      // A single shaded tail would be ambiguous with multiple predictions.
      let tailArea = "";
      if (probeCentiles.length === 1 && c.key === probeCentiles[0].mc) {
        const lc = Math.log(candidateVal);
        const tailPts = c.pts.filter(([lx]) => lx <= lc);
        if (tailPts.length >= 2) {
          const tLine = tailPts.map(([lx, pdf], i) => `${i === 0 ? "M" : "L"} ${xs(lx).toFixed(1)} ${ys(pdf).toFixed(1)}`).join(" ");
          tailArea = `<path d="${tLine} L ${xs(lc).toFixed(1)} ${padT + plotH} L ${xs(minL).toFixed(1)} ${padT + plotH} Z" fill="var(--danger)" fill-opacity="0.14"/>`;
        }
      }
      const mx = xs(c.mu);
      const peakY = ys(density(0, c.df) / c.sigma);
      const lblY = 16 + idx * 44;

      // ggdist-style baseline interval rail (95% whisker + 50% IQR thick bar + median dot)
      const ry = padT + plotH + 14 + idx * 16;
      const x95a = Math.max(padL, xs(c.iv95Log[0])), x95b = Math.min(W - padR, xs(c.iv95Log[1]));
      const x50a = Math.max(padL, xs(c.iqrLog[0])), x50b = Math.min(W - padR, xs(c.iqrLog[1]));
      const rail = `<g>
        <line x1="${x95a.toFixed(1)}" y1="${ry}" x2="${x95b.toFixed(1)}" y2="${ry}" stroke="${c.color}" stroke-width="1.8" stroke-linecap="round"/>
        <line x1="${x50a.toFixed(1)}" y1="${ry}" x2="${x50b.toFixed(1)}" y2="${ry}" stroke="${c.color}" stroke-width="5.2" stroke-linecap="round"/>
        <circle cx="${mx.toFixed(1)}" cy="${ry}" r="3.6" fill="var(--surface)" stroke="${c.color}" stroke-width="2"/>
      </g>`;

      return `<path d="${fullArea}" fill="${c.color}" fill-opacity="0.08"/>
        ${innerArea}
        ${tailArea}
        <path d="${fullLine}" fill="none" stroke="${c.color}" stroke-width="2.2"/>
        <line x1="${mx.toFixed(1)}" y1="${peakY.toFixed(1)}" x2="${mx.toFixed(1)}" y2="${padT + plotH}" stroke="${c.color}" stroke-dasharray="3 3" stroke-width="1.15" opacity="0.75"/>
        <g class="density-caption" text-anchor="middle" fill="${c.color}">
          <text x="${W / 2}" y="${lblY}" font-size="15" font-weight="700">${esc(c.name)} · ${esc(c.label)}</text>
          <text x="${W / 2}" y="${lblY + 18}" font-size="13">${esc(c.model)} · ${esc(c.intervals)}</text>
        </g>
        ${rail}`;
    });

    // Empirical study observation rug ticks along baseline
    const methodIdx = new Map(methods.map(([mc], i) => [mc, i]));
    const rugEls = studies.map((s) => {
      if (!s.mean || s.mean <= 0) return "";
      const sx = xs(Math.log(s.mean));
      const col = METHOD_PALETTE[(methodIdx.get(s.method_class) ?? 0) % METHOD_PALETTE.length];
      const lbl = s.obs.replace(/^obs-[^-]+-/, "");
      return `<g class="rug-dot">
        <line x1="${sx.toFixed(1)}" y1="${padT + plotH - 7}" x2="${sx.toFixed(1)}" y2="${padT + plotH + 2}" stroke="${col}" stroke-width="1.8"/>
        <circle cx="${sx.toFixed(1)}" cy="${padT + plotH}" r="3.2" fill="${col}"><title>${esc(lbl)}: mean ${esc(fmtNum(s.mean))} (n=${esc(s.n)}, ${esc(cleanLabel(s.method_class))})</title></circle>
      </g>`;
    });

    let probeLine = "", probeText = "";
    if (candidateVal && candidateVal > 0) {
      const px = xs(Math.log(candidateVal));
      probeText = `Candidate ${fmtNum(candidateVal)}`;
      probeLine = `<line x1="${px.toFixed(1)}" y1="${padT - 8}" x2="${px.toFixed(1)}" y2="${padT + plotH + railH - 6}" stroke="var(--danger)" stroke-width="2.2"/>
        <text x="${W / 2}" y="${padT - 15}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--danger)">${esc(probeText)}</text>`;
    }

    const key = `${cleanLabel(m.unit)} (log scale) · Filled dots = observed means · Open dots = model medians · Bars = central 95% and 50%`;
    const description = cloudCurves.map(c => `${c.name} · ${c.label}. ${c.model}. ${c.intervals}.`).join(" ");
    const legendHtml = cloudCurves.map(c => `<div class="legend-item">
      <span class="legend-swatch" style="background:${c.color};"></span>
      <span><strong>${esc(c.name)}</strong> · ${esc(c.label)}<br>${esc(c.model)} · ${esc(c.intervals)}</span>
    </div>`).join("");

    densEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(pretty)} · Distributions by counting method" aria-describedby="density-description">
      <desc id="density-description">${esc(description)} ${esc(key)}. ${esc(probeText)}</desc>
      ${tickEls.join("")}
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--border-strong)" stroke-width="1.2"/>
      ${paths.join("")}
      ${rugEls.join("")}
      ${probeLine}
      <text class="density-caption" x="${W / 2}" y="${H - 5}" text-anchor="middle" font-size="12" fill="var(--ink-muted)">${esc(key)}</text>
    </svg><div class="density-legend" aria-hidden="true">${legendHtml}<div>${esc(key)}</div></div>`;
  }

  // Forest plot grouped by method. Only eligible summaries get diamonds.
  const forestEl = document.getElementById("cloud-forest-svg");
  const studies = withheld ? m.comparison_studies : (m.studies || []);
  if (!studies.length) {
    forestEl.innerHTML = `<p style="color:var(--ink-muted);">No weighted studies in pool.</p>`;
  } else {
    const methodKeys = methods.map(([name]) => name);
    const methodColor = (mc) => METHOD_PALETTE[Math.max(0, methodKeys.indexOf(mc)) % METHOD_PALETTE.length];

    // Group studies strictly by method_class (Cochrane subgroup order) and match pool_values.py Friedrich v_log = CV^2 / n + t_{n-1} CIs
    const orderedStudies = [...studies].sort((a, b) => {
      const ia = methodKeys.indexOf(a.method_class);
      const ib = methodKeys.indexOf(b.method_class);
      return (ia - ib) || String(a.obs).localeCompare(String(b.obs));
    });

    const studyRows = orderedStudies.map((s) => {
      const sub = (m.by_method || {})[s.method_class] || m.overall || {};
      const tau2 = Math.pow(sub.tau_between_study_log || 0, 2);
      const cv = s.sd / Math.max(1e-9, s.mean);
      const vLog = (cv * cv) / Math.max(1, s.n);
      const seLog = Math.sqrt(vLog);
      const tCrit = tQuantile(0.975, Math.max(1, (s.n || 2) - 1));
      const ivW = 1 / Math.max(1e-9, vLog + tau2);
      const lo = Math.exp(Math.log(s.mean) - tCrit * seLog);
      const hi = Math.exp(Math.log(s.mean) + tCrit * seLog);
      return {
        label: s.obs.replace(/^obs-[^-]+-/, ""),
        method: s.method_class,
        mean: s.mean,
        lo,
        hi,
        n: s.n,
        ivW,
      };
    });
    const stratumTotalW = new Map();
    for (const r of studyRows) {
      stratumTotalW.set(r.method, (stratumTotalW.get(r.method) || 0) + r.ivW);
    }
    studyRows.forEach((r) => { r.wtPct = (r.ivW / (stratumTotalW.get(r.method) || 1)) * 100; });

    // Keep the method visible even at k=1. Its sole study already plots the
    // mean. An open dot elsewhere in this view denotes a model median.
    const displayRows = [];
    const summaryRows = [];
    for (const [mc, sub] of methods) {
      const grp = studyRows.filter(r => r.method === mc);
      if (!grp.length) continue;
      const ci = sub?.mean_ci95_hksj || sub?.mean_ci95_wald;
      const hasPool = !withheld && grp.length >= 2 && sub?.k === grp.length
        && sub.geometric_mean_of_study_means > 0 && ci?.length === 2;
      displayRows.push({ kind: "header", method: mc, label: cleanLabel(mc), k: grp.length });
      for (const r of grp) displayRows.push({ kind: "study", ...r, hasPool });
      if (!hasPool) continue;
      const summary = {
        kind: "summary", label: "Geometric mean", method: mc,
        mean: sub.geometric_mean_of_study_means, lo: ci[0], hi: ci[1],
        interval: sub.mean_ci95_hksj ? "HKSJ" : "Wald",
        pi: sub.k >= 5 ? sub.new_study_mean_pi95 : null,
      };
      summaryRows.push(summary);
      displayRows.push(summary);
    }

    const allVals = [
      ...studyRows.flatMap((r) => [r.lo, r.hi]),
      ...summaryRows.flatMap((r) => [r.mean, r.lo, r.hi, ...(r.pi || [])]),
    ].filter((v) => Number.isFinite(v) && v > 0);
    const minL = Math.log(Math.min(...allVals)) - 0.14;
    const maxL = Math.log(Math.max(...allVals)) + 0.14;

    // The SVG travels without the model drawer. Describe the estimates actually drawn.
    const pooled = summaryRows.length > 0;
    const poolingNote = withheld ? "Pooling withheld because study samples may overlap."
      : pooled ? "Diamonds show pooled estimates and 95% confidence intervals by method."
      : studyRows.length === 1 ? "One included study. No pooled estimate."
      : "No pooled estimate within any method.";
    const studyNote = "Squares show study means. Bars show approximate 95% confidence intervals for the means.";
    const W = 580, padL = 168, padR = 128, padT = 24, padB = 34;
    const rowHeight = (row) => (row.kind === "header" ? 20 : 29);
    let curY = padT;
    const placedRows = displayRows.map((row) => {
      const h = rowHeight(row);
      const y = curY + h / 2;
      curY += h;
      return { ...row, y, h };
    });
    const H = curY + padB;
    const xs = (val) => padL + ((Math.log(Math.max(1e-9, val)) - minL) / Math.max(1e-6, maxL - minL)) * (W - padL - padR);

    const fTicks = niceLogTicks(minL, maxL).slice(0, 5);
    const tickSvg = fTicks.map((tk) => {
      const x = xs(tk.val);
      return `<line x1="${x.toFixed(1)}" y1="${padT - 4}" x2="${x.toFixed(1)}" y2="${H - padB}" stroke="var(--border)" stroke-dasharray="2 3"/>
        <text x="${x.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="var(--ink-muted)">${esc(fmtNum(tk.val))}</text>`;
    });

    // Reference line ONLY for single-method pools with k >= 2 (never draw an unlabelled mixed-method reference line)
    let refLine = "";
    if (methods.length === 1 && pooled) {
      const rx = xs(summaryRows[0].mean);
      refLine = `<line x1="${rx.toFixed(1)}" y1="${padT - 4}" x2="${rx.toFixed(1)}" y2="${H - padB}" stroke="var(--ink-muted)" stroke-dasharray="4 3" stroke-width="1.1" opacity="0.65"/>`;
    }

    const colHeaders = `<text x="${padL - 8}" y="14" text-anchor="end" font-size="9.5" font-weight="700" fill="var(--ink-muted)">PRIMARY STUDY</text>
      <text x="${W - 64}" y="14" text-anchor="end" font-size="9.5" font-weight="700" fill="var(--ink-muted)">MEAN (n)</text>
      <text x="${W - 8}" y="14" text-anchor="end" font-size="9.5" font-weight="700" fill="var(--ink-muted)">${pooled ? "WT" : ""}</text>`;

    const bodySvg = placedRows.map((r) => {
      const col = methodColor(r.method);
      if (r.kind === "header") {
        return `<line x1="8" y1="${(r.y - 8).toFixed(1)}" x2="${W - 8}" y2="${(r.y - 8).toFixed(1)}" stroke="var(--border)" stroke-width="0.9"/>
          <text x="10" y="${(r.y + 4).toFixed(1)}" font-size="9.5" font-weight="700" fill="${col}" style="text-transform:uppercase;letter-spacing:0.05em;">${esc(r.label)} (k=${esc(r.k)})</text>`;
      }
      if (r.kind === "study") {
        const lbl = r.label.length > 22 ? r.label.slice(0, 20) + "…" : r.label;
        const sz = !r.hasPool ? 6 : Math.max(4.5, Math.min(10.5, 4 + Math.sqrt(r.wtPct) * 0.85));
        const cx = xs(r.mean);
        return `<text x="${padL - 8}" y="${(r.y + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="var(--ink)">${esc(lbl)}</text>
          <line x1="${xs(r.lo).toFixed(1)}" y1="${r.y.toFixed(1)}" x2="${xs(r.hi).toFixed(1)}" y2="${r.y.toFixed(1)}" stroke="${col}" stroke-width="1.8"/>
          <rect x="${(cx - sz / 2).toFixed(1)}" y="${(r.y - sz / 2).toFixed(1)}" width="${sz.toFixed(1)}" height="${sz.toFixed(1)}" rx="1" fill="${col}"><title>${esc(r.label)}: ${esc(fmtNum(r.mean))} [95% t-CI ${esc(fmtNum(r.lo))}–${esc(fmtNum(r.hi))}], n=${esc(r.n)}${!r.hasPool ? "" : ", wt=" + r.wtPct.toFixed(1) + "%"}</title></rect>
          <text x="${W - 64}" y="${(r.y + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--ink)" style="font-variant-numeric:tabular-nums;">${esc(fmtNum(r.mean))} (${esc(r.n)})</text>
          <text x="${W - 8}" y="${(r.y + 3.5).toFixed(1)}" text-anchor="end" font-size="9.8" fill="var(--ink-muted)" style="font-variant-numeric:tabular-nums;">${!r.hasPool ? "" : r.wtPct.toFixed(0) + "%"}</text>`;
      }
      const xm = xs(r.mean);
      const topRule = `<line x1="${padL - 8}" y1="${(r.y - r.h / 2 + 1).toFixed(1)}" x2="${W - 8}" y2="${(r.y - r.h / 2 + 1).toFixed(1)}" stroke="var(--border)" stroke-dasharray="2 2"/>`;
      const xlo = Math.min(xm - 3.5, xs(r.lo));
      const xhi = Math.max(xm + 3.5, xs(r.hi));
      const diamond = `<polygon points="${xlo.toFixed(1)},${r.y.toFixed(1)} ${xm.toFixed(1)},${(r.y - 6).toFixed(1)} ${xhi.toFixed(1)},${r.y.toFixed(1)} ${xm.toFixed(1)},${(r.y + 6).toFixed(1)}" fill="${col}" fill-opacity="0.28" stroke="${col}" stroke-width="1.8"><title>${esc(r.label)}: ${esc(fmtNum(r.mean))} [95% CI ${esc(fmtNum(r.lo))}–${esc(fmtNum(r.hi))}]${r.pi ? `; 95% PI ${esc(fmtNum(r.pi[0]))}–${esc(fmtNum(r.pi[1]))}` : ""}</title></polygon>`;
      const piBar = r.pi
        ? `<line x1="${xs(r.pi[0]).toFixed(1)}" y1="${r.y.toFixed(1)}" x2="${xs(r.pi[1]).toFixed(1)}" y2="${r.y.toFixed(1)}" stroke="${col}" stroke-width="1.4" stroke-dasharray="3 2.5"/>`
        : "";
      return `${topRule}
        <text x="${padL - 8}" y="${(r.y + 3.5).toFixed(1)}" text-anchor="end" font-size="10.2" font-weight="700" fill="${col}">${esc(r.label)}</text>
        ${piBar}${diamond}
        <text x="${W - 64}" y="${(r.y + 3.5).toFixed(1)}" text-anchor="end" font-size="10" font-weight="700" fill="${col}" style="font-variant-numeric:tabular-nums;">${esc(fmtNum(r.mean))}</text>
        <text x="${W - 8}" y="${(r.y + 3.5).toFixed(1)}" text-anchor="end" font-size="9.2" fill="var(--ink-muted)">${r.pi ? "CI+PI" : r.interval}</text>`;
    });

    forestEl.innerHTML = `<svg viewBox="0 0 ${W} ${H + 32}" role="img" aria-label="Study means and intervals grouped by method. ${esc(studyNote)} ${esc(poolingNote)}">
      ${colHeaders}
      ${tickSvg.join("")}
      ${refLine}
      ${bodySvg.join("")}
      <text x="8" y="${H + 7}" font-size="10.5" fill="var(--ink-muted)">${esc(studyNote)}</text>
      <text x="8" y="${H + 23}" font-size="10.5" fill="var(--ink)">${esc(poolingNote)}</text>
    </svg>`;
  }

  // 3. Separated Variance Decomposition (strictly per method stratum on multi-method clouds so mixed-method τ² is never displayed as biological spread)
  const varEl = document.getElementById("cloud-variance-box");
  const renderVarBars = (comps) => {
    const total = Object.values(comps).reduce((a, b) => a + b, 0) || 1;
    const bars = [
      ["Between-person (+ within-study error)", comps.between_person_incl_within_study_error, "var(--accent)"],
      ["Between-study heterogeneity (τ²)", comps.between_study, "var(--warn)"],
      ["Pooled mean estimation error (SE²)", comps.estimation, "var(--ok)"],
    ];
    return bars
      .map(([lbl, val, col]) => {
        const pct = ((val / total) * 100).toFixed(1);
        return `<div class="var-bar-row">
          <div class="var-bar-head"><span>${lbl}</span><strong class="num">${val.toFixed(5)} (${pct}%)</strong></div>
          <div class="var-track"><div class="var-fill" style="width:${pct}%;background:${col};"></div></div>
        </div>`;
      })
      .join("");
  };

  const methodVarBlocks = predictions.filter(([, sub]) => sub.person_cloud.components_log_variance);
  const overallPrediction = !withheld && predictiveCloud(m.overall, m.person_cloud);
  if (!methodVarBlocks.length && !overallPrediction?.components_log_variance) {
    varEl.innerHTML = `<p style="color:var(--ink-muted);">Individual variance model unavailable.</p>`;
  } else {
    const blocksHtml = methodVarBlocks.length
      ? methodVarBlocks.map(([mc, sub]) => {
          const col = METHOD_PALETTE[methods.findIndex(([name]) => name === mc) % METHOD_PALETTE.length];
          const metaTag = `k=${sub.k} · I²=${sub.i2_percent}%`;
          return `<div class="var-method-block">
            <div class="var-method-title"><span style="color:${col};">${esc(cleanLabel(mc))}</span><span class="pill pill-neutral num">${esc(metaTag)}</span></div>
            ${renderVarBars(sub.person_cloud.components_log_variance)}
          </div>`;
        }).join("")
      : renderVarBars(overallPrediction.components_log_variance);
    varEl.innerHTML = blocksHtml +
      (m.method_ratio_of_means
        ? `<p style="font-size:0.83rem;color:var(--ink-muted);margin-top:0.85rem;">Method ratio of means: ${Object.entries(m.method_ratio_of_means).map(([k, v]) => `<strong>${esc(k.replaceAll("_", " "))} = ${v}&times;</strong>`).join(", ")}</p>`
        : "");
  }

  document.getElementById("cloud-export-density").hidden = !densEl.querySelector("svg");
  document.getElementById("cloud-export-forest").hidden = !forestEl.querySelector("svg");

  // 4. Observations Table
  const obs = m.observations || [];
  const included = new Set((m.studies || []).map(s => s.obs));
  const excluded = new Map((m.listed_not_pooled || []).map(s => [s.obs, s.excluded]));
  const obsRefLink = (ref) => {
    if (!ref) return "";
    const doi = doiUrl(ref.doi);
    if (doi) return externalLink(doi, `${ref.year || ""} DOI`, "ref-link");
    const pmid = pubmedUrl(ref.pmid);
    if (pmid) return externalLink(pmid, `${ref.year || ""} PMID ${ref.pmid}`, "ref-link");
    return esc(ref.title || "");
  };
  document.getElementById("cloud-studies-table").innerHTML = `<div class="table-wrapper" tabindex="0" role="region" aria-label="Primary study observations">
    <table>
      <thead><tr><th>Observation</th><th>Status</th><th>Method</th><th>Mean / n</th><th>Depth &amp; Reference</th></tr></thead>
      <tbody>${obs.map((o) => `<tr>
        <th scope="row" class="mono" style="font-size:0.78rem;">${esc(o.id.replace(/^obs-[^-]+-/, ""))}</th>
        <td>${included.has(o.id)
          ? `<span class="pill pill-ok">${included.size === 1 ? "single study" : "pooled"}</span>`
          : `<span class="pill pill-neutral">excluded</span><div style="font-size:0.76rem;color:var(--ink-muted);margin-top:0.2rem;">${esc(excluded.get(o.id) || o.exclude_reason || "")}</div>`}</td>
        <td>${esc(cleanLabel(o.method_class || "unspecified"))}</td>
        <td class="num">${fmtNum(o.stats?.mean)}${o.stats?.n ? ` (n=${o.stats.n})` : ""}</td>
        <td style="font-size:0.8rem;">${esc((o.read_depth || "").replace("_", " "))} · ${obsRefLink(o.ref)}</td>
      </tr>`).join("")}</tbody>
    </table>
  </div>`;
}

/* ---------- VIEW 4: PATHWAY TRACER ---------- */
function setupTracer() {
  const srcSel = document.getElementById("tracer-source");
  const tgtSel = document.getElementById("tracer-target");
  const sortedNodes = [...ATLAS.nodes].sort((a, b) => cleanLabel(a.label).localeCompare(cleanLabel(b.label)));
  const opts = sortedNodes.map((n) => `<option value="${esc(n.id)}">${esc(cleanLabel(n.label))} (${esc(n.kind)})</option>`).join("");
  srcSel.innerHTML = opts;
  tgtSel.innerHTML = opts;

  const pWrap = document.getElementById("tracer-presets");
  ATLAS.trace_examples.forEach((example, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-subtle";
    btn.dataset.preset = i;
    btn.textContent = example.label;
    btn.addEventListener("click", () => dispatch({ type: "preset", example }));
    pWrap.append(btn);
  });
  document.getElementById("tracer-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    runBrowserTrace();
  });
}

function relayNotes(relays) {
  if (!relays.length || relays.every(r => r.status === "direction_unresolved")) return "";
  const name = r => esc(cleanLabel(NODES_BY_ID.get(r.via)?.label || r.via));
  const pending = relays.filter(r => r.status === "unassessed" || r.status === "derived");
  const summary = pending.length ? `Cell populations have yet to be compared at ${pending.map(name).join(", ")}. ` : "";
  const note = `<p class="path-note">${summary}This route does not establish that the same cells receive the input and carry the next signal.</p>`;
  function studyName(s) {
    const ref = ATLAS.references[s.ref];
    const author = ref.authors?.[0]?.replace(/ [A-Z]+$/, "");
    return `${esc(author ? author + (ref.authors.length > 1 ? " et al." : "") : s.ref)} · ${esc(ref.year || "n.d.")}`;
  }
  function study(label, s) {
    return `<div><strong>${label}</strong><p>${esc(s.sample)}</p>
      <button type="button" class="entity-chip" data-inspect="${esc(s.assertion)}">${studyName(s)} · ${esc(s.locator)}</button></div>`;
  }
  function related(review) {
    if (!review.related_studies?.length) return "";
    const buttons = review.related_studies.map(s => {
      const method = s.level === "projection_tracing" ? "Tracing" : "Slice response";
      const scope = { broader_region: " · broader input region", subregions: " · cortical subregions" }[s.scope] || "";
      return `<button type="button" class="entity-chip" data-inspect="${esc(s.assertion)}">${studyName(s)} · ${method}${scope} · T${esc(s.tier)}</button>`;
    });
    return `<div class="relay-related"><p><a href="#tab=systems&amp;system=${esc(review.via)}">Related studies</a> · Outside the route evidence and its filters. T1 checks reference identity only.</p>
      ${buttons.join(" ")}</div>`;
  }
  function scopeNote(row) {
    if (!row.study_only?.length) return "";
    const side = row.study_only.length === 2 ? "both connections" : `the ${esc(row.study_only[0])} connection`;
    return `<p class="study-limit">Study-specific anatomy on ${side}. This comparison cannot establish a shared cell or transfer to humans.</p>`;
  }
  function compare(r) {
    const rows = r.comparisons || [r.review];
    if (rows.length > 1) {
      // One row per reviewed pairing. Show each sampled population and reading link once.
      const distinct = (items, render) => [...new Map(items.map(x => [x.assertion, x])).values()].map(render).join("");
      const cells = (key, title) => distinct(rows.map(row => row[key]), item => study(title, item));
      const pointers = rows.flatMap(row => row.related_studies || []);
      const limits = rows.map(row => `<li><strong>${studyName(row.input)} → ${studyName(row.output)}</strong>
        ${scopeNote(row)}<p>${esc(row.limit)}</p></li>`).join("");
      return `<section class="relay-review">
        <h4>${name(r)} · ${rows.length} study pairings</h4>
        <p>Which cells carry the signal onward? The studies below have been compared. Individual continuity remains open.</p>
        <div class="relay-studies"><div>${cells("input", "Input study")}</div><div>${cells("output", "Output study")}</div></div>
        <details><summary>Check each pairing</summary><ul>${limits}</ul></details>
        ${related({ via: r.via, related_studies: [...new Map(pointers.map(p => [p.assertion, p])).values()] })}
      </section>`;
    }
    const { recipient, comparison, input, output, limit } = r.review;
    const target = esc(NODES_BY_ID.get(EDGES_BY_ID.get(r.outgoing).target).label);
    const finding = {
      response: `Input response in cells projecting to ${target}`,
      synapse: `Synapse on a cell projecting to ${target}`,
      unresolved: `Projection to ${target} unresolved`,
    }[recipient];
    const match = { compatible_class: "Compatible projection class", different_selection: "Different cell selection",
      unresolved: "Cell overlap unknown" }[comparison];
    return `<section class="relay-review" data-recipient="${recipient}" data-comparison="${comparison}">
      <h4>${name(r)} · cell comparison</h4>
      <p>${finding} · ${match}</p>
      ${scopeNote(r.review)}
      <div class="relay-studies">${study("Input study", input)}${study("Output study", output)}</div>
      <p>${esc(limit)}</p>
      ${related(r.review)}
    </section>`;
  }
  return relays.filter(r => r.status === "reviewed").map(compare).join("") + note;
}

function runBrowserTrace() {
  const view = STATE.views.tracer;
  const { src: source, tgt: target, species, hops, tier, mode } = view;
  const derived = species === "human-derived";
  const maxHops = Number(hops);
  const minTier = Number(tier);

  const scope = document.getElementById("tracer-scope");
  scope.disabled = !derived;
  scope.parentElement.hidden = scope.disabled;
  document.getElementById("tracer-mode-note").textContent = {
    any: "Choose T0 or T1 to include proposals. A structural step leaves direction open.",
    directed: "Each step requires a supported direction at T2 or higher. Human inferences also require equivalent mappings at both ends.",
    structural: "Each step requires a supported undirected observation at T2 or higher. Start and end specify the search order.",
  }[mode] + (derived ? " The applicability filter uses each displayed step." +
    (mode === "directed" ? "" : " " + STRUCTURE_FILTER)
    : species === "NCBITaxon:9606" ? " The human tag can refer to a molecule expressed in another species’ cells." : "");
  const out = document.getElementById("tracer-results");
  const { phase, found } = tracePaths(routeSteps(ATLAS, view), view);
  const notice = phase === "limited" ? "Search limit reached. Some routes remain unexplored."
    : phase === "capped" ? `Showing the first ${found.length} matches. Narrow the filters to explore other routes.` : "";
  out.dataset.phase = phase;
  document.getElementById("tracer-announcement").textContent = phase === "same"
    ? "Choose two different endpoints." : `${found.length} paths shown. ${notice}`;
  if (phase === "same") {
    out.innerHTML = `<div class="banner banner-info"><strong>Start and end are identical</strong> (${esc(cleanLabel(NODES_BY_ID.get(source)?.label || source))}). Select two distinct items to trace a pathway.</div>`;
    return;
  }

  if (phase === "limited" && !found.length) {
    out.innerHTML = `<div class="banner banner-warn">${notice} No matches so far. Try fewer steps.</div>`;
    return;
  }
  if (!found.length) {
    if (mode !== "structural" && ["all", "NCBITaxon:9606", "human-derived"].includes(species) &&
        RETINAL_PATH.slice(0, 2).includes(source) &&
        [...RETINAL_PATH.slice(2), "lateral_geniculate_nucleus", "primary_visual_cortex"].includes(target) &&
        EDGES_BY_ID.get(RIBBON)?.human_direction?.state === "held") {
      out.innerHTML = `<div class="banner banner-info retinal-hold">
        <strong>Where the human rod route stops</strong>
        <p>The proposed step from a rod bipolar cell to an AII amacrine cell is on hold at every tier.
        The published matrix groups cells by type. To trace this step, we need a release zone and the
        receiving membrane on the same identified cells. The contact remains an open question.</p>
        <button type="button" class="entity-chip" data-inspect="${RIBBON}">Inspect the source claim</button>
        <a class="experiment-link" href="#tab=research&amp;question=rq-rb-aii">What would settle it?</a>
        <a class="experiment-link" href="#tab=research&amp;question=rq-retina-cell-ids">Compare retinal contacts</a>
      </div>`;
      bindInspectButtons(out);
      return;
    }
    const route = mode === "directed" && tracePaths(routeSteps(ATLAS, { ...view, mode: "structural" }),
      view, { results: 1 }).found[0];
    const direct = route && route.hops.length === 1 && route.hops[0];
    // Explain a filtered direct association without counting it or broadening the requested species.
    const held = mode === "any" && !derived ? ATLAS.edges.filter(e => e.source === source && e.target === target &&
      (species === "all" || species === e.species) && relationScopeText(e)) : [];
    const reason = held.length ? held.map(e => `<p class="relation-hold"><strong>Relation held · ${esc(cleanLabel(e.relation))}</strong><br>
        ${esc(relationScopeText(e, true))}</p><button type="button" class="entity-chip" data-inspect="${esc(e.id)}">Inspect ${esc(speciesName(e.species))} record · source ${esc(e.verification.tier)} · association T${e.association_tier}</button>`).join("") : route
      ? `${direct ? `<p>A structural link at T${direct.tier} connects these endpoints. It cannot establish which way a signal travels.</p>
         <button type="button" class="entity-chip" data-inspect="${esc(direct.id)}">Inspect structural evidence</button>`
         : `<p>A chain of ${route.hops.length} structural links connects these endpoints under the same filters. The links cannot establish direction or a continuous relay.</p>`}
         <button type="button" class="btn btn-subtle" id="tracer-show-structure">Show structural links</button>`
      : " A route may still exist. Try broader filters.";
    out.innerHTML = `<div class="banner banner-info"><strong>No ${mode === "any" ? "" : mode + " "}paths found</strong>
      (minimum T${mode === "any" ? minTier : Math.max(2, minTier)}, up to ${maxHops} ${maxHops === 1 ? "step" : "steps"}).${reason}</div>`;
    bindInspectButtons(out);
    out.querySelector("#tracer-show-structure")?.addEventListener("click", () => {
      change("mode", "structural");
      document.getElementById("tracer-mode").focus();
    });
    return;
  }

  const rank = { contested: 0, unverified: 1, partial: 2, provisional: 3, supported: 4 };
  const weakest = p => p.hops.reduce((weak, h) => rank[h.status] < rank[weak] ? h.status : weak, "supported");
  const minTierFor = p => Math.min(...p.hops.map(h => h.tier));
  found.sort((a, b) => a.hops.length - b.hops.length || minTierFor(b) - minTierFor(a)
    || rank[weakest(b)] - rank[weakest(a)] || a.nodes.join().localeCompare(b.nodes.join()));
  const warning = notice ? `<div class="banner banner-info">${notice}</div>` : "";
  const direct = EDGES_BY_ID.get("e-primary_motor_cortex-functionally_connects_to-substantia_nigra_pars_reticulata-10090");
  const motor = !derived && direct && source === direct.source && target === direct.target
    && found.some(p => p.hops.every(h => h.row.species === direct.species) &&
      (p.nodes.includes("subthalamic_nucleus") || p.hops.length === 1));
  const comparison = motor ? `<aside class="banner banner-info" data-motor-comparison>
    <strong>Study context · separate from the filtered paths</strong>
    <p>Can one motor axon supply both the subthalamic nucleus (STN) and substantia nigra pars reticulata (SNr)?
    Compare the STN relay with the <button type="button" class="entity-chip" data-inspect="${esc(direct.id)}">one-step M1 → SNr study</button>.
    The classic direct pathway goes through the striatum.</p>
    <a href="#tab=research&amp;question=rq-motor-routes">Compare the cellular evidence</a>
  </aside>` : "";
  out.innerHTML = warning + comparison + found.map(({ nodes, hops }, idx) => {
    const p = { nodes, hops, ...routeEvidence(ATLAS, view, hops) };
    const status = weakest(p);
    const rodIndex = p.nodes.indexOf(RETINAL_PATH[0]);
    const retinal = rodIndex >= 0 && RETINAL_PATH.every((id, i) => p.nodes[rodIndex + i] === id);
    const scopeText = [...new Set(p.hops.map(h => derived ? scopeLabels(h.row, h).join(" · ")
      : directionLabel(h.human_direction) || speciesName(h.row.species)))].join(" · ");
    const limited = derived && p.hops.some(h => application(h.row, h).group !== "mapped");
    const undirected = p.hops.some(h => h.kind === "structural");
    const effectNote = p.mixedSpecies ? "Individual signs cannot predict an effect across species"
      : undirected ? "Direction unresolved along this route"
      : p.relays.length ? "Step signs alone cannot predict the outcome"
      : limited ? "Limited evidence for transfer to humans"
      : p.netSign === "indeterminate" ? "At least one effect lacks a definite sign"
      : p.hops[0].row.endpoint_review ? "Sign in the sampled cells" : "Sign on this record";
    const kinds = new Set(p.hops.map(h => h.kind));
    const route = kinds.size === 1 ? routeLabel({ kind: p.hops[0].kind, tier: minTierFor(p) }) : "Mixed route";
    const chain = p.nodes.map((nid, i) => {
      const nodeBtn = nodeChip(nid);
      const h = p.hops[i];
      if (!h) return nodeBtn;
      const sign = h.kind === "structural" ? "structure only" : h.sign || "sign unknown";
      const detail = combinedRegion(h.row, h) || relationScopeText(h.row) || directionLabel(h.human_direction) || (!derived ? cleanLabel(h.row.relation)
        : h.kind === "structural" && h.tier >= 2 ? "Human structure only" : application(h.row).label);
      const note = reviewNote(h.row.assertions);
      return `${nodeBtn} <button type="button" class="hop-pill" data-inspect="${esc(h.id)}" data-link-kind="${h.kind}">
        ${glyph(h.kind)} ${routeLabel(h)} T${h.tier}
        <small>${esc(detail)} · ${h.kind === "association" ? "Record source" : "Best source"} ${esc(h.sourceTier)}</small>
        ${note ? `<small>${esc(note)}</small>` : ""}
        ${h.passages.map(sites => `<small>via ${sites.map(n => esc(NODES_BY_ID.get(n).label)).join(" · ")}</small>`).join("")}
        ${h.methods.length ? `<small>${h.tier < 2 || h.kind === "association" ? "On record · " : "Citation labels · "}${esc(h.methods.map(cleanLabel).join(" · "))}</small>` : ""}
        <small>${esc(sign)}${h.species ? ` · ${esc(h.species)}` : ""}${h.transmitters?.length ? ` · ${esc(h.transmitters.map(cleanLabel).join(", "))}` : ""}</small>
      </button>`;
    }).join(" ");
    return `<article class="path-card" data-mixed-species="${p.mixedSpecies}">
      <h3>Path ${idx + 1} · ${p.hops.length} ${p.hops.length === 1 ? "step" : "steps"}</h3>
      <dl class="proof-grid">
        <div><dt>Connection evidence</dt><dd>${routePill(route, minTierFor(p))}<small>Lowest eligible tier across steps</small></dd></div>
        <div><dt>${derived ? "Human applicability by step" : p.relays.length ? "Weakest step and species" : "Species on record"}</dt><dd>${statusPill(status)}<small class="${limited ? "limited" : ""}">${esc(scopeText)}</small></dd></div>
        <div><dt>${p.relays.length ? "Net effect" : "Step sign"}</dt><dd>${p.netSign === "indeterminate" ? '<span class="pill pill-neutral">indeterminate</span>' : signPill(p.netSign)}
          <small>${effectNote}</small></dd></div>
      </dl>
      ${p.mixedSpecies || p.evidenceTaxa.length > 1 ? `<p class="banner banner-warn"><strong>Mixed species or taxonomic scopes.</strong>
        ${esc(speciesName(p.evidenceTaxa))}. ${derived
          ? "A human inference can draw on several source populations. This does not establish continuity or a net effect in humans."
          : "Different taxon labels can overlap. These records do not establish a continuous route in one species."}</p>` : ""}
      ${minTierFor(p) < 2 ? '<p class="banner banner-warn">At least one step lacks verified support for this route. Inspect each step before relying on this route.</p>' : ""}
      ${p.hops.length > 1 && p.hops.some(h => h.passages.length || h.kind === "proposal") ? '<p class="path-note">This route joins observations across studies. No single cell or sample was followed end to end.</p>' : ""}
      ${undirected
        ? '<p class="path-note">A structural step (●—●) leaves the direction of signalling unknown. The path does not establish that a signal passes through every stop.</p>' : ""}

      ${p.hops.some(h => h.id === "e-suprachiasmatic_nucleus-modulates-pineal_gland")
        ? '<p class="path-note">The clock-to-pineal modulation spans several relays. One displayed step does not mean one synapse.</p>' : ""}
      ${p.hops.some(h => h.target === "upper_thoracic_intermediolateral_column")
        ? '<p class="path-note">Rat regional tracing did not resolve direct contacts in the spinal cord. Joining these projections cannot establish a continuous chain of neurons.</p>' : ""}
      <div class="path-chain">${chain}</div>
      ${p.hops.map(h => projectionNote(h.human_direction)).join("")}
      ${relayNotes(p.relays)}
      ${p.hops.map(h => endpointNote(h.row, true)).join("")}
      ${retinal ? `<p class="path-note">The retinal steps connect cell types. A continuous chain of individual cells remains unconfirmed.
        <a class="experiment-link" href="#tab=research&amp;question=rq-retina-cell-ids">Review retinal contact evidence</a></p>` : ""}
      ${derived && !p.hops[0].human_direction ? `<div class="path-note">${p.hops.map(h => esc(selectedEvidence(h.row, h.kind))).join(" · ")}</div>` : ""}
    </article>`;
  }).join("");
  bindInspectButtons(out);
}

/* ---------- VIEW 5: EVIDENCE LEDGER ---------- */
function renderLedger() {
  const { page, filtered, totalPages } = ledgerView(ALL_ASSERTIONS, STATE.views.ledger);
  const contested = ALL_ASSERTIONS.filter((a) => a.status === "contested");
  const spot = document.getElementById("contested-spotlight");
  if (contested.length) {
    spot.hidden = false;
    spot.innerHTML = `<strong>Contested Assertions (${contested.length}):</strong> ` +
      contested.map((a) => `<button type="button" class="entity-chip is-contested" data-inspect="${esc(a.id)}">${esc(a.id)}</button> — ${esc(a.text)}`).join("<br>");
    bindInspectButtons(spot);
  }

  const start = (page - 1) * PAGE_SIZE;
  const slice = filtered.slice(start, start + PAGE_SIZE);

  document.getElementById("ledger-count-label").textContent = `Showing ${slice.length} of ${filtered.length.toLocaleString()} matching assertions (${ALL_ASSERTIONS.length.toLocaleString()} total)`;
  document.getElementById("ledger-page-label").textContent = `Page ${page} / ${totalPages}`;
  document.getElementById("ledger-prev").disabled = page <= 1;
  document.getElementById("ledger-next").disabled = page >= totalPages;

  const { q, status } = STATE.views.ledger;
  const hint = document.getElementById("ledger-scope");
  hint.hidden = !q.trim() || status === "all";
  hint.textContent = hint.hidden ? "" :
    `Filtering by the whole claim’s status (${cleanLabel(status)}). Choose All statuses to include claims with other verdicts for this search.`;
  // The ledger denominator and its filters apply only to assertions.
  const history = document.getElementById("ledger-investigations");
  const papers = investigationMatches(ATLAS, q);
  history.hidden = !papers.length && (!q.trim() || !!filtered.length);
  history.innerHTML = papers.length
    ? `<strong>Also in investigation history</strong> · Outside the assertion count and filters
       ${papers.map(({ question, reports }) => `<p>${questionLink(question)} ·
          ${question.investigation.milestones ? "Comparison sources" : "Additional reports"} ·
          ${reports.map(r => esc(r.label)).join(", ")}</p>`).join("")}`
    : history.hidden ? "" : "No matching assertions. The ledger does not list every paper the team has checked.";
  const tbody = document.getElementById("ledger-tbody");
  tbody.innerHTML = slice
    .map((a) => `<tr data-inspect="${esc(a.id)}">
      <th scope="row"><button type="button" class="row-inspect-btn" data-inspect="${esc(a.id)}"><code style="font-size:0.78rem;">${esc(a.id)}</code></button></th>
      <td>${claimText(a)}${ledgerCitations(a, ledgerQuery(STATE))}</td>
      <td>${statusPill(a.status)} ${tierPill(a.tier)} ${connectionGrade(EDGES_BY_ID.get(a._itemId))}${a.access_limited ? ` <span class="pill pill-warn">access-limited</span>` : ""}</td>
      <td>${evLevelPill(a.evidence_level)}<div class="review-summary">${esc(reviewSummary(a))}</div></td>
      <td>${esc(speciesName(a.species))} ${scopePill(a)}<div style="font-size:0.76rem;color:var(--ink-muted);">${esc(speciesBasis(a))}</div></td>
    </tr>`)
    .join("");
  bindInspectButtons(tbody);
}

/* ---------- VIEW 6: EPISTEMIC TELEMETRY ---------- */
function renderTelemetry() {
  const mf = ATLAS.manifest;
  const c = mf.counts;
  const kpis = [
    [c.assertions.toLocaleString(), "Atomic assertions"],
    [c.nodes + c.edges + c.values + c.assays, "Nodes, edges, values and assays"],
    [c.references, "Mechanically verified refs"],
    [ATLAS.value_clouds.filter(m => !m.overlap_warning && predictiveCloud(m.overall, m.person_cloud)).length, "Individual prediction models"],
    [mf.access_limited_assertions, "Access-limited assertions"],
    [mf.contested_assertions.length, "Contested contradictions"],
    [mf.atomicity_flagged_assertions, "Multi-source atomicity flags"],
    [mf.t4_cross_assertions || 0, "T4-cross assertions (cross-provider FT)"],
  ];
  document.getElementById("telemetry-kpis").innerHTML = kpis
    .map(([v, l]) => `<div class="kpi-card"><span class="kpi-val">${v}</span><span class="kpi-lbl">${l}</span></div>`)
    .join("");

  function barBlock(title, counts, palette) {
    const entries = Object.entries(counts || {});
    const total = entries.reduce((a, [, b]) => a + b, 0) || 1;
    return `<h4 class="eyebrow" style="margin-top:0.75rem;">${esc(title)}</h4>` +
      entries.map(([k, val], i) => {
        const pct = ((val / total) * 100).toFixed(1);
        const col = palette[k] || METHOD_PALETTE[i % METHOD_PALETTE.length];
        return `<div class="var-bar-row">
          <div class="var-bar-head"><span>${esc(cleanLabel(k))}</span><strong class="num">${val.toLocaleString()} (${pct}%)</strong></div>
          <div class="var-track"><div class="var-fill" style="width:${pct}%;background:${col};"></div></div>
        </div>`;
      }).join("");
  }

  document.getElementById("telemetry-bars").innerHTML =
    barBlock("Item source tiers", mf.item_tiers, { T3: "var(--accent)", T2: "var(--purple)", T1: "var(--warn)", T0: "var(--ink-muted)", T4: "var(--ok)" }) +
    barBlock("Assertion Evidence Level", mf.assertion_evidence_level, { primary: "var(--ok)", review: "var(--warn)", none: "var(--ink-muted)", unknown: "var(--ink-muted)" }) +
    barBlock("T2+ Assertion Read Depth", mf.assertion_read_depth, { full_text: "var(--ok)", abstract_only: "var(--warn)" });

  const cal = mf.calibration_runs || [];
  document.getElementById("telemetry-calib").innerHTML = `<div class="table-wrapper" tabindex="0" role="region" aria-label="Calibration runs">
    <table>
      <thead><tr><th>Run</th><th>Two-reader catch</th><th>Per-Model Catch</th></tr></thead>
      <tbody>${cal.map((r) => {
        const pairKey = r.two_reader_catch?.["gemini+gpt/all"] ? "gemini+gpt/all" : r.two_reader_catch?.["gemini+opus/all"] ? "gemini+opus/all" : r.two_reader_catch?.["opus+sonnet/all"] ? "opus+sonnet/all" : Object.keys(r.two_reader_catch || {})[0];
        const pair = pairKey ? r.two_reader_catch[pairKey] : null;
        const pairTag = pairKey ? pairKey.replace("/all", "") : "";
        const two = pair && pair.n
          ? `${pairTag}: ${pair.caught}/${pair.n} (${(pair.rate * 100).toFixed(1)}%${pair.ci95 ? `, CI ${(pair.ci95[0] * 100).toFixed(0)}–${(pair.ci95[1] * 100).toFixed(0)}%` : ""})`
          : "—";
        const pm = Object.entries(r.per_model_catch || {}).map(([m, v]) => `${m}: ${v.caught}/${v.n}`).join(" · ");
        return `<tr><th scope="row" class="mono" style="font-size:0.78rem;">${esc(r.file.replace(".yaml", ""))}</th><td class="num"><strong>${esc(two)}</strong></td><td class="num">${esc(pm)}</td></tr>`;
      }).join("")}</tbody>
    </table>
  </div>`;

  const sens = ATLAS.sensitivity;
  const links = ATLAS.derived_human_pathways;
  // Use the same checked cross-tab as the manifest and agent interface.
  const evidence = mf.evidence_counts;
  const byPair = evidence.by_applicability;
  const groups = [...new Set([...Object.keys(APPLICATION), ...Object.keys(byPair)])].map(key => ({
    label: APPLICATION[key]?.label || cleanLabel(key),
    ...(byPair[key] || { records: 0, human_structure: 0, source_tiers: {} }),
  }));
  const tiers = [...new Set(groups.flatMap(g => Object.keys(g.source_tiers)))].sort((a, b) => b - a);
  const counts = rows => tiers.map(t =>
    `<td>${rows.reduce((n, g) => n + (g.source_tiers[t] || 0), 0)}</td>`).join("");
  const breakdown = groups.filter(g => g.human_structure)
    .map(g => `${g.human_structure} in “${g.label}”`).join(" + ");
  const grades = evidence ? `
    <dl class="proof-grid" id="evidence-counts">
      <div><dt>Source T2+</dt><dd>${evidence.source_t2_plus} items
        <small>After checking relations, ${evidence.projected_supported_or_provisional} items remain supported or provisional. ${evidence.restricted_connections} connections and ${evidence.restricted_associations} associations remain below T2.</small></dd></div>
      <div><dt>Human structure T2+</dt><dd>${evidence.human_structure} records
        <small>${breakdown ? `${esc(breakdown)}. ` : ""}Direction remains unresolved in ${evidence.unresolved_with_structure}.</small></dd></div>
      <div><dt>Human direction T2+</dt><dd>${evidence.human_direction} of ${links.length} records
        <small>A record can qualify for both structure and direction.</small></dd></div>
    </dl>` : "";
  document.getElementById("telemetry-applicability").innerHTML = `${grades}
    <p class="card-sub">Each ordered pathway record appears once, grouped by its highest source tier. The same structural study can appear in both orders. An unresolved direction here reflects the evidence assessed in this edition.</p>
    <div class="table-wrapper" tabindex="0" role="region" aria-label="Connections by human applicability and source tier">
      <table><thead><tr><th scope="col">Human applicability</th>${tiers.map(t => `<th scope="col">Source T${t}</th>`).join("")}<th scope="col">Total</th><th scope="col">Of these, human structure T2+</th></tr></thead>
      <tbody>${groups.map(group =>
        `<tr><th scope="row">${esc(group.label)}</th>${counts([group])}<td>${group.records}</td><td>${group.human_structure}</td></tr>`
      ).join("")}</tbody>
      <tfoot><tr><th scope="row">All pathway records</th>${counts(groups)}<td>${links.length}</td><td>${evidence.human_structure}</td></tr></tfoot>
      </table></div>`;
  const rechecks = document.getElementById("telemetry-rechecks");
  // A request may concern the inference even when the wording received agreement.
  // Keep it accessible in both editions, separately from local specialist differences.
  rechecks.replaceChildren();
  if (localReview) {
    localReview.renderRechecks(rechecks, sens, bindInspectButtons);
    localReview.renderWithdrawals(sens, EDGES_BY_ID, NODES_BY_ID, ATLAS.references, bindInspectButtons);
  } else {
    renderPapers(sens.publication_support, EDGES_BY_ID, NODES_BY_ID, ATLAS.references, bindInspectButtons);
  }
  const requests = ALL_ASSERTIONS.flatMap(a => a.citations.filter(c => c.reassessment_requested)
    .map(c => ({ id: a.id, ref: c.ref })));
  rechecks.hidden = !requests.length && !rechecks.childElementCount;
  if (requests.length) {
    const section = document.createElement("section");
    const buttons = requests.map(({ id, ref }) => {
      const [owner, number] = id.split("#a");
      const edge = EDGES_BY_ID.get(owner);
      const name = key => NODES_BY_ID.get(key)?.label || cleanLabel(key);
      const title = edge ? `${name(edge.source)} / ${name(edge.target)}` : name(owner);
      const shared = requests.some(r => r.ref === ref && r.id.split("#a")[0] !== owner);
      const suffix = requests.some(r => r.ref === ref && r.id !== id)
        ? `${shared ? " · " + title : ""} · claim ${number}` : "";
      return `<button type="button" class="entity-chip" data-inspect="${esc(id)}">${esc(ref + suffix)}</button>`;
    });
    section.innerHTML = `<h3>Formal reassessment requested</h3>
      <p class="card-sub">These citations retain their earlier source grades while a new reading is pending.</p>
      ${buttons.join(" ")}`;
    bindInspectButtons(section);
    rechecks.prepend(section);
  }

  const gaps = document.getElementById("telemetry-homology");
  gaps.innerHTML = `<p class="card-sub">Proposed routes of up to ${sens.max_hops} steps with source T2 or higher. This mapping exercise includes directions still unresolved in humans. Each route counts once per unresolved mapping, even if several studies use it. Other gaps may remain on the same route.</p>
    <div class="table-wrapper" tabindex="0" role="region" aria-label="Cross-species review priorities">
    <table><thead><tr><th>Region</th><th>Mapping to human</th><th>Issue</th><th>Routes affected</th><th>Inspect mapping or example</th></tr></thead>
    <tbody>${(sens.top_homology_gaps || []).map(g => `<tr>
      <th scope="row">${esc(cleanLabel(g.region))}</th><td>${esc(cleanLabel(g.species_name))}</td>
      <td>${esc(cleanLabel(g.issue))}</td><td class="num">${g.affected_paths}</td>
      <td>${(g.homology_ids || []).map(id => `<button class="entity-chip" type="button" data-inspect="${esc(id)}">${esc(id)}</button>`).join(" ")
        || `<button class="row-inspect-btn" type="button" data-inspect="${esc(g.pathway_ids[0])}">Example connection</button>`} ${relatedResearch(g.homology_ids?.[0])}</td>
    </tr>`).join("")}</tbody></table></div>`;
  bindInspectButtons(gaps);

  const rows = [...(sens.contested_edges || []), ...(sens.top_bottlenecks || []).filter((b) => !(sens.contested_edges || []).some((c) => c.edge_id === b.edge_id))].slice(0, 18);
  document.getElementById("telemetry-bottlenecks").innerHTML = `<div class="table-wrapper" tabindex="0" role="region" aria-label="Sensitivity bottlenecks">
    <table>
      <thead><tr><th>Edge</th><th>Status &amp; tiers</th><th>Gated Paths</th><th>Bottleneck Issues</th></tr></thead>
      <tbody>${rows.map((b) => `<tr data-inspect="${esc(b.edge_id)}">
        <th scope="row"><button type="button" class="row-inspect-btn" data-inspect="${esc(b.edge_id)}"><code style="font-size:0.78rem;">${esc(b.edge_id)}</code></button></th>
        <td>${statusPill(b.status)} ${tierPill(b.best_source_tier || b.tier)} ${connectionGrade(EDGES_BY_ID.get(b.edge_id))}</td>
        <td class="num"><strong>${esc(b.gated_paths)}</strong> (${esc(b.gated_node_pairs)} pairs)</td>
        <td>${b.issues.map((x) => `<span class="pill ${x === "contested_contradiction" ? "pill-danger" : "pill-neutral"}">${esc(x.replaceAll("_", " "))}</span>`).join(" ")}</td>
      </tr>`).join("")}</tbody>
    </table>
  </div>`;
  bindInspectButtons(document.getElementById("telemetry-bottlenecks"));
}

/* ---------- GLOBAL JUMP SEARCH ---------- */
/* ---------- BOOT ---------- */
async function boot() {
  setupThemeToggle();

  const resp = await fetch("data/atlas.json");
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  ATLAS = await resp.json();
  // Local modules are absent from the public distribution. Never request them there.
  if (ATLAS.manifest.distribution === "research") {
    [navigation, reaching, touch, baroreflex, localReview] = await Promise.all([
      import("./navigation.js"), import("./reaching.js"), import("./touch.js"), import("./baroreflex.js"),
      import("./assumptions.js"),
    ]);
  } else {
    ({ renderPapers } = await import("./papers.js"));
  }

  for (const cloud of ATLAS.value_clouds) {
    for (const r of cloud.observations || []) if (r.comparison) OBSERVATIONS.set(r.id, r);
  }
  ATLAS.nodes.forEach((n) => NODES_BY_ID.set(n.id, n));
  ATLAS.edges.forEach((e) => EDGES_BY_ID.set(e.id, e));
  for (const coll of [ATLAS.nodes, ATLAS.edges, ATLAS.values, ATLAS.assays]) {
    for (const it of coll) {
      for (const a of it.assertions || []) {
        ALL_ASSERTIONS.push({ ...a, _itemId: it.id });
      }
    }
  }

  const mf = ATLAS.manifest;
  const release = document.getElementById("release-pill");
  release.textContent = `${mf.counts.assertions.toLocaleString()} claims · v${mf.bundle_version}`;
  release.title = `Atlas v${mf.bundle_version} · ${mf.git_commit}`;

  setupCredits(mf);
  setupSystems();
  setupResearch();
  setupTracer();
  MODEL = createModel(ATLAS, ALL_ASSERTIONS, setupControls(), OBSERVATIONS);
  STATE = initialState(MODEL, STATE.theme);
  writeLocation = setupHistory(MODEL);
  document.querySelector("#plate-tiers dl").innerHTML = ["T0", "T1", "T2", "T3", "T4"]
    .map(t => `<dt>${t}</dt><dd>${sourceMeaning(t)}</dd>`).join("");
  updatePlate = setupPlate(change, dispatch);
  setupTabs();
  setupDialog();
  renderSearch = setupSearch(MODEL, dispatch, () => STATE, assayScope);

  for (const mode of ["schematic", "matrix"]) {
    document.getElementById(`wiring-mode-${mode}`).addEventListener("click", () => change("mode", mode));
  }
  for (const [button, step] of [["out", -25], ["reset", 0], ["in", 25]]) {
    document.getElementById(`wiring-zoom-${button}`).addEventListener("click", () => {
      change("zoom", step ? STATE.views.wiring.zoom + step : 100);
    });
  }
  async function copyLink(ev) {
    const button = ev.currentTarget.id;
    const hash = button === "claim-copy-link" ? ledgerClaimLink(MODEL, STATE) : linkFor(MODEL, STATE);
    if (!hash) return;
    const token = Symbol("copy");
    dispatch({ type: "copy", token, button });
    try {
      const url = new URL(location.href);
      url.search = "";
      url.hash = hash;
      await navigator.clipboard.writeText(url.href);
      dispatch({ type: "copied", token });
    } catch (_) {
      dispatch({ type: "copyFailed", token });
    }
    setTimeout(() => dispatch({ type: "expireCopy", token }), 1800);
  }
  for (const button of document.querySelectorAll('button[id$="-copy-link"]')) {
    button.dataset.label = button.textContent;
    button.setAttribute("aria-live", "polite");
    button.addEventListener("click", copyLink);
  }
  document.getElementById("wiring-export-svg").addEventListener("click", () => {
    const { circuit } = STATE.views.wiring;
    const plate = (ATLAS.layouts?.[circuit] || ATLAS.layouts.all)?.plate;
    const svgEl = document.querySelector("#wiring-svg-wrap svg");
    exportSvgElement(svgEl, `brain-map-${circuit}-plate.svg`, `${plate?.index || "PLATE"} · ${plate?.title || circuit}`);
  });

  document.getElementById("comparison-reset").addEventListener("click", () => {
    dispatch({ type: "cloud", measure: STATE.views.clouds.cloud });
  });

  // Value Clouds SVG exports
  document.getElementById("cloud-export-density").addEventListener("click", () => {
    const svgEl = document.querySelector("#cloud-density-svg svg");
    const slug = (STATE.views.clouds.cloud || "value-cloud").replaceAll(".", "-");
    exportSvgElement(svgEl, `brain-map-${slug}-density.svg`, `Value Cloud · ${STATE.views.clouds.cloud || ""}`);
  });
  document.getElementById("cloud-export-forest").addEventListener("click", () => {
    const svgEl = document.querySelector("#cloud-forest-svg svg");
    const slug = (STATE.views.clouds.cloud || "value-cloud").replaceAll(".", "-");
    exportSvgElement(svgEl, `brain-map-${slug}-forest.svg`, `Study means · ${STATE.views.clouds.cloud || ""}`);
  });

  const probe = document.getElementById("cloud-probe-input");
  const submit = () => dispatch({ type: "probe", text: probe.value, submit: true });
  probe.addEventListener("input", () => dispatch({ type: "probe", text: probe.value }));
  document.getElementById("cloud-probe-btn").addEventListener("click", submit);
  probe.addEventListener("keydown", ev => {
    if (ev.key === "Enter") { ev.preventDefault(); submit(); }
  });
  document.getElementById("cloud-probe-clear").addEventListener("click", () => {
    dispatch({ type: "probe", text: "" });
    probe.focus();
  });
  document.getElementById("ledger-prev").addEventListener("click", () => change("page", STATE.views.ledger.page - 1));
  document.getElementById("ledger-next").addEventListener("click", () => change("page", STATE.views.ledger.page + 1));
  document.querySelector(".skip-link").addEventListener("click", event => {
    event.preventDefault();
    document.getElementById("main-content").focus();
  });

  // Follow internal links as complete destinations. Restoring history keeps the
  // browser's scroll position. Modified clicks remain native links.
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#tab="]');
    if (!link || link.target || link.hasAttribute("download")) return;
    event.preventDefault();
    const target = link.dataset.reviewTarget;
    const guide = target && link.closest(".pupil-route") && linkFor(MODEL, STATE);
    dispatch({ type: "navigate", hash: link.hash });
    if (target && STATE.tab === "research") {
      const section = document.getElementById(target);
      if (section && !section.hidden) {
        if (guide) returnToGuide = { hash: guide, target };
        if (link.hasAttribute("data-expand") && section.matches("details > summary")) section.parentElement.open = true;
        focusReviewTarget(section);
      }
    }
  });

  setLoading(false);
  restoreLink(true);
  document.documentElement.dataset.atlasState = "ready";
  document.documentElement.dataset.atlasReady = "true";
  window.addEventListener("hashchange", event => {
    // A newer selection may already have superseded this traversal.
    if (event.newURL === location.href && writeLocation.settled()) restoreLink();
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) restoreLink();
  });
}

function setLoading(busy) {
  for (const area of document.querySelectorAll(".global-search-wrap, #main-tablist, [role=tabpanel]")) {
    area.inert = busy;
  }
  document.getElementById("load-banner").hidden = !busy;
}

setLoading(true);
boot().catch(() => {
  setLoading(true);
  document.documentElement.dataset.atlasState = "failed";
  const banner = document.getElementById("load-banner");
  banner.className = "banner banner-danger";
  banner.textContent = "Could not open the atlas. Check that the site is served over HTTP and its data is available. ";
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "btn btn-subtle";
  retry.textContent = "Reload atlas";
  retry.addEventListener("click", () => location.reload());
  banner.append(retry);
});
