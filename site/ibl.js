import { esc } from "./labels.js";

const models = [
  ["choice", "Recent choices"],
  ["stimulus", "Recent targets"],
  ["observer", "Block rules"],
  ["repeat", "Last choice"], ["fixed", "Fixed bias"], ["sensory", "Cue only"],
];
const strokes = [["accent", ""], ["warn", "7 4"], ["ok", "2 3"]];
function readout(i, label, value) {
  return `<div class="ibl-key" style="color:var(--${strokes[i][0]})"><span><span aria-hidden="true">${["━━", "╍╍", "····"][i]}</span> ${label}</span><b>${pct(value)}</b></div>`;
}
const tests = {
  session: "Fit each mouse on its other sessions, which can include later sessions.",
  forward: "Fit each mouse using only its earlier sessions, then test its next session.",
  mouse: "Exclude the test mouse from the training mice.",
  lab: "Exclude the entire test lab. Other labs can share its schedules.",
  schedule: "Exclude every session with the same stimulus schedule. Other sessions can include the same mouse.",
  joint: "Exclude every session from the same lab or with the same stimulus schedule.",
};
const pct = value => (100 * value).toFixed(1) + "%";
const offset = t => t === 0 ? "Switch" : t > 0 ? "+" + t : "−" + Math.abs(t);
const side = value => value > 0 ? "Right" : value < 0 ? "Left" : "No response";
const count = n => n.toLocaleString("en-US");

function chart(times, selected, lines, responses) {
  const x = t => 46 + (t - times[0]) * 16;
  const y = p => 146 - p * 124;
  const label = responses ? "Predicted probability of a right response. Dots at top and bottom show right and left choices."
    : "Accuracy, choices of the more likely side and targets assigned there, averaged across mice at zero contrast.";
  return `<svg viewBox="0 0 450 183" role="img" aria-label="${label} Use the trial slider to inspect values.">
    <rect x="38" y="17" width="80" height="134" fill="var(--surface-alt)"/>
    <rect x="${x(selected)-7}" y="17" width="14" height="134" fill="var(--accent-soft)"/>
    ${[0, .5, 1].map(p => `<path d="M38 ${y(p)}h400" stroke="var(--border-strong)" stroke-dasharray="${p === .5 ? "4 4" : "none"}"/>
      <text x="35" y="${y(p)+5}" text-anchor="end">${p*100}%</text>`).join("")}
    ${[-5, 0, 5, 10, 15, 19].map(t => `<text x="${x(t)}" y="178" text-anchor="middle">${offset(t)}</text>`).join("")}
    <path d="M118 15v138" stroke="var(--ink-muted)" stroke-dasharray="3 3"/>
    <path d="M${x(selected)} 14v140" stroke="var(--ink)"/>
    ${lines.map((values, i) => {
      const [color, dash] = strokes[i];
      const points = times.map((t, j) => `${x(t)},${y(values[j])}`).join(" ");
      return `<g stroke="var(--${color})"><polyline points="${points}" fill="none" stroke-width="2.5" stroke-dasharray="${dash || "none"}"/>
        ${times.map((t, j) => t === selected || (!responses && i === 0)
          ? `<circle cx="${x(t)}" cy="${y(values[j])}" r="${t === selected ? 4.5 : 2.5}" fill="var(--${color})"/>` : "").join("")}</g>`;
    }).join("")}
    ${responses ? responses.map((action, j) => action
      ? `<circle cx="${x(times[j])}" cy="${action > 0 ? 8 : 158}" r="3.7" fill="var(--ink)"/>`
      : `<text x="${x(times[j])}" y="12" text-anchor="middle">×</text>`).join("") : ""}
  </svg>`;
}

