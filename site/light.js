// A linked reading of existing observations. No new graph edges or cross-study predictions.
import { esc, speciesBasis } from "./labels.js";
import { externalLink, doiUrl, pubmedUrl } from "./links.js";
import { pupilDrawing } from "./pupil.js";
import { routeCaveat } from "./studies.js";

const sides = ["left", "right"];
const title = side => side === "left" ? "Left" : "Right";
const opposite = side => side === "left" ? "right" : "left";

export function visualRoute(eye, field) {
  const lgn = opposite(field);
  const crosses = eye !== lgn;
  return { lgn, crosses, retina: crosses ? "nasal" : "temporal", layers: crosses ? [1, 4, 6] : [2, 3, 5] };
}

// The reader looks in the same direction as the observer. The colored retinal
// half and the filled layers belong to ONE input, not the whole visual field.
function crossing(eye, route) {
  const { lgn, crosses, layers } = route;
  function drawing(side) {
    const active = side === eye;
    const mirror = side === "right" ? "translate(340 0) scale(-1 1)" : "";
    const line = active ? "var(--branch)" : "var(--border)";
    const same = "M66 68 C92 82 154 79 154 90 S91 98 66 112";
    const across = "M66 68 C90 81 144 78 170 90 S250 99 274 112";
    const path = side === lgn ? same : across;
    return `<g transform="${mirror}" fill="none" stroke-linecap="round">
      <path d="${side === lgn ? across : same}" stroke="var(--border)" stroke-width="2"/>
      <path d="${path}" stroke="${line}" stroke-width="${active ? 4 : 2}"/>
      <circle cx="66" cy="46" r="22" fill="var(--surface)" stroke="${active ? line : "var(--ink-muted)"}" stroke-width="1.6"/>
      <ellipse cx="66" cy="32" rx="12" ry="4" stroke="var(--ink-muted)"/>
      <path d="M48 46 A18 18 0 0 0 84 46" stroke="var(--border)" stroke-width="3"/>
      ${active ? `<path d="M66 64 A18 18 0 0 ${crosses ? 0 : 1} ${crosses ? 84 : 48} 46" stroke="${line}" stroke-width="4"/>` : ""}
    </g>`;
  }
  return `<svg aria-hidden="true" viewBox="0 0 340 216" fill="var(--ink)" text-anchor="middle">
    ${drawing(opposite(eye))}${drawing(eye)}
    <text x="170" y="53" fill="var(--ink-muted)">Optic chiasm</text>
    <path d="M170 60v23" stroke="var(--border-strong)"/>
    ${sides.map(side => {
      const x = side === "left" ? 66 : 274;
      return `<text x="${x}" y="15" font-weight="${side === eye ? 750 : 400}">${title(side)} eye</text>
        <text x="${x}" y="213" font-weight="${side === lgn ? 750 : 400}">${title(side)} LGN</text>
        ${[6,5,4,3,2,1].map((n, i) => {
          const on = lgn === side && layers.includes(n);
          const y = 122 + i * 12;
          return `<rect x="${x - 48}" y="${y}" rx="4" width="96" height="10" fill="${on ? "var(--branch)" : "var(--border)"}"/>
            <text x="${x + (side === "left" ? 60 : -60)}" y="${y + 10}" font-size="13" font-weight="${on ? 800 : 400}">${n}</text>`;
        }).join("")}`;
    }).join("")}
  </svg>`;
}

