// Keep identical information in text and in the aligned estimate plots.
import { externalLink } from "./links.js";
import { esc } from "./labels.js";

const kinds = {
  sensitivity: "Method sensitivity", diagnostic: "Diagnostic check", subgroup: "Different groups",
  replication: "Replication comparison", recovery: "Known-truth simulation", supplementary: "Different quantities",
};
const membership = {
  same: "Same sample", mixed: "Some samples change", changed: "Sample changes", unknown: "Sample overlap uncertain",
};

// Follow the active measurement. The sensitivity check and the main table
// can address different evidence under the same research question.
const measurementNotes = {
  "rq-csf": "This neck scan measures a change in MRI signal relative to muscle. The percentage cannot tell us how much material sleep cleared from the brain.",
  "rq-ibl": "These scores compare how well models predict mouse choices. A better prediction alone cannot identify the strategy a mouse used.",
  "rq-olfaction": "This analysis tests an association between genetic variants and odour ratings. It cannot establish what caused an individual rating.",
  "rq-pain": "The estimates compare placebo and control for each measure separately. A change in reported pain need not imply a change in the measured brain response.",
  "rq-pupil": "These ratios compare pupil responses when light enters the same eye or the other eye. They cannot locate the underlying neural connections.",
  "rq-thirst": "These recordings track activity in mouse neurons around drinking. The signal alone cannot tell us when a person feels less thirsty.",
  "robust-smell-tracts": "This counts people in whom MRI detected a possible anatomical route. It cannot explain differences in how a molecule smells.",
  "robust-smell-isotopes": "This task tests whether participants distinguish two samples. Accuracy alone cannot identify the underlying receptor mechanism.",
  "robust-pain-placebo": "This is a brain imaging measure during mechanical stimulation. It does not measure how much pain a participant reported.",
  "robust-pain-scale": "These are differences in pain ratings. Changing how ratings are scaled can change the apparent comparison between stimuli.",
  "robust-pupil-diameter": "These are direct responses in the illuminated eye across different age groups. They cannot explain how the other pupil responds.",
  "robust-pupil-offset": "This measures constriction after the light goes out. It cannot identify the pathway that coordinates the two pupils.",
};

export function measurementScope(id) {
  const note = measurementNotes[id];
  return note ? `<p class="measurement-scope"><strong>What this measures</strong> · ${esc(note)}</p>` : "";
}

function number(value) {
  // Significant digits keep small bounds and probabilities distinct from zero.
  const n = Number.isInteger(value) ? value : Number(value.toPrecision(4));
  return String(n).replaceAll("-", "−");
}

function comparison(c) {
  const values = c.settings.flatMap(s => [s.value, s.lower, s.upper, s.expected]).filter(Number.isFinite);
  const min = Math.min(...values), max = Math.max(...values);
  const at = x => min === max ? 50 : 4 + 92 * (x - min) / (max - min);
  const scale = min === max ? "Same value" : `<span>${number(min)}</span><span>${number(max)}</span>`;
  const mark = (x, cls) => `<i class="${cls}" style="left:${at(x)}%"></i>`;
  const zero = min <= 0 && max >= 0 ? mark(0, "check-zero") : "";
  const counts = c.settings.some(s => s.n !== undefined);
  const influence = c.settings.some(s => s.omission_min !== undefined);
  const recovery = c.kind === "recovery";
  return `<table class="check-table">
    <caption>${esc(c.endpoint)} <span>· ${esc(c.unit)}</span></caption>
    <thead><tr><th scope="col">Setting</th>
      ${counts ? `<th scope="col">${recovery ? "Fits" : "n"}</th>` : ""}
      <th scope="col" class="check-plot" aria-hidden="true">${scale}</th>
      <th scope="col">${recovery ? "Recovered" : "Value"}${c.interval ? " · range" : ""}</th></tr></thead>
    <tbody>${c.settings.map(s => `<tr>
      <th scope="row">${esc(s.label)}${recovery ? `<small>Imposed slope ${number(s.expected)}</small>` : ""}</th>
      ${counts ? `<td>${s.n ?? "Unknown"}</td>` : ""}
      <td class="check-plot" aria-hidden="true"><div class="check-track">${zero}
        ${s.lower === undefined ? "" : `<i class="check-band" style="left:${at(s.lower)}%;width:${at(s.upper)-at(s.lower)}%"></i>`}
        ${recovery ? mark(s.expected, "check-truth") : ""}${mark(s.value, "check-point")}
      </div></td>
      <td><b>${number(s.value)}</b>
        ${s.lower === undefined ? (c.interval ? "<small>No interval</small>" : "") : `<small>${number(s.lower)} to ${number(s.upper)}</small>`}
        ${s.omission_min === undefined ? "" : `<small>Omit one · ${number(s.omission_min)} to ${number(s.omission_max)}</small>`}
        ${recovery ? `<small>Monte Carlo SE ${number(s.mcse)}</small>` : ""}</td></tr>`).join("")}</tbody>
    </table>
    ${influence ? '<p class="card-sub">“Omit one” gives the smallest and largest estimates after removing one observation at a time. It measures influence and has no confidence level.</p>' : ""}
    ${c.interval ? `<p class="card-sub">${esc(c.interval)}${recovery ? ' <span class="check-key">Diamonds mark the imposed slopes.</span>' : ""}</p>` : '<p class="card-sub">No interval is available for this comparison. The spread across settings does not measure sampling uncertainty.</p>'}`;
}

export function robustnessPanel(report, selected) {
  const missing = report.unchecked_analyses?.length
    ? `<p>Still untested · ${report.unchecked_analyses.map(esc).join(", ")}</p>` : "";
  const c = report.checks?.find(c => c.id === selected) || report.checks?.[0];
  if (!c) return `<p>${report.status === "awaiting_review"
    ? "Awaiting review. Analytical checks follow the source review."
    : "No analytical check has been recorded for this review."}</p>${missing}`;
  const rights = c.attribution;
  const targets = [c.target, ...(c.related_targets || [])];
  return `<h4>${esc(c.choice)}</h4>
    ${measurementScope(c.id) || measurementScope(c.question)}
    <div class="proof-row"><span class="pill pill-neutral">${kinds[c.kind]}</span>
      <span class="pill pill-neutral">${membership[c.membership]}</span></div>
    <p>${esc(c.sample)}</p>
    ${comparison(c)}
    <p class="check-reading">${esc(c.interpretation)}</p>
    <p><strong>Still to test</strong> · ${esc(c.next)}</p>
    <p class="card-sub">Exploratory comparison · Source verification and human applicability are assessed separately.</p>
    ${missing}
    <details><summary>Inspect the evidence and calculation</summary>
      <p>${targets.map(t => `<button class="entity-chip" type="button" data-inspect="${esc(t)}">${esc(t)}</button>`).join(" ")}</p>
      <p>Analysis <code>${esc(c.analysis)}</code> · Checked ${esc(c.date)}</p>
      <p><code>python tools/robustness.py --preview ${esc(c.id)}</code></p>
      <p class="card-sub">Input and result SHA-256 · <code>${esc(c.binding_sha256)}</code></p>
    </details>
    ${rights ? `<p class="card-sub">${externalLink(rights.source, rights.credit)}
      ${externalLink(rights.url, "CC BY-NC 4.0")}. ${esc(rights.changes)}</p>` : ""}`;
}
