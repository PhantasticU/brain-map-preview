import { esc } from "./labels.js";

const stimuli = {
  heat: "Heat", mechanical: "Mechanical pressure", electrical: "Electrical stimulation",
  laser: "Laser", varied: "Pooled stimuli", unspecified: "Stimulus unspecified in the abstract",
};

export function painContext(p) {
  return `<p class="card-sub">${esc(stimuli[p.stimulus])} · ${esc(p.contrast.replaceAll("_", " "))}</p>`;
}

function intervals(visible) {
  const pairs = visible.filter(a => a.paired_estimate);
  if (!pairs.length) return "";
  const groups = [];
  // Use a common range across the visible comparisons, always including zero.
  const values = pairs.flatMap(a => a.paired_estimate.ci);
  const min = Math.floor(10 * Math.min(-0.1, ...values)) / 10;
  const max = Math.ceil(10 * Math.max(0.5, ...values)) / 10;
  const x = v => 10 + (v - min) / (max - min) * 240;
  for (const stimulus of ["heat", "mechanical"]) {
    const series = pairs.filter(a => a.pain.stimulus === stimulus);
    if (!series.length) continue;
    const items = series.map(a => {
      const { n: people, families, outcome: measure, difference, ci: [low, high] } = a.paired_estimate;
      const label = stimuli[stimulus];
      const estimate = difference.toFixed(3);
      const interval = `[${low.toFixed(3)}, ${high.toFixed(3)}]`;
      return `<button type="button" class="pain-estimate" data-inspect="${esc(a.assertions[0].id)}"
          aria-label="Inspect ${esc(label)} ${esc(measure)}, ${esc(estimate)} SD, 95% interval ${esc(interval)}, ${esc(people)} people in ${esc(families)} families">
        <strong>${esc(measure)}</strong> <span>${esc(estimate)} &nbsp; ${esc(interval)}</span>
        <svg aria-hidden="true" viewBox="0 0 260 21">
          <path d="M10 10.5H250 M${x(0)} 0V21" stroke="var(--border-strong)" />
          <path d="M${x(low)} 10.5H${x(high)}" stroke="var(--accent)" stroke-width="3"/>
          <circle cx="${x(difference)}" cy="10.5" r="4.5" fill="var(--accent)"/>
        </svg>
        <small>${esc(people)} people · ${esc(families)} families</small>
      </button>`;
    });
    groups.push(`<section><h5>${stimuli[stimulus]}</h5>${items.join("")}</section>`);
  }
  return `<h4>How did the measures change under placebo?</h4>
    <p>PainGen · Control minus placebo. Positive values mean lower scores with placebo. The vertical mark is zero. Bars show approximate 95% intervals. Select a row to inspect the published result.</p>
    <div class="pain-comparison">${groups.join("")}</div>
    <p class="card-sub">Atlas estimates in each measure’s own standard deviations (SD) · Intervals account for related participants. The published models subtract in the opposite order.</p>
    <p><a href="#tab=research&amp;question=rq-pain&amp;origin=pain-placebo">Check the paired estimates and missing ratings</a>. The released comparison centres heat and pressure differences separately, removing the original gap between their means. Whether relief was equally large remains open.</p>`;
}

export function painPanel(visible, review, chip) {
  const ids = new Set(visible.map(a => a.id));
  const both = (a, b) => ids.has("assay-pain-" + a) && ids.has("assay-pain-" + b);
  return `<div class="reflex-panel pain-panel">
    <p><button type="button" class="entity-chip" data-inspect="pain#a1">Pain</button> is a personal experience. ${chip("nociception")} describes how the nervous system encodes potentially damaging stimuli. A scan or reflex alone cannot tell us how much pain someone feels.</p>
    ${both("electric", "reflex") ? "<p>In one experiment, people who received both suggestion and conditioning reported less pain from electrical stimulation. Their withdrawal reflex grew stronger.</p>" : ""}
    ${intervals(visible)}
    ${visible.some(a => a.level === "brain_pattern") ? `<p>The Neurologic Pain Signature (NPS) tracks stimulus strength. Researchers developed the Stimulus Intensity Independent Pain Signature (SIIPS) to capture additional variation in ratings. Both patterns can respond to stimulus intensity.</p>` : ""}
    ${both("baseline-c6", "matched-c6") ? "<p><strong>The comparator matters.</strong> In one study, activation in the same spinal region was higher with placebo than at initial baseline and lower than when researchers adjusted heat to match perceived pain.</p>" : ""}
    <details><summary>Where could descending signals change the response?</summary>
      <p>In mice, some ${chip("cutaneous_nociceptor")} fibres enter the ${chip("spinal_dorsal_horn")}. Their cell bodies lie in the ${chip("dorsal_root_ganglion")}.</p>
      <p>The ${chip("spinothalamic_tract")} is one route up to the thalamus. Separate rat experiments traced lumbar inputs to the ${chip("ventral_posterolateral_nucleus")} and a forepaw projection from there to the ${chip("primary_somatosensory_cortex")}. They sampled different body regions.</p>
      <p>Rat tracing connects the upper spinal cord to the ${chip("periaqueductal_gray")}, the midbrain to the ${chip("rostral_ventromedial_medulla")} and the medulla back to the cord. Stimulating the medulla could amplify or suppress spinal responses.</p>
      <p>${esc(review.limits)}</p>
      ${review.overlap ? `<p>${esc(review.overlap.reason)}</p>` : ""}
    </details>
  </div>`;
}