function replay(view, data) {
  const { shift, recovery: r } = data.behavior;
  const t = Number(view.trial), i = r.offsets.indexOf(t);
  const w = data.models.windows.find(item => item.mouse === view.animal);
  if (!w) return `<section class="ibl-box">
    <h4>When the more likely side switches</h4>
    <p>Mice turned a wheel to report a target on the left or right. The more likely side changed without warning.
    On trials with no visible target, mice chose right ${pct(shift.left)} of the time in left-biased blocks and ${pct(shift.right)} in right-biased blocks.</p>
    <div class="ibl-pair">
      <div><strong>Trials with no visible cue</strong> · position from switch
        ${chart(r.offsets, t, [r.accuracy, r.favoured_choice, r.favoured_target])}
      </div>
      <div class="ibl-readout" data-readout>
        <span>${offset(t)} · ${r.mice[i]} mice · ${r.observations[i]} responses</span>
        <strong style="color:var(--accent)">${pct(r.accuracy[i])} correct</strong>
        ${readout(1, "Chose more likely side", r.favoured_choice[i])}
        ${readout(2, "Target on that side", r.favoured_target[i])}
        <p>The solid line tracks accuracy. The more likely side has an 80% chance on each trial. The targets actually assigned there vary across positions.</p>
        <a href="#tab=systems&amp;system=decision_making&amp;animal=M001&amp;trial=3">Inspect one choice where the models disagree →</a>
      </div>
    </div>
    <p>Trial 0 starts the new block. Each responding mouse has equal weight at each position.
    <a href="#tab=systems&amp;system=decision_making&amp;trial=7">See trial +7</a>, where the average mouse chose the more likely side over half the time, yet accuracy fell below half.</p>
    <p class="card-sub">Across ${count(r.switches)} switches, ${count(r.unique_trials)} distinct responses contributed to overlapping windows.
    Our group time constants were ${r.full_tau.toFixed(2)} trials for accuracy and ${r.choice_tau.toFixed(2)} for choosing the more likely side.
    Dropping one schedule at a time gave accuracy fits from ${Math.min(...Object.values(r.drop_schedule)).toFixed(2)} to ${Math.max(...Object.values(r.drop_schedule)).toFixed(2)} trials.
    The paper reports 4.97 for accuracy. <a href="#tab=research&amp;question=rq-ibl&amp;origin=ibl-schedules">Review the fit and its limits</a>.</p>
  </section>`;
  // The public example stores offsets −10 through +20. Match the plotted group window.
  const rows = r.offsets.map(t => w.rows[t + 10]);
  const [right, contrast, action, target, ...estimates] = rows[i];
  const cue = contrast ? `${side(contrast)} · ${Math.abs(contrast)*100}% contrast` : "No visible cue";
  return `<section class="ibl-box">
    <h4>Mouse ${esc(w.mouse)} · first reversal in ${esc(w.session)}</h4>
    <p>Each line predicts a right response from the current cue and earlier trials. The dots show actual choices above (right) or below (left) the plot. A cross marks a missed response.</p>
    <div class="ibl-pair">
      <div><strong>Chance of choosing right</strong> · trial from switch
        ${chart(r.offsets, t, estimates.map((_, j) => rows.map(row => row[j+4])), rows.map(row => row[2]))}
      </div>
      <div class="ibl-readout" data-readout>
        <span>${offset(t)} · trial ${w.switch + t} · ${pct(right)} chance of a right target</span>
        <strong>${cue}</strong>
        ${estimates.map((p, j) => readout(j, models[j][1], p)).join("")}
        <div>Response · <b>${side(action)}</b> &nbsp; Target · <b>${side(target)}</b></div>
      </div>
    </div>
    <p class="card-sub">Lab ${esc(w.lab)} · schedule ${esc(w.schedule)} · The assigned odds and target are shown for context. This replay is retrospective. These examples keep the parameter weights from this mouse’s later sessions fixed. Changing the group test leaves these predictions fixed.</p>
  </section>`;
}

