// Keep the supplied eligibility decisions fixed. Recompute the consequences
// of omitting one publication only in this page's memory.
import { humanDirection, tierNum } from "./matrix.js";

function combinations(edges, records) {
  // Count a scoped observation as one record. It cannot supply either half of a join.
  const joinable = records.filter(key => !edges.get(key).human_direction);
  const starts = new Map();
  for (const key of joinable) {
    const node = edges.get(key).source;
    if (!starts.has(node)) starts.set(node, []);
    starts.get(node).push(key);
  }
  const joins = [];
  for (const first of joinable) {
    const { source, target } = edges.get(first);
    for (const second of starts.get(target) || []) {
      // Two ordered records through three distinct nodes. Never merge by region.
      if (new Set([source, target, edges.get(second).target]).size === 3) joins.push([first, second]);
    }
  }
  return joins;
}

function level(edges, claims) {
  const papers = new Map(), records = new Map();
  for (const claim of claims) {
    if (!papers.has(claim.paper)) papers.set(claim.paper, new Set());
    papers.get(claim.paper).add(claim.edge);
    if (!records.has(claim.edge)) records.set(claim.edge, []);
    records.get(claim.edge).push(claim);
  }
  const joins = combinations(edges, [...records.keys()].sort());
  function count(assertions, publications, size, pairs) {
    const same = pairs.filter(([a, b]) => edges.get(a).species === edges.get(b).species).length;
    return { assertions, publications, records: size, joins: pairs.length,
      same_taxon: same, mixed_taxa: pairs.length - same };
  }
  const baseline = count(claims.length, papers.size, records.size, joins);
  const results = Object.create(null);
  const survivors = new Set(records.keys());
  for (const [paper, affected] of papers) {
    const removed = new Set(), retained = Object.create(null);
    let n = 0;
    for (const key of affected) {
      const before = records.get(key);
      const remaining = before.filter(c => c.paper !== paper).map(c => c.id).sort();
      n += before.length - remaining.length;
      if (remaining.length) retained[key] = { remaining };
      else {
        removed.add(key);
        survivors.delete(key);
      }
    }
    // Withholding both steps still breaks a given combination only once.
    const broken = joins.filter(([a, b]) => removed.has(a) || removed.has(b));
    results[paper] = { losses: count(n, 1, removed.size, broken), lost: [...removed].sort(), retained };
  }
  return { baseline, results, single_paper_survivors: {
    records: [...survivors].sort(),
    joins: joins.filter(([a, b]) => survivors.has(a) && survivors.has(b)),
  } };
}

export function publicationReport(index, edges) {
  const claims = new Map(), scenarios = Object.create(null);
  for (const [paper, { claims: ids, refs }] of Object.entries(index.publications)) {
    const cited = new Set();
    for (const id of ids) {
      const edge = id.split("#")[0];
      const record = edges.get(edge);
      const proof = humanDirection(record);
      if (proof === null || (record.species === "NCBITaxon:9606" &&
          (proof?.state !== "admitted" || proof.observations[0].claim !== id ||
           !refs.includes(proof.observations[0].ref)))) throw new Error("Invalid human direction " + id);
      const source = record.assertions?.find(a => a?.id === id);
      const tier = tierNum(source?.tier);
      const support = source?.citations?.filter(c => c.support === "supports");
      if (claims.has(id) || tier < 2 || !support?.length) throw new Error("Invalid directed claim " + id);
      for (const c of support) cited.add(c.ref);
      claims.set(id, { id, paper, edge, tier });
    }
    if (!cited.size || cited.size !== refs.length || [...cited].some(ref => !refs.includes(ref))) {
      throw new Error("Mismatched publication references for " + paper);
    }
    scenarios[paper] = { kind: "publication", claims: ids, refs };
  }
  const levels = {};
  for (const tier of [2, 3, 4]) {
    levels[tier] = level(edges, [...claims.values()].filter(c => c.tier >= tier));
  }
  return { scenarios, levels };
}
