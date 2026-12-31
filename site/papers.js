// Public Coverage. Compute the comparison from this edition's own claim index.
import { publicationReport } from "./support.js";
import { paperSelection } from "./state.js";
import { cleanLabel, esc, speciesName } from "./labels.js";
import { externalLink, pubmedUrl, doiUrl, safeUrl } from "./links.js";
import { directionLabel, edgeGlyph, tierNum } from "./matrix.js";

export function renderPapers(index, edges, nodes, refs, bindInspectButtons) {
  if (document.getElementById("paper-test")) return;
  const report = publicationReport(index, edges);
  const human = Object.values(report.scenarios).some(row =>
    row.claims.some(id => edges.get(id.split("#")[0]).species === "NCBITaxon:9606"));
  const root = document.createElement("section");
  root.id = "paper-test";
  root.className = "card";
  root.setAttribute("aria-labelledby", "paper-title");
  root.innerHTML = `<h3 id="paper-title">Which arrows depend on one paper?</h3>
    <p class="card-sub">${human ? "" : "These records concern nonhuman studies. "}Set one paper aside to see what depends on it. The atlas keeps the original evidence and grades.</p>
    <div class="withdrawal-controls">
      <label>Minimum source tier<select id="paper-tier">
        <option value="2">T2+</option><option value="3">T3+</option><option value="4">T4</option>
      </select></label>
      <label>Paper to set aside<select id="paper-id"></select></label>
      <button type="button" class="btn btn-subtle" id="paper-reset">Restore all papers</button>
    </div>
    <div class="chip-list" id="paper-examples"></div>
    <p class="card-sub">T2+ requires a supporting reader. T3+ requires blind agreement. T4 adds full-text agreement across providers or human review. These tiers describe source checks.</p>
    <div class="sr-only" role="status" aria-atomic="true"></div>
    <div id="paper-result"></div>
    <p class="card-sub">Each directed record specifies regions, relation and taxon. A two-step combination joins two records through a shared middle region, with three distinct regions in all. Even matching taxon labels cannot establish a continuous cellular relay or transfer to humans. Different papers can share samples.</p>`;
  document.getElementById("telemetry-kpis").after(root);
  const tier = root.querySelector("#paper-tier");
  const paper = root.querySelector("#paper-id");
  const result = root.querySelector("#paper-result");
  const examples = root.querySelector("#paper-examples");
  const owners = new Map();
  const labels = new Map();
  for (const [id, row] of Object.entries(report.scenarios)) {
    row.claims.forEach(claim => owners.set(claim, id));
    const ref = refs[row.refs[0]];
    const surname = ref.authors?.[0]?.replace(/ [A-Z]+$/, "");
    labels.set(id, surname ? `${surname}${ref.authors.length > 1 ? " et al." : ""} (${ref.year})` : row.refs[0]);
  }
  const name = id => labels.get(id);
  const updates = key => {
    const changes = refs[key].integrity?.updates || [];
    return changes.length ? changes.map(cleanLabel).join(", ") + " recorded" : "";
  };
  const cite = id => report.scenarios[id].refs.map(key => {
    const r = refs[key];
    const update = updates(key);
    const flag = update ? ` <span class="pill pill-warn">${esc(update)}</span>` : "";
    return externalLink(pubmedUrl(r.pmid) || doiUrl(r.doi) || safeUrl(r.url), r.title) + flag;
  }).join(" · ");
  const number = key => key.split("#a")[1];
  const remainingLabel = key => {
    const row = report.scenarios[owners.get(key)];
    return ["Inspect remaining claim " + number(key), name(owners.get(key)), ...row.refs.map(updates)].filter(Boolean).join(" · ");
  };
  const node = key => cleanLabel(nodes.get(key)?.label || key);
  const chip = (key, label, context = "") =>
    `<button type="button" class="entity-chip" data-inspect="${esc(key)}">${esc(label)}${context ? `<span class="sr-only"> · ${esc(context)}</span>` : ""}</button>`;
  const recordName = key => {
    const e = edges.get(key);
    return `${cleanLabel(e.relation)} · ${directionLabel(e.human_direction) || speciesName(e.species)} · ${node(e.source)} ${edgeGlyph(e)} ${node(e.target)}`;
  };
  const record = key => chip(key, recordName(key));
  function draw(value, announce = true) {
    const view = paperSelection(report, value);
    const { level, choices, id } = view;
    const { baseline: base, single_paper_survivors: robust, results } = level;
    const label = view.tier === "4" ? "T4" : "T" + view.tier + "+";
    if (!paper.options.length || view.tier !== paper.dataset.tier) {
      choices.sort((a, b) => name(a).localeCompare(name(b)) || a.localeCompare(b));
      paper.replaceChildren(new Option(`All ${choices.length} papers included`, ""), ...choices.map(key =>
        new Option(`${name(key)} · ${report.scenarios[key].refs[0]}`, key)));
      paper.dataset.tier = view.tier;
      const byLoss = [...choices].sort((a, b) => results[b].losses.joins - results[a].losses.joins);
      const contrast = byLoss.find(k => Object.keys(results[k].retained).length && !results[k].lost.length);
      examples.innerHTML = "Try " + [byLoss[0], contrast].filter(Boolean).map(k =>
        `<button type="button" class="entity-chip" data-example="${esc(k)}">${esc(name(k))} · ${results[k].lost.length ? "Support lost" : "Support retained"}</button>`).join("");
    }
    tier.value = view.tier;
    paper.value = id;
    const test = results[id];
    const lost = test?.losses;
    const notice = view.cleared ? `${name(value.id) || "The previous paper"} has no qualifying claim at ${label}. All eligible papers restored. ` : "";
    const summary = test
      ? `${name(id)} set aside at ${label}. ${lost.records} of ${base.records} directed records and ${lost.joins} of ${base.joins} combinations lose support.`
      : `All ${base.publications} papers included at ${label}. ${base.records} directed records and ${base.joins} combinations.`;
    const count = (title, key, note) => `<div><dt>${title}</dt><dd>
      <strong>${test ? `${base[key] - lost[key]} of ` : ""}${base[key]}</strong> ${test ? "retained" : "total"}
      <small>${note}</small></dd></div>`;
    const change = n => n ? `${n} lost at ${label}` : "Count unchanged";
    const pairs = lost?.joins ? `${lost.joins} lost, including ${lost.mixed_taxa} with different taxon labels` : "Count unchanged";
    const heading = test ? `<p><strong>${esc(name(id))}</strong> · ${cite(id)}</p>` : "";
    result.innerHTML = `${notice ? `<p>${esc(notice)}</p>` : ""}${heading}
      <dl class="proof-grid">
        ${count("Directed records", "records", test ? change(lost.records) : `${base.assertions} claims across ${base.publications} papers`)}
        ${count("Two-step combinations", "joins", test ? pairs : `${base.mixed_taxa} join different taxon labels`)}
        ${count("Combinations with matching taxon labels", "same_taxon", test ? change(lost.same_taxon) : "Labels can cover different animals")}
      </dl>`;
    if (test) {
      const affected = [...test.lost, ...Object.keys(test.retained)];
      const pairs = new Set(affected.map(key => {
        const { source, target } = edges.get(key);
        return JSON.stringify([source, target]);
      }));
      const grouping = pairs.size < affected.length
        ? `${affected.length} affected records cover ${pairs.size} ordered region pair${pairs.size === 1 ? "" : "s"}. ` : "";
      const rows = affected.map(key => {
        const remaining = test.retained[key]?.remaining || [];
        const removed = edges.get(key).assertions.filter(a => owners.get(a.id) === id && tierNum(a.tier) >= Number(view.tier));
        const claim = (k, text) => chip(k, text, recordName(key));
        return `<li><strong>${remaining.length ? "Still supported" : "No remaining support at " + label}</strong> ${record(key)}
          <div class="chip-list">${removed.map(a => claim(a.id, "Inspect excluded claim " + number(a.id))).join("")}
          ${remaining.map(k => claim(k, remainingLabel(k))).join("")}</div></li>`;
      });
      result.insertAdjacentHTML("beforeend", `<p>${grouping}The inspector shows the original evidence and grades.</p>
        <ul>${rows.join("")}</ul>
        <p>Other papers may support the direction with a different method, effect or grade.</p>`);
    } else {
      result.insertAdjacentHTML("beforeend", `<details><summary>${robust.records.length} of ${base.records} records keep support whichever single paper is set aside</summary>
        <p>Each has support from at least two papers at ${label}. Both steps of ${robust.joins.length} of ${base.joins} combinations meet this test.</p>
        <div class="chip-list">${robust.records.map(record).join("")}</div></details>
        <details id="paper-dependents"><summary>${base.records - robust.records.length} records depend on a single paper</summary>
        <p>Choose a record to set its only supporting paper aside at ${label}.</p></details>`);
      const single = result.querySelector("#paper-dependents");
      single.addEventListener("toggle", () => {
        if (!single.open || single.querySelector("ul")) return;
        const dependent = choices.flatMap(k => results[k].lost.map(edge => [k, recordName(edge)]));
        dependent.sort((a, b) => a[1].localeCompare(b[1]));
        const rows = dependent.map(([k, text]) => `<li><button type="button" class="entity-chip"
          data-example="${esc(k)}">${esc(text)} · ${esc(name(k))}</button></li>`);
        single.insertAdjacentHTML("beforeend", `<ul>${rows.join("")}</ul>`);
      });
    }
    bindInspectButtons(result);
    if (announce) root.querySelector('[role="status"]').textContent = notice + summary;
  }
  tier.addEventListener("change", () => draw({ tier: tier.value, id: paper.value }));
  paper.addEventListener("change", () => draw({ tier: tier.value, id: paper.value }));
  examples.addEventListener("click", e => {
    const id = e.target.closest("[data-example]")?.dataset.example;
    if (id) draw({ tier: tier.value, id });
  });
  result.addEventListener("click", e => {
    const id = e.target.closest("[data-example]")?.dataset.example;
    if (!id) return;
    draw({ tier: tier.value, id });
    paper.focus();
  });
  root.querySelector("#paper-reset").addEventListener("click", () => draw({ tier: tier.value }));
  draw({ tier: "2" }, false);
}