function vision({ eye, field }, source) {
  const route = visualRoute(eye, field);
  const part = route.crosses ? "a2" : "a1";
  return `<div class="light-art">${crossing(eye, route)}</div>
    <div data-readout>
      <strong>${title(route.lgn)} LGN · layers ${route.layers.join(", ")}</strong>
      <button type="button" class="entity-chip" data-light-compare="layers">Layer evidence →</button>
      <p>${title(eye)} eye, ${field} field. Fibres from the ${route.retina} retina ${route.crosses ? "cross at the chiasm" : "stay on the same side"}.</p>
    </div>
    <p>Switch eyes while holding the field fixed. For a point both eyes see away from the midline, the same lateral geniculate nucleus (LGN) receives both inputs.</p>
    <p class="light-note">Six-layer model · Observer’s view. Highlighted layers show a preference. Human sections vary. A whole eye supplies both LGNs.${eye === "right" ? " The right-eye pattern mirrors one case of left-eye loss." : ""}</p>
    ${source("e-retinal_ganglion_cell-projects_to-lateral_geniculate_nucleus-9606#" + part, "Same side or crossed? · review")}
    <details><summary>Retina to visual cortex (includes LGN layers)</summary>
      <p>The optic nerve, chiasm and optic tract are passage sites. A clinical review describes the selected route. The cited passages leave the species unspecified.</p>
      ${source("lateral_geniculate_nucleus#a1", "Human eye loss · indirect")}
      <p>One human autopsy linked eye loss to atrophy in layers 2, 3, 5 on that side and 1, 4, 6 opposite. The model mirrors a left-eye case for the right eye. In a separate experiment, tracers showed the layer pattern in one adult rhesus macaque.</p>
      ${source("e-retina-projects_to-lateral_geniculate_nucleus-9544#" + part, "Rhesus · retinal label")}
      <p>In 30 people, diffusion imaging linked the LGN region and primary visual cortex (V1) via the optic radiation. Streamlines leave direction, synapses and conscious perception unresolved.</p>
      ${source("e-lateral_geniculate_nucleus-structurally_connected_to-primary_visual_cortex-9606#a1", "Human LGN — V1 · structure")}
      <p><a href="#tab=research&amp;question=rq-vision-crossing">Eye and layer sources</a> · <a href="#tab=research&amp;question=rq-vision">LGN and V1</a> · <a href="#tab=research&amp;question=rq-vision-retina">First rod synapse</a></p>
    </details>
    <a href="#tab=wiring&amp;circuit=vision&amp;species=NCBITaxon%3A9606&amp;tier=1&amp;hide=0">Plate VIII · Include candidates →</a>`;
}

function reflex({ lit, band }, source, assays) {
  const group = assays.get("assay-plr-age")?.pupil_response?.strata?.[band];
  const rows = group?.stimulus?.[lit];
  if (!sides.every(side => ["rest_mm", "minimum_mm", "amplitude_mm"].every(k => Number.isFinite(rows?.[side]?.[k])))) {
    return '<p data-readout>Pupil measurements unavailable in this view.</p>';
  }
  const read = side => `${side} ${esc(rows[side].role)} ${rows[side].amplitude_mm.toFixed(1)} mm`;
  return `<div class="light-art light-eyes" aria-hidden="true">${sides.map(side =>
    `<div><b>${title(side)} pupil</b>${pupilDrawing("guide-" + side, rows[side])}
      <b>${rows[side].amplitude_mm.toFixed(1)} mm smaller</b><span>${rows[side].role === "direct" ? "Direct" : "Consensual"}</span></div>`).join("")}</div>
    <div data-readout>
      <strong>Mean constriction · ${group.n} adults</strong>
      <span class="sr-only">${read("left")}, ${read("right")}.</span>
      <p>The ${lit} pupil responds directly to light. The ${opposite(lit)} pupil also shrinks. This is the consensual response.</p>
    </div>
    <p>Mean diameter from rest to minimum</p>
    <ul class="light-diameters">${sides.map(side =>
      `<li>${title(side)} · ${rows[side].rest_mm.toFixed(1)} → ${rows[side].minimum_mm.toFixed(1)} mm</li>`).join("")}</ul>
    <p>Ultrasound recorded one pupil at a time through closed lids, left first. The ring shows rest and the centre shows minimum. Rounding can affect subtraction.</p>
    <p class="light-note">Participant’s sides · The grade covers the overall means in 100 adults and oldest versus youngest. Age groups compare different people.</p>
    ${source("assay-plr-age#a1", "Schmidt · overall age claim")}
    <details><summary>Retina to iris</summary>
      <p>In one long-tailed macaque, tracer from the left eye reached both olivary pretectal nuclei. Retinal cell type remained open.</p>
      ${source("e-retinal_ganglion_cell-projects_to-olivary_pretectal_nucleus-9541#a1", "Macaque · retinal label")}
      <p>Other macaque tracing supports input to preganglionic Edinger–Westphal neurons on both sides, then output to the same-side ciliary ganglion. Tracer spread limits attribution.</p>
      ${source("e-olivary_pretectal_nucleus-projects_to-edinger_westphal_preganglionic-9539#a1", "Macaque · pretectal input")}
      ${source("e-edinger_westphal_preganglionic-projects_to-ciliary_ganglion-9539#a1", "Macaque · EWpg to ganglion")}
      <p>The model ends at the iris sphincter. Human diameters alone cannot trace these connections. The table reports changes and diameters rounded separately.</p>
      ${source("pupillary_light_reflex#a3", "Motor route · review")}
      <p><a href="#tab=research&amp;question=rq-pupil">Pupil evidence and limits</a></p>
    </details>
    <a href="#tab=systems&amp;system=pupillary_light_reflex&amp;lit=${lit}&amp;band=${encodeURIComponent(band)}">Follow the signal and compare pupil studies →</a>`;
}

