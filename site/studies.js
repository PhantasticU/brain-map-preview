// Shared by the reducer, comparison cards, search and links from the inspector.
// The common case needs no entry. Specialised displays only opt in to what they use.
const standard = {
  filters: ["model"], unit: "experiments", boundary: () => "",
};
const profiles = {
  hpa_axis: {
    link: "HPA hormone challenges", unit: "reports", filters: ["model"],
    boundary: () => "Hormone responses add no signs to the pathway tracer.",
  },
  csf_circulation: {
    link: "CSF and clearance studies", unit: "reports", filters: ["model"], findings: true,
    boundary: () => "Fluid movement alone cannot establish removal of a solute.",
  },
  speech_language: {
    link: "speech and language studies", unit: "comparisons", filters: ["domain"], findings: true,
    boundary: () => "Coverage describes the hemispheres studied. Stimulation disrupted the task at positive sites. One person can have several.",
  },
  myelination: {
    link: "myelination studies", unit: "studies", filters: ["age", "design", "sex"], findings: true, samples: true,
    boundary: () => "These studies concern humans. The sex filter selects the type of analysis, regardless of the result.",
  },
  thirst: {
    link: "thirst and fluid balance", unit: "comparisons", filters: [],
    findings: true, samples: true, linkSources: true,
    boundary: () => "Human ratings and blood samples cannot identify the mouse pathways. Several endpoints share volunteers.",
  },
  ventral_tegmental_area: {
    link: "VTA inputs and responses", unit: "experiments", filters: ["model"],
    findings: true, samples: true, linkSources: true,
    boundary: () => "These mouse studies compare populations. They cannot establish a human pathway or a net effect.",
  },
  subthalamic_nucleus: {
    link: "inputs near medial STN", unit: "experiments", filters: [],
    findings: true, samples: true, linkSources: true,
    boundary: () => "This mouse study traces inputs to a group. The individual relay cell and its effect remain open.",
  },
  spatial_navigation: {
    link: "spatial navigation", unit: "comparisons", filters: [],
    findings: true, samples: true, linkSources: true,
    boundary: () => "These rat recordings cannot establish a human circuit. Several comparisons reuse the same sessions.",
  },
  motor_learning: {
    link: "reaching experiments", unit: "comparisons", filters: [],
    findings: true, samples: true, linkSources: true,
    boundary: () => "The late and retention comparisons reuse the same participants in each study.",
  },
  touch: {
    link: "finger maps", unit: "comparisons", filters: [],
    findings: true, samples: true, linkSources: true,
    boundary: () => "These studies describe human samples. Repeated tasks, masks and hands can share participants.",
  },
  decision_making: {
    link: "decisions under uncertainty", unit: "comparisons", filters: [],
    findings: true, samples: true, linkSources: true,
    boundary: () => "Mouse and human studies use different tasks. A model can predict a choice without identifying the mechanism.",
  },
  baroreflex: {
    link: "arterial baroreflex studies", unit: "comparisons", filters: [],
    findings: true, samples: true, linkSources: true,
    boundary: () => "Each study keeps its own conditions. Heart rate, pressure and nerve activity are separate outcomes.",
  },
  pain: {
    link: "pain and placebo studies", unit: "comparisons", filters: ["stimulus"],
    findings: true, samples: true, linkSources: true,
    boundary: () => "Several measurements can come from the same people. A source tier cannot establish that an animal circuit works the same way in humans.",
  },
  pupillary_light_reflex: {
    link: "pupillary light reflex studies", unit: "comparisons", filters: ["lit", "band"],
    findings: true, samples: true, linkSources: true,
    boundary: () => "The light and age controls apply to the ultrasound illustration. Each study below keeps its original conditions.",
  },
  horizontal_vor: {
    link: "horizontal reflex studies", unit: "studies", filters: ["turn"], findings: true, samples: true, linkSources: true,
    boundary: () => "The head turn selects the model and the paired gains. The studies below keep their original conditions.",
  },
  sleep_spindles: {
    link: "sleep spindle studies", unit: "comparisons", filters: ["state"], findings: true, samples: true, linkSources: true,
    boundary: () => "N2 alone excludes pooled N2 and N3. Trial and channel counts can include repeated observations from one individual.",
  },
  circadian_rhythms: {
    link: "circadian studies", unit: "comparisons", filters: [], findings: true, samples: true, linkSources: true,
    boundary: () => "Some comparisons reuse participants. Light levels are photopic lux.",
  },
  olfaction: {
    link: "smell studies", unit: "comparisons", filters: ["odor"], findings: true, samples: true, linkSources: true,
    boundary: () => "The same participants can contribute to several comparisons. A group association cannot predict an individual’s experience.",
  },
  hearing: {
    link: "hearing studies", unit: "comparisons", filters: [], findings: true, samples: true, linkSources: true,
    boundary: visible => visible.some(a => a.site === "medial_geniculate_body")
      ? "The midbrain and thalamus maps use the same six listeners." : "Counts of ears can differ from counts of people.",
  },
};

export function studyProfile(id) {
  return Object.hasOwn(profiles, id) ? profiles[id] : standard;
}

// Count measurements, since one study can contain claims with different tiers.
export function sourceSummary(assays) {
  const rows = assays.flatMap(a => a.assertions);
  return claimSummary(rows);
}

export function claimSummary(rows) {
  return verificationSummary(rows.reduce((counts, row) => {
    const tier = row.tier || "T0";
    counts[tier] = (counts[tier] || 0) + 1;
    return counts;
  }, {}));
}

// A route can cite one claim several times. Count each target once.
export function routeCaveat(sources) {
  const unique = new Map(sources.map(s => [s.target ?? s.id, s]));
  const { count, note } = claimSummary([...unique.values()]);
  return note ? `${note} Human applicability is assessed separately.`
    : count ? "Inspect each claim for its source tier. Human applicability is assessed separately."
      : "No claims available.";
}

export function verificationSummary(tiers) {
  const count = Object.values(tiers).reduce((a, b) => a + b, 0);
  const { T1: t1, T0: unchecked } = tiers;
  const notes = [];
  if (t1) notes.push(`${t1} of ${count} at T1 · Reference identity only. The T1 findings still need verification.`);
  if (unchecked) notes.push(`${unchecked} of ${count} lack a verified reference.`);
  return { count, note: notes.join(" ") };
}
