import { esc } from "./labels.js";
import { routeCaveat } from "./studies.js";

export function pupilContext(p) {
  const names = { either: "one eye", left: "left eye", right: "right eye", both: "both eyes",
    same: "illuminated eye", fellow: "other eye", unspecified: "side unspecified" };
  return `<p class="card-sub">Light · ${names[p.stimulus]} &nbsp; Recording · ${names[p.recorded]}</p>
    <p>${esc(p.window)} · ${esc(p.metric)}</p>`;
}

// A common linear scale for both pupils and both measurements. The iris is illustrative.
export function pupilDrawing(eye, r) {
  const radius = mm => (mm * 9).toFixed(2);
  const fibres = Array.from({ length: 96 }, (_, i) =>
    `<path transform="rotate(${3.75*i})" d="M0 51 Q${2+(i%5)} 39 0 ${20+i%9} T0 11"
      stroke="${["#9dcca7", "#245961", "#a8c9b3", "#163b42", "#e0bf77"][i%5]}" stroke-width="${.6+(i%4)*.5}"/>`);
  return `<svg aria-hidden="true" viewBox="-71 -62 142 124" focusable="false">
    <defs><radialGradient id="iris-${eye}"><stop stop-color="#102c34"/><stop offset=".39" stop-color="#a6884f"/>
      <stop offset=".62" stop-color="#56877a"/><stop offset=".88" stop-color="#316568"/><stop offset="1" stop-color="#14323c"/>
    </radialGradient></defs>
    <circle r="54" fill="url(#iris-${eye})" stroke="#142d34" stroke-width="2"/>
    <g fill="none" opacity=".52">${fibres.join("")}</g>
    <circle class="pupil-rest" r="${radius(r.rest_mm)}" stroke="#0c2934" stroke-width="2.8" fill="none"/>
    <circle r="${radius(r.rest_mm)}" stroke="#fcf2d3" stroke-dasharray="3 2" stroke-width="1.7" fill="none"/>
    <circle class="pupil-min" r="${radius(r.minimum_mm)}" fill="#08131b" stroke="#192c2c"/>
    <circle cx="-6" cy="-6" r="2.7" fill="#fff" opacity=".8"/>
  </svg>`;
}

// Table 2 groups by the pupil recorded. For a fixed light, the opposite
// pupil's value comes from the other record's consensual column.
function pairedStudy(visible) {
  const study = id => visible.find(a => a.id === id);
  const patient = study("assay-plr-cases"), control = study("assay-plr-controls");
  const cases = patient?.assertions.find(c => c.id === "assay-plr-cases#a1");
  const controls = control?.assertions.find(c => c.id === "assay-plr-controls#a1");
  if (!cases || !controls || !patient.pupil_pairs || !control.pupil_pairs) return "";
  const [a, b] = patient.pupil_pairs, [ca, cb] = control.pupil_pairs;
  const discrepancy = ca.contralateral;
  const value = (v, role) => `<td><strong>${v.toFixed(1)}</strong> mm<small>${role}</small></td>`;
  const matrix = (first, second, title, source) => `<div>
    <table><caption>${title}</caption>
      <thead><tr><th scope="col">Eye lit</th><th scope="col">Pupil A</th><th scope="col">Pupil B</th></tr></thead>
      <tbody>
        <tr><th scope="row">A</th>${value(first.direct, "Direct")}${value(second.consensual, "Consensual")}</tr>
        <tr><th scope="row">B</th>${value(first.consensual, "Consensual")}${value(second.direct, "Direct")}</tr>
      </tbody>
    </table>
    <button type="button" class="entity-chip" data-inspect="${esc(source.id)}">Inspect ${title} · ${esc(source.tier)}</button>
  </div>`;
  return `<details id="pupil-pairs">
    <summary>What changes when the light switches sides in optic neuropathy?</summary>
    <p><strong>Separate study · Schmidt et al. 2018, Table 2.</strong> In 17 people with one-sided optic neuropathy and a clinically detectable relative afferent pupillary defect,
      both pupils showed less mean constriction when the affected eye received light. The selectors above apply only to the 2017 study.</p>
    <p><strong>A</strong> is the affected side and <strong>B</strong> the fellow side. For the 17 matched controls, A and B identify the corresponding sides.
      Read across a row to hold the light fixed. Each cell is a mean from sequential recordings.</p>
    <div class="pupil-layout pupil-matrices">
      ${matrix(a, b, "Cases", cases)}${matrix(ca, cb, "Controls", controls)}
    </div>
    <p><strong>Read down the Pupil A column in the Cases table.</strong> Dividing the displayed means gives ${a.consensual.toFixed(1)} / ${a.direct.toFixed(1)} = ${esc(a.ratio_of_means)} after rounding.
      The study averaged each person’s ratio and reported ${a.mean_ratio.toFixed(1)}. The two calculations weight people differently.</p>
    <p>The controls came from the earlier 100 adults. For control pupil A with B lit, ${ca.rest.toFixed(1)} mm at rest minus ${discrepancy.minimum.toFixed(1)} mm gives ${esc(discrepancy.subtracted)} mm. The table reports ${ca.consensual.toFixed(1)} mm.${discrepancy.compatible ? "" : " Rounding alone cannot explain the gap if the same recordings, weights and baseline were used."}</p>
    <a href="#tab=research&amp;question=rq-pupil&amp;origin=pupil-ratios">Compare the two ways of averaging →</a>
  </details>`;
}