// Bright periods use a common time axis. No fitted responses enter the guide.
function schedules(light) {
  const { arms, window_min: total } = light;
  const x = m => 12 + 316 * m / total;
  return `<svg aria-hidden="true" viewBox="0 0 340 200" fill="var(--ink)">
    ${arms.map(({ pulses, pulse_min, gap_min = 0 }, i) => {
      const y = 42 + 76 * i;
      return `<text x="12" y="${y - 12}">${pulses === 1 ? "Continuous" : pulses + " pulses"}</text>
        <text x="328" y="${y - 12}" text-anchor="end" font-weight="bold">${pulses * pulse_min} min bright</text>
        <rect x="12" y="${y}" width="316" height="30" rx="3" fill="var(--border)"/>
        ${Array.from({length: pulses}, (_, j) =>
          `<rect x="${x(j * (pulse_min + gap_min))}" y="${y}" width="${x(pulse_min)-12}" height="30" fill="var(--branch)" rx="2"/>`).join("")}`;
    }).join("")}
    <path d="M12 158v6 H328v-6" fill="none" stroke="var(--ink-muted)"/>
    <text x="170" y="187" text-anchor="middle">${total / 60} hours in each group</text>
  </svg>`;
}

function hourDial(minutes) {
  return `<svg aria-hidden="true" viewBox="0 0 340 200" fill="var(--ink)" text-anchor="middle">
    <g transform="translate(170 99)" stroke="var(--branch)">
      <circle r="89" fill="var(--warn-soft)"/>
      ${Array.from({length: minutes}, (_, i) =>
        `<path d="M0 -87v${i%5 ? 5 : 11}" transform="rotate(${360*i/minutes})" stroke-width="${i%5 ? 1 : 2}"/>`).join("")}
    </g>
    <text x="170" y="98" font-size="27" font-weight="bold">${minutes} min</text>
    <text x="170" y="121">bright light</text>
  </svg>`;
}

function clock({ clock }, source, assays, curve) {
  const pulse = clock === "pulse";
  const light = assays.get(pulse ? "assay-clock-pulse" : "assay-clock-windows")?.light;
  if (pulse ? !light?.bright_min : !light?.arms?.length) return '<p data-readout>Light protocol unavailable in this view.</p>';
  const during = clock === "during";
  const heading = pulse ? "One hour can advance or delay onset" : during ? "Less suppression with breaks" : "No clear difference in delay";
  const result = pulse ? "Melatonin onset moved earlier or later depending on when the light started relative to baseline onset in dim light."
    : during ? "Researchers found less suppression with breaks. They compared the full window, including dim gaps, with the same interval 24 hours earlier."
    : "The published comparison found no clear difference in how much later melatonin onset occurred. The groups differed in both total bright time and spacing.";
  return `<div class="light-art">${pulse ? hourDial(light.bright_min) : schedules(light)}</div>
    <div data-readout><strong>${heading}</strong> <p>${result}</p></div>
    ${pulse ? `<p>In a separate study, 18 adults received bright light at different internal times. Researchers measured onset again after three cycles.</p>
      <p class="light-note">Each person contributed one bright exposure. The study compared timing across people, without an eye-by-eye test.</p>
      ${source("assay-clock-pulse#a1", "Human · one-hour pulse")}`
    : `<p>Seven adults received six 15-minute pulses with hour-long dim gaps. Six received continuous light. That means ${light.arms.map(a => a.pulses * a.pulse_min).join(" versus ")} bright minutes in a ${light.window_min}-minute window.</p>
      <p class="light-note">The protocol used window midpoints. Individual timing varied. These small groups cannot establish equal delays.</p>
      ${source("assay-clock-windows#a1", "Human · both outcomes")}`}
    <details><summary>Retina to body clock</summary>
      <p>In five of six human postmortem brains, dye linked the optic nerve to both suprachiasmatic nuclei (SCN). Direction and retinal cell type remain open. No study here traces one axon through all three routes.</p>
      ${source("e-optic_nerve-structurally_connected_to-suprachiasmatic_nucleus-9606#a1", "Human · optic nerve — SCN")}
      <p>Mouse tracing linked retinal cells marked at the melanopsin locus to both nuclei. It cannot identify the cells responsible for human melatonin changes.</p>
      ${source("e-melanopsin_retinal_ganglion_cell-projects_to-suprachiasmatic_nucleus-10090#a1", "Mouse · retinal label")}
      <p><a href="#tab=research&amp;question=rq-circadian">Circadian evidence and limits</a></p>
    </details>
    <a href="#tab=systems&amp;system=circadian_rhythms&amp;level=${pulse ? "phase_shift" : "phase_suppression"}">${pulse && curve ? "Explore the fitted response" : "Compare clock studies"} →</a>`;
}

