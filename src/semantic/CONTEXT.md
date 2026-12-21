# Semantic laboratory | review narratives without changing source counts

**Inputs.** For classification use [core.ts](core.ts) and the [lab method](../../docs/SEMANTIC_LAB.md). The [curated public sample](../../public/data/narrative-lab.json) is for review; the [synthetic cases](../../tests/fixtures/semantic-synthetic.json) are for evaluation. Do not use visitor-pasted text as a sample row.

**Process.**
1. Follow [the lab UI](../SemanticLab.tsx) to the [worker](semantic.worker.ts) and [inference code](inference.ts). Keep model loading behind explicit action and text processing in the browser.
2. For taxonomy or threshold changes update the owning core, then evaluate with `npm run evaluate:semantic` in a model-enabled environment. For selection changes use [the sampler](../../scripts/sample-narratives.py) with the original public export; never fabricate narratives.
3. For review, undo, or export changes inspect [session handling](session.ts). Corrections belong to the reviewing tab, not the shipped sample or operational marts.

**Outputs.** Updated lab code and tests, plus [evaluation JSON](../../docs/semantic-evaluation.json) only when evaluation is rerun; a sampling change produces a regenerated public sample. Keep local visitor text out of both.

**Check.** Run `npm test` for [classification](core.test.ts) and [UI lifecycle](../SemanticLab.test.tsx). For runtime changes use the real-model browser verification in the [method](../../docs/SEMANTIC_LAB.md); mocked-worker results do not establish live WASM behavior.