function comparison(split, data, method) {
  const s = data.models.splits[split];
  return `<section class="ibl-box">
    <h4>Which model best predicts a held-out session?</h4>
    <p>${tests[split]} The test covers ${count(s.trials)} responses in ${s.sessions} sessions from ${s.mice} mice.</p>
    <p>“All” scores each session as a sequence. One parameter draw is shared across responses. The other columns show how selected responses contributed to that score. Each prediction uses only earlier responses from the test session.</p>
    <table class="ibl-models"><caption>Whole session and subsets · average log loss in nats per response · lower is better</caption>
      <thead><tr><th scope="col">Model</th><th scope="col">All</th><th scope="col">No cue</th><th scope="col">After error</th><th scope="col">No cue after switch</th></tr></thead>
      <tbody>${models.map(([key, label]) => `<tr><th scope="row">${label}</th>${[s.sequence_loss[key], ...s.conditional_loss[key]].map(v => `<td>${v.toFixed(4)}</td>`).join("")}</tr>`).join("")}</tbody>
    </table>
    <p>Across all responses, recent choices beat recent targets for ${s.choice_better.stimulus} of ${s.mice} mice
    and on average in ${s.labs.filter(lab => lab.loss.choice < lab.loss.stimulus).length} of ${s.labs.length} labs.
    The last column covers ${count(s.reversal_zero)} responses with no visible cue in the first 20 trials after a switch.</p>
    <details class="ibl-methods"><summary>What could carry over between sessions?</summary>
      <p>The protocol reuses 12 stimulus schedules. Labs can share the same order of targets and contrasts. Choose “Lab and schedule” to test transfer to both at once.</p>
      <p>Models can use earlier responses or feedback in the test session. A miss yields no response to score. “No cue” includes ${count(s.zero)} responses and “After error” includes ${count(s.after_error)}. These subsets can overlap.</p>
      <p>${esc(method)}</p>
      <p>Across the 107 repeat mice, recent choices led three models for ${data.models.loo_predictive_best.choice} mice on held-out sessions and
        ${data.models.joint.best.choice} mice on whole-mouse grid evidence. Only the latter informs our model frequency estimate
        (${(100*data.models.joint.frequency.choice).toFixed(2)}% under this grid prior).</p>
    </details></section>`;
}

function regions(data, nodeChip) {
  const r = data.regions;
  return `<section class="ibl-box">
    <h4>Before the cue · mouse recordings</h4>
    <p>Could a decoder recover the target probability estimated from task rules and earlier targets? In the authors’ spiking data, ${r.significant} of ${r.scored} regions passed a regional test at P &lt; 0.05 without correction across regions. Another ${r.missing} had no score.</p>
    <table class="ibl-regions"><caption>Four examples from the published table · no refit of spikes</caption>
      <thead><tr><th scope="col">Area</th><th scope="col">Corrected R²</th><th scope="col">Passed test</th></tr></thead>
      <tbody>${r.selected.map(a => `<tr><th scope="row">${nodeChip(a.node)} ${esc(a.area)}</th><td>${a.score.toFixed(4)}</td><td>${a.significant ? "Yes" : "No"}</td></tr>`).join("")}</tbody>
    </table><p class="card-sub">Scores subtract a simulated baseline. Even a positive score can miss the threshold. Decoding alone cannot establish where the estimate is computed or how the mouse uses it.</p>
  </section>`;
}

export function decisionPanel(view, visible, review, nodeChip, data) {
  const includes = level => visible.some(a => a.level === level);
  const human = visible.filter(a => a.species === "NCBITaxon:9606");
  return `<div class="ibl-panel">
    ${includes("choice_behavior") ? replay(view, data) : ""}
    ${includes("choice_model") ? comparison(view.holdout, data, review.analysis.method) : ""}
    ${includes("neural_decoding") ? regions(data, nodeChip) : ""}
    ${human.length ? `<p class="proof-row"><strong>Compare with people</strong>
      ${human.map(a =>
        `<button type="button" class="entity-chip" data-inspect="${esc(a.id)}">${esc(a.label)}</button>`).join("")}</p>` : ""}
    <p>${esc(review.limits)} ${esc(review.overlap?.reason ?? "")}</p>
  </div>`;
}