export function renderLight(guide, view, atlas, assertions, bind, reviewLinks) {
  const claims = new Map(assertions.map(a => [a.id, a]));
  const assays = new Map(atlas.assays.map(a => [a.id, a]));
  const source = (id, label, scope = "") => {
    const claim = claims.get(id);
    if (!claim) return `<span>${esc(label)} · Claim unavailable</span>`;
    return `<button type="button" class="entity-chip" data-inspect="${esc(id)}">Inspect${label ? ` · ${esc(label)}` : " claim"} · ${esc(claim.tier)}${claim.tier === "T1" ? " · Unverified" : ""}${scope ? `<span class="sr-only"> · ${esc(scope)}</span>` : ""}</button>`;
  };
  const comparison = guide.querySelector("#light-comparison");
  const comparisons = atlas.light_comparisons ?? {};
  const study = Object.hasOwn(comparisons, view.compare) && comparisons[view.compare];
  guide.querySelector(".light-grid").hidden = !!study;
  guide.querySelector('[data-light-compare="routes"]').hidden = !study;
  const origin = guide.querySelector(".light-origin");
  origin.hidden = !!study;
  if (!origin.querySelector("button")) {
    const retina = Object.entries(comparisons).filter(([, s]) => s.branch === "retina");
    const pairs = retina.flatMap(([, s]) => s.sources);
    origin.hidden = !!study || !pairs.length;
    origin.querySelector("span").textContent =
      `· ${retina.length} questions · ${new Set(pairs.map(p => p.ref)).size} studies`;
    origin.querySelector(".light-links").innerHTML = questionLinks(retina);
  }
  comparison.hidden = !study;
  if (comparison.dataset.selection !== view.compare) {
    comparison.innerHTML = study ? compareStudies(study, atlas, assays, claims, source, reviewLinks) : "";
    if (study) bind(comparison);
    comparison.dataset.selection = view.compare;
  }
  const curve = atlas.nodes.find(n => n.id === "circadian_rhythms")?.phase_curve;
  const panels = [
    ["vision", vision, [view.eye, view.field]],
    ["reflex", reflex, [view.lit, view.band]],
    ["clock", clock, [view.clock]],
  ];
  for (const [id, render, settings] of panels) {
    const target = guide.querySelector("#light-" + id);
    // Keep other panels mounted, including their disclosure and announcement state.
    const selection = JSON.stringify(settings);
    if (selection === target.dataset.selection) continue;
    const open = target.querySelector("details[open]");
    const branch = {vision: "vision", reflex: "pupil", clock: "circadian"}[id];
    const questions = Object.entries(comparisons).filter(([, study]) => study.branch === branch);
    target.innerHTML = render(view, source, assays, curve) +
      `<div class="light-links"><strong>Compare studies</strong>${questionLinks(questions)}</div>`;
    target.dataset.selection = selection;
    const details = target.querySelector("details");
    if (details && open) details.open = true;
    bind(target);
  }
  const panel = study ? comparison : guide.querySelector(".light-grid");
  const linked = [...panel.querySelectorAll("[data-inspect]")].map(button => claims.get(button.dataset.inspect));
  guide.querySelector(".light-key").innerHTML = `<strong>Source verification</strong> ${esc(routeCaveat(linked))}`;
}

