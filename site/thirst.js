import { externalLink } from "./links.js";

// Keep the axis limits fixed across populations and alignments. The workbook samples at 1 Hz.
const fmt = n => (n >= 0 ? "+" : "") + n.toFixed(2).replace("-", "−");

function plot(seconds, curves, cue) {
  const x = s => 36 + (s + 20) * 5.5;
  const y = v => 74 - v * 19;
  const points = data => data.map((v, i) => x(seconds[i]) + "," + y(v).toFixed(2)).join(" ");
  const [first, last] = cue ? [1, 4] : [-3, -1];
  return `<svg viewBox="0 0 496 227" role="img" aria-label="Mean calcium signal from 20 seconds before to 60 seconds after ${cue ? "bowl placement" : "drinking onset"}. Solid blue for saline, dashed amber for CNO. Shading marks the selected interval.">
    <rect x="${x(first)}" width="${(last - first)*5.5}" y="24" height="164" fill="var(--accent)" opacity=".13"/>
    ${[2,0,-2,-4,-6].map(v => `<line x1="36" y1="${y(v)}" x2="476" y2="${y(v)}" stroke="${v ? "var(--border)" : "var(--border-strong)"}"/>
      <text x="26" y="${y(v)+4}" text-anchor="end">${v}</text>`).join("")}
    ${[-20,0,20,40,60].map(v => `<text x="${x(v)}" y="211" text-anchor="middle">${v}s</text>`).join("")}
    <line x1="${x(0)}" x2="${x(0)}" y1="21" y2="188" stroke="currentColor" stroke-dasharray="2 3"/>
    <text x="${x(0)}" y="15" text-anchor="middle">${cue ? "Bowl placed" : "Drinking starts"}</text>
    <g fill="none" stroke-width="2.7" stroke-linejoin="round">
      <polyline stroke="var(--accent)" points="${points(curves.saline)}"/>
      <polyline stroke="var(--warn)" stroke-dasharray="7 3" points="${points(curves.cno)}"/>
    </g></svg>`;
}

function replay({ anchor, population }, data) {
  const cue = anchor === "cue";
  const group = data.cohorts[population];
  const name = population === "vgat" ? "Vgat" : "Vglut2";
  const { primary, before_drink, adjacent, placebo, after_drink } = group.settings;
  const window = cue ? primary : before_drink;
  const timing = cue ? "1–4 s after the bowl appeared" : "Seconds −3 to −1 before drinking";
  return `<section class="thirst-replay">
    <h3>What changed before the first drink?</h3>
    <p>Researchers recorded calcium in vasopressin cells in the mouse supraoptic nucleus.
      They used clozapine N-oxide (CNO) to inhibit ${name} neurons across two sites, MnPO and OVLT. Each mouse also received saline on other trials. This signal cannot tell us how much hormone reached the blood.</p>
    <div class="thirst-grid">
      <div>
        <p class="card-sub">Mean change in fluorescence · percentage points of ΔF/F</p>
        ${plot(data.seconds, group.curves[anchor], cue)}
      </div>
      <div class="thirst-summary" data-readout>
        <strong>${timing}</strong>
        <p><span class="thirst-saline">Saline ${fmt(window.saline)}</span>
          <span class="thirst-cno">CNO ${fmt(window.cno)}</span></p>
        <b>${fmt(window.difference)} pp</b>
        <p>CNO minus saline · the signal was higher with CNO in ${window.positive} of ${group.n} mice.</p>
        <p class="card-sub">${group.trials.saline + group.trials.cno} trials · ${group.n} mice · ${name} group</p>
      </div>
    </div>
    <p>${cue ? `The shaded interval ends before every recorded drinking onset in this group. Drinking began ${group.latency_range.map(v => v.toFixed(2)).join("–")} seconds after placement.`
      : "Each trace now lines up with the whole second at or just before recorded drinking onset. The bowl appeared at different times on this axis. The shaded interval covers the last three whole seconds before zero."}
      Approach movements and learned cues could both contribute.</p>
    <details class="thirst-checks"><summary>How much does the baseline matter?</summary>
      <p>Take the first four seconds after bowl placement. Using seconds −20 to −5 as the baseline gives
      <strong>${fmt(primary.difference)} pp</strong>. Moving the baseline to −4 to −1 seconds gives
      <strong>${fmt(adjacent.difference)} pp</strong>. The two treatments already differ by ${fmt(placebo.difference)} pp in those four pre-bowl seconds.</p>
      <p>For seconds +1 to +10 after drinking starts, the difference is ${fmt(after_drink.difference)} pp.
      These exploratory windows cannot establish that an effect belongs exclusively to one phase. <a href="#tab=research&amp;question=rq-thirst&amp;check=robust-thirst-phase">Compare the Vgat phases directly</a>.
      We averaged trials within each mouse before comparing treatments.</p>
      <p class="card-sub">Adapted from ${externalLink("https://elifesciences.org/articles/66609#fig5", "Kim et al. (2021), Fig. 5")}
      under ${externalLink("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0")}. A separate check matched all 71 heatmap rows in panel k to seven Vgat mouse IDs, though the caption lists six.
      In panel b, 11 of 73 rows have no match among the released Vglut2 trials. This replay uses the available 62.
      <a href="#tab=research&amp;question=rq-thirst">Review the row counts</a>. <a href="#tab=research&amp;question=rq-thirst&amp;check=robust-thirst-timing">Compare timing checks</a></p>
    </details>
  </section>`;
}

export function thirstPanel(view, visible, node, data) {
  const has = level => visible.some(a => a.level === level);
  const cells = has("population_calcium");
  const ratings = has("thirst_rating") || has("plasma_vasopressin");
  return `<div class="thirst-panel">
    ${cells ? replay(view, data) : ""}
    <div class="thirst-sequence">
      ${cells || has("water_intake") ? `<div><h4>Mouse · water or salt?</h4>
        <p>${cells ? "Subfornical activity fell during drinking, then rebounded after saline. In the stomach, water lowered the signal and concentrated saline raised it." :
          "After gastric salt the investigators saw more drinking in dehydrated mice. They detected no increase in hydrated mice."}</p></div>` : ""}
      ${ratings ? `<div><h4>Human · relief and hormone</h4><p>People reported less thirst after gargling or taking small sips.
        Neither study detected a corresponding drop in plasma vasopressin for those comparisons.</p></div>` : ""}
      ${has("plasma_osmolality") ? `<div><h4>Blood · a different clock</h4>
        <p>Mouse blood sampling followed 24 hours of water restriction. The first-lick recordings followed 48 hours.
        In people, sampling at the end of drinking after exercise cannot tell us which signal changed first.</p></div>` : ""}
    </div>
    ${cells ? `<details class="thirst-route"><summary>Which mouse connections did the studies test?</summary>
      <p>The ${node("lamina_terminalis")} network includes the ${node("subfornical_organ")} (SFO), ${node("median_preoptic_nucleus")} (MnPO) and ${node("organum_vasculosum_of_lamina_terminalis")} (OVLT).
      Tracing links SFO neurons to both preoptic targets. A subset of MnPO neurons sends inhibitory feedback to the SFO.</p>
      <p>Inputs from the SFO reach ${node("vasopressin")} cells in the ${node("supraoptic_nucleus")}.
      The bowl experiment cannot assign a joint effect to either MnPO or OVLT alone.</p></details>` : ""}
  </div>`;
}
