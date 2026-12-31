import { esc } from "./labels.js";

const names = { androstenone: "Androstenone", beta_ionone: "β-ionone", acetophenone: "Acetophenone",
  cyclopentadecanone: "Cyclopentadecanone", fatty_acids: "Fatty acids", odor_panel: "Odorant panel" };

export function odorContext({ odor, genetic_variant: variant }, nodeChip) {
  const markers = variant ? ` · ${esc(variant.contrast)} · ${esc(variant.markers.join(" + "))}` : "";
  return `<p class="card-sub">${names[odor.stimulus]}${odor.receptor ? " · " + nodeChip(odor.receptor) : ""}${markers}</p>`;
}

// Use the cohort allele, not the reoriented meta-analysis sign.
function cell(a, strength = "") {
  const { beta, p, n } = a.rank_summary;
  const direction = a.assertions[0].measurement.response === "associated"
    ? (beta < 0 ? "Lower" : "Higher") : "Unclear";
  const value = p < .001 ? p.toExponential() : String(p);
  return `<button type="button" data-inspect="${esc(a.id)}">
    ${strength ? `<small>${strength} concentration</small>` : ""}${direction}${direction === "Unclear" ? "" : " rank"}
    <small>n = ${n.toLocaleString("en-US")} <span>p = ${value}</span></small>
    <span class="sr-only">Inspect ${esc(a.label)}</span></button>`;
}

function rankTable(rows) {
  const groups = new Map();
  for (const a of rows) {
    const key = a.odor.stimulus + a.level;
    if (!groups.has(key)) groups.set(key, {});
    groups.get(key)[a.odor.protocol] = a;
  }
  return `<section class="odor-ranks">
    <h4>How did the two groups compare?</h4>
    <p>Researchers ranked each person’s ratings of strength and pleasantness. The table shows how a copy of one genetic variant (allele) relates to each rank. Select a result to inspect the study.</p>
    <table><thead><tr><th scope="col">Odour and rating</th><th scope="col">Tangshan<small>10 stimuli · pens</small></th>
      <th scope="col">New York<small>90 stimuli · vials</small></th></tr></thead>
      <tbody>${[...groups.values()].map(({ discovery: d, validation, low, high }) => `<tr>
        <th scope="row">${names[d.odor.stimulus]} · ${d.level === "odor_intensity" ? "intensity" : "pleasantness"}
          <small>${esc(d.genetic_variant.gene)} · ${d.rank_summary.effect_allele} allele</small><small>${esc(d.genetic_variant.markers.join(" + "))}</small></th>
        <td>${cell(d)}</td><td>${validation ? cell(validation) : cell(low, "Lower") + cell(high, "Higher")}</td>
      </tr>`).join("")}</tbody>
    </table>
    <p class="card-sub">Higher and lower mark nominal associations (p < 0.05, before adjusting for multiple tests). Unclear means the comparison missed that threshold. The p-value gives no effect size. The panels used different scales and delivery methods.${rows.some(a => a.odor.protocol === "low") ? " The same panel tested two vial concentrations." : ""}</p>
    <a href="#tab=research&amp;question=rq-olfaction&amp;origin=smell-validation" data-review-target="research-analysis">Check how the number of ratings changes the pooled results</a>
  </section>`;
}

function choices(a) {
  const r = a.discrimination_summary;
  return `<div><strong>${r.above} of ${r.people}</strong> people scored above half for ${names[a.odor.stimulus].toLowerCase()}.
    <small>${r.correct} correct choices in ${r.trials.toLocaleString("en-US")} trials · ${(r.person_mean * 100).toFixed(1)}% mean accuracy per person</small></div>`;
}

const focus = {
  androstenone: "How do the RT and WM forms of OR7D4 relate to detection, strength and pleasantness? Each study measured a different part of this question.",
  beta_ionone: "Does the OR5A1 variant that tracks how easily people detect β-ionone also predict how much they like it?",
  acetophenone: "Five people made repeated judgments about pairs of samples. How many people scored above half?",
  cyclopentadecanone: "Trained participants distinguished two forms of this musk. In cells, researchers found no clear sensitivity difference at the human receptor OR5AN1. Neither test reveals whether the receptor senses vibrations.",
  fatty_acids: "How does changing the binding pocket of OR51E2 affect which fatty acids activate the receptor?",
  odor_panel: "Can one receptor recognise several molecules? Can a single molecule activate several receptors? This experiment tested both questions in mouse sensory neurons.",
};

export function olfactionPanel(odor, visible, review, nodeChip) {
  const ranks = visible.filter(a => a.rank_summary);
  const tests = visible.filter(a => a.discrimination_summary);
  return `<p>${esc(focus[odor] ?? review.answer)}</p>
    <details class="smell-guide"><summary>Competing explanations for smell</summary>
      <p><strong>Recognition.</strong> A molecule can fit a receptor through several chemical contacts. Changing the pocket of ${nodeChip("or51e2")} altered which fatty acids activated it. This tests one receptor and one family of molecules.</p>
      <p><strong>Vibration.</strong> One proposal is that receptors sense molecular vibrations through electron transfer. Replacing hydrogen with heavier deuterium changes vibrations and can change other chemical properties. Trained participants distinguished two forms of a musk. A cell study found no clear sensitivity difference at ${nodeChip("or5an1")}. Neither experiment measured electron transfer.
      <a href="#tab=systems&amp;system=olfaction&amp;odor=cyclopentadecanone">Compare the two musk tests</a>.</p>
      <p><strong>Combinations.</strong> A receptor can contribute strongly while other receptors respond to the same molecule. Mouse sensory cells show overlapping responses. A group difference in people cannot establish a dedicated route for one smell.
      <a href="#tab=systems&amp;system=olfaction&amp;odor=odor_panel">See the mouse experiment</a>.</p>
    </details>
    <details class="smell-guide"><summary>From the nose to piriform cortex</summary>
      <p>In the ${nodeChip("olfactory_epithelium")}, sensory neurons send fibres to the ${nodeChip("olfactory_bulb")}. A micrograph shows a local contact on a ${nodeChip("mitral_cell")} in an ${nodeChip("olfactory_glomerulus")}. The receptor is unknown.</p>
      <p><a href="#tab=tracer&amp;src=olfactory_sensory_neuron&amp;tgt=piriform_cortex&amp;species=NCBITaxon%3A9606&amp;hops=2&amp;tier=1">Trace the human structural route</a>. Diffusion MRI required interpolation across signal gaps in most participants. It cannot identify the destination of that particular cell.</p>
      <p>Mouse reconstructions distinguish <a href="#tab=tracer&amp;src=mitral_cell&amp;tgt=piriform_cortex&amp;species=NCBITaxon%3A10090&amp;hops=1&amp;tier=1">mitral</a> and <a href="#tab=tracer&amp;src=tufted_cell&amp;tgt=piriform_cortex&amp;species=NCBITaxon%3A10090&amp;hops=1&amp;tier=1">tufted cell projections</a>. Their direction applies to the mouse observations.</p>
    </details>
    ${ranks.length ? rankTable(ranks) : ""}
    ${tests.length ? `<section class="odor-tests"><h4>Can people tell isotope forms apart?</h4>
      ${tests.map(choices).join("")}
      <p class="card-sub">Counts use the corrected tables. Each person made repeated choices.${tests.length > 1 ? " The tasks and training differed." : ""}
      <a href="#tab=research&amp;question=rq-olfaction&amp;origin=pmid-23372854" data-review-target="reading-assay-smell-acetophenone#a1-gane2013">Review the correction</a>.</p></section>` : ""}`;
}
