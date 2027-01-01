# Exploring the data after your first visit

Use the local file `site/data/atlas.json` from edition `7ce8948`. The browser and this file present the same evidence. Comparing them checks consistency and gives no independent reading of a paper.

## From a link to a citation

1. Start at the `inspect` value in a copied link. Decode it once. A claim ends in a suffix such as `#a1`, encoded as `%23a1`.
2. A pathway ID starting with `hp-` identifies a record in `derived_human_pathways`. Check its direction flags and human applicability. Follow each study’s `edge_id` in the relevant list, such as `direct_human_structural`, to `edges`. Source and target order alone cannot establish direction.
3. For claims, look under `assertions` in `nodes`, `edges`, `values` and `assays`. Some records have only parent citations. An empty parent `verification.citations` can coexist with citations on individual claims.
4. Check each citation’s `locator` and each reader’s `source_read`. Look up `ref` in `references`. A locator tells you where to look. It does not tell you what the readers saw.
5. `support` preserves the recorded resolution. For `does_not_support`, check `assessment`. An unread figure (`cited_figure_unread`) leaves the question open. A reading without sufficient support (`support_not_found`) need not contradict the claim. Only `counterevidence` flags an explicitly checked conflict.
6. On claims, `providers`, `read_depth` and `receipt_status` describe credited support at the best tier. Check `provider_depths` for each provider. The deepest reading may belong to only some of them. T3-blind can mean two models from one provider reading only the abstract. A legacy reading lacks a bound passage receipt. Only `expert_reviewed: true` records formal human approval.

## Investigation history

Every question in `research_questions` has an `investigation`. For `rq-vision`, read `milestones` in order. The first two events share a date. The second added two human studies, and the question still has a partial answer. Each `refs` list points to related publications in that question’s `sources`. Count each publication once across steps. `review_material` describes what was read for that question and gives no verification credit. Locus coeruleus papers may be embedded in `value_clouds[].observations[].ref`.

A `scope` event records how the question arose. Use `work` for review completion, `status` for the answer, and `screen_progress` for the separate search. A linked erratum alone cannot tell you whether it affects the science.

### Papers outside the starting set

Try searching for Isokawa. The ledger counts assertions. Its separate history link leads to a paper and its correction. For `rq-dg-ca3` in `research_questions`, compare `sources` with `investigation.entries`. Each additional paper can have several dated steps. Access alone gives no verdict. A paper absent from both lists has unknown screening history from this view. Keep these advisory checks separate from `screen_progress` and from graded claims.

## Worked example

From the clone root, this read-only Python example checks every citation for the selected connection.

```sh
python3 - <<'PY'
import json
from pathlib import Path

atlas = json.loads(Path("site/data/atlas.json").read_text(encoding="utf-8"))
edge = next(e for e in atlas["edges"] if e["id"] == "e.spinal_cord.releases.gaba")
print(edge["status"], edge["projection_status"], edge["relation_scope"])
for claim in edge.get("assertions", []):
    print(claim["id"], claim["text"], claim["tier"])
    for cite in claim.get("citations", []):
        ref = atlas["references"][cite["ref"]]
        print(cite["support"], cite.get("assessment"), cite["locator"], ref["title"])
        print([reader.get("source_read") for reader in cite.get("readers", [])])
PY
```

The observations support anatomical localization in human lumbar tissue. The proposed release event remains an inference. Check `relation_scope` alongside `projection_status` and the association tier. A source tier describes source checks. It cannot settle the biological inference or grant human review credit.

For studies involving a human molecule, check which cells or tissue supplied the measurement. For transmitter claims, use the matching entry in `attribute_support` before applying a sign or grade to a transmitter. The whole connection can include another population.

The compact file stores common defaults once. For each citation, use its own `method_roles` if present. Otherwise look up its evidence label in the root `method_roles` dictionary, falling back to `unclassified` when there is no label. Similarly, use the citation’s `source_class` or the root `source_classes` entry. A default based on a label carries less detail than a paper-specific assessment.

## What does an exact match mean?

`endpoint_scope` compares the taxon on an edge with the taxa listed for each endpoint. `exact` means the taxon appears in that list. `unstated` means the node does not list taxa. Separately, `taxon_scope` compares the assertion with its parent record. A claim and its parent can both say “mammals” (`exact`) even when that tag is only the atlas’s intended scope (`species_basis: not_stated`). This decision concerns the specific claim. The paper may name a species elsewhere, including in its title.

Check the anatomical boundaries in the claim even for an exact species match. For example, find the assertion citing `jacob2022`. The graph uses a CA3 node, but the study measured CA3/4 together. The edge’s `anatomical_limit` identifies the affected claim. A separate CA3 result cannot be recovered from that combined region. Absence of this flag does not establish a precise match.

For one included study, `sample_cloud.median` and its intervals come from a lognormal fit. Use the observation’s `stats` for reported values. The curve cannot tell you the observed sample median or a person’s centile.

For feedback, follow the [contribution guide](CONTRIBUTING.md).