// These tables compare quantities with different denominators. The evidence
// rows below them always use the selected edition's own wording and grades.
function comparisonTable(caption, columns, rows) {
  return `<div class="light-table" tabindex="0" role="region" aria-label="${esc(caption)}"><table><caption>${esc(caption)}</caption>
    <thead><tr>${columns.map(c => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(([label, ...cells]) => `<tr><th scope="row">${esc(label)}</th>
      ${cells.map(cell => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function comparisonDetail(study, assays) {
  if (study.fibres) {
    return comparisonTable("Kupfer · Fibres counted on p. 397 and estimated in Table 2",
      ["Method", "Left", "Right", "Crossed share"],
      study.fibres.map(r => [r.label, r.left.toLocaleString("en-US"), r.right.toLocaleString("en-US"),
        r.crossed_percent === null ? "Sample only" : r.crossed_percent.toFixed(2) + "%"]));
  }
  if (study.sources.some(s => s.target === "assay-plr-cases#a1")) {
    const pairs = assays.get("assay-plr-cases")?.pupil_pairs;
    if (pairs?.length !== 2 || pairs.some(r => !Number.isFinite(r.consensual) ||
        !Number.isFinite(r.direct) || !Number.isFinite(r.mean_ratio) || !r.ratio_of_means)) return null;
    return comparisonTable("Schmidt 2018 · Consensual divided by direct constriction",
      ["Pupil", "Group means (mm)", "Ratio of means", "Mean ratio"],
      pairs.map(r => [r.recorded, `${r.consensual.toFixed(1)} ÷ ${r.direct.toFixed(1)}`,
        r.ratio_of_means, r.mean_ratio.toFixed(1)]));
  }
  if (study.sources.some(s => s.target === "assay-clock-windows#a1")) {
    const light = assays.get("assay-clock-windows")?.light;
    if (light?.arms?.length !== 2 || !light.window_min) return null;
    return `<div class="light-art">${schedules(light)}</div>`;
  }
  return "";
}

function questionLinks(questions) {
  return questions.map(([key, study]) =>
    `<button type="button" data-light-compare="${esc(key)}">${esc(study.title)} →</button>`).join("");
}

const requirements = {
  prose: "Article text", caption: "Text and figure caption", table: "Table with headings",
  abstract: "Abstract only", page: "Original pages", figure: "Figure and article",
};

function paperReading(row, atlas, claim) {
  const { ref, route, pages } = row;
  const paper = atlas.references[ref];
  const citation = claim.citations.find(c => c.ref === ref);
  const credit = [paper.authors?.[0], paper.year].filter(Boolean).join(" ");
  const href = doiUrl(paper.doi) || pubmedUrl(paper.pmid);
  const need = requirements[route] + (pages ? " " + pages.join(", ") : "");
  return `<p class="light-note" data-ref="${esc(ref)}" data-route="${esc(route)}">
    ${externalLink(href, credit)} · ${esc(need)} · ${citation.support === "pending" ? "Review pending" : `Citation · ${esc(citation.support.replaceAll("_", " "))}`}
    <br>${esc(citation.locator)}</p>`;
}

function compareStudies(study, atlas, assays, claims, source, reviewLinks) {
  const branch = {retina: "retina", vision: "vision", pupil: "reflex", circadian: "clock"}[study.branch];
  const detail = comparisonDetail(study, assays);
  if (detail === null || !study.sources.length || study.sources.some(({ target, ref, route }) =>
    !Object.hasOwn(requirements, route) || !atlas.references[ref] ||
    claims.get(target)?.citations?.filter(c => c.ref === ref).length !== 1)) {
    return '<p id="light-question">Comparison unavailable. This edition is missing study data.</p>';
  }
  const byClaim = new Map();
  for (const row of study.sources) {
    if (!byClaim.has(row.target)) byClaim.set(row.target, []);
    byClaim.get(row.target).push(row);
  }
  const rows = [...byClaim].map(([target, papers]) => {
    const evidence = claims.get(target);
    const label = papers[0].label;
    const context = evidence.context_only ? " · Context only for this connection" : "";
    const scope = evidence.species_basis === "not_stated" ? ` · ${esc(speciesBasis(evidence))}` : "";
    return `<li><h4>${esc(label)}${context}${scope}</h4>
      <p>${esc(evidence.text)}</p>
      ${papers.map(row => paperReading(row, atlas, evidence)).join("")}
      ${source(target, "", label)}</li>`;
  });
  const link = study.related;
  const related = link && atlas.light_comparisons[link.id]
    ? `<div class="light-links"><h4>${esc(link.title)}</h4><p>${esc(link.text)}</p>
       ${questionLinks([[link.id, atlas.light_comparisons[link.id]]])}</div>` : "";
  return `<div class="light-study light-${branch}">
    <div><h3 id="light-question">${esc(study.title)}</h3>
      <p>${esc(study.answer)}</p>
      ${detail}
      <h4>Where the evidence stops</h4><p>${esc(study.limit)}</p>${reviewLinks?.(study, atlas) || ""}${related}
    </div>
    <ol aria-label="Observations by claim">${rows.join("")}</ol>
  </div>`;
}