function routeGuide(steps, view, chip, links) {
  const source = ({ target, label, tier }) =>
    `<button type="button" class="entity-chip" data-inspect="${esc(target)}">${esc(label)} <small>Source ${esc(tier)}${tier === "T1" ? " · Unverified" : ""}</small></button>`;
  return `<details class="pupil-route">
    <summary>Follow the signal · From one retina to both pupils</summary>
    <p class="study-verification"><strong>Route claims</strong> ${esc(routeCaveat(steps.flatMap(step => step.sources)))}</p>
    <p>Two opportunities to reach both sides help explain the response. First, one retina supplies both sides of the midbrain. Then each side can recruit both motor groups. Each eye has its own final motor pathway.</p>
    <p class="card-sub">The model combines studies. Select a source to see the exact claim and its verification tier. The eye and age controls change the measurements above only.</p>
    ${links}
    <ol>${steps.map(step => `<li>
      <h5>${esc(step.title)}</h5>
      <div class="pupil-evidence">
        <div><p><strong>Model</strong> ${esc(step.model)}</p>
          <p class="pupil-gap"><strong>Limit</strong> ${esc(step.gap)}</p></div>
        <div><p><strong>Reported</strong> ${esc(step.observation)}</p>
          <div class="reflex-path">${step.sources.map(source).join("")}</div></div>
      </div>
    </li>`).join("")}</ol>
    <h5>How far can the atlas trace it?</h5>
    <p>The exploratory path combines macaque and mouse studies. It stops at the region around the sphincter. No chain here follows identified human cells from retina to muscle.</p>
    <p><a href="#tab=tracer&amp;src=retinal_ganglion_cell&amp;tgt=iris_sphincter_region&amp;species=all&amp;hops=4&amp;tier=1&amp;mode=any">Inspect the four candidate steps →</a></p>
    <p class="reflex-path">Explore the anatomy
      ${["melanopsin_retinal_ganglion_cell", "retinal_ganglion_cell", "pretectum", "olivary_pretectal_nucleus",
         "edinger_westphal_preganglionic", "oculomotor_nerve", "ciliary_ganglion", "short_ciliary_nerves",
         "uveal_nerves", "iris_sphincter_region", "iris_sphincter", "iris_dilator"].map(chip).join("")}</p>
    <p><a href="#tab=systems&amp;system=light&amp;lit=${view.lit}&amp;band=${encodeURIComponent(view.band)}">Compare the three responses to light →</a></p>
  </details>`;
}

export function pupilPanel(view, visible, review, chip, route, links = "") {
  const study = visible.find(a => a.id === "assay-plr-age");
  const group = study?.pupil_response?.strata[view.band];
  const age = study?.assertions.find(c => c.id === "assay-plr-age#a1");
  if (!age || !group) return `<p>${esc(review.answer)}</p>`;
  const { left, right } = group.stimulus[view.lit];
  const sameMinimum = left.minimum_mm === right.minimum_mm && left.amplitude_mm !== right.amplitude_mm;
  const eyes = ["left", "right"].map(eye => {
    const r = group.stimulus[view.lit][eye];
    const direct = r.role === "direct";
    return `<section data-pupil="${eye}">
      <h5>${eye === "left" ? "Left" : "Right"} pupil</h5>
      <span class="pill ${direct ? "pill-warn" : "pill-neutral"}">${direct ? "Direct · light here" : "Consensual"}</span>
      ${pupilDrawing(eye, r)}
      <strong>${r.amplitude_mm.toFixed(1)} mm</strong> constriction
      <small>${r.rest_mm.toFixed(1)} mm at rest<br>${r.minimum_mm.toFixed(1)} mm minimum</small>
    </section>`;
  });
  return `<div class="reflex-panel pupil-panel">
    <h4>Why do both pupils constrict when light reaches one eye?</h4>
    <p>The leading model sends signals from one retina to both sides of the midbrain. Each side can then activate the muscle that narrows its own pupil.</p>
    <div class="pupil-layout">
      <div>
        <div class="pupil-eyes" data-readout>${eyes.join("")}</div>
        <p class="card-sub">Participant’s left and right · Dashed ring at rest · Dark centre at minimum diameter</p>
      </div>
      <div>
        <strong>Schmidt et al. 2017 · ${group.n} adults · ${view.band === "all" ? "all age groups" : esc(view.band) + " years"}</strong>
        <p>The direct response is in the eye receiving light. The other pupil’s response is consensual. Switch the light to swap their roles.</p>
        ${sameMinimum ? `<p data-readout><strong>Same rounded minimum, different changes.</strong> Both minima round to ${left.minimum_mm.toFixed(1)} mm. The pupils started at different mean diameters.</p>` : ""}
        <p>Ultrasound through closed lids recorded one pupil at a time, left first. Table 1 rounds each mean separately, so subtraction can differ from the reported change.</p>
        <p class="card-sub">These age groups compare different people. Their responses do not predict how one person will change.</p>
        <button type="button" class="entity-chip" data-inspect="${esc(age.id)}">Overall age claim · Source ${esc(age.tier)}</button>
        <p class="card-sub">This tier covers mean constriction in 100 adults and the oldest–youngest comparison. Individual table cells and the neural route need separate checks.</p>
      </div>
    </div>
    ${routeGuide(route, view, chip, links)}
    ${pairedStudy(visible)}
  </div>`;
}
