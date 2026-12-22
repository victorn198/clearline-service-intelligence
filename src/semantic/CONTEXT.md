# Semantic lab | examples and local review

- **Inputs:** [authored synthetic cases](../../tests/fixtures/semantic-synthetic.json), [taxonomy and model pin](core.ts), [method/privacy contract](../../docs/SEMANTIC_LAB.md). The historical CFPB sample is not a public runtime input.
- **Process:** [UI](../SemanticLab.tsx) → [same-browser worker](semantic.worker.ts) → [inference](inference.ts). Only an explicit click downloads model inputs; pasted text stays local and outside the authored sample. Review overrides never update source data.
- **Outputs:** tab-local [session](session.ts), filtered JSON/CSV for authored examples; `npm run evaluate:semantic` writes a local synthetic-only report. The [publisher](../../scripts/site-assets.mjs) creates the browser fixture; never copy the entire public/data directory.
- **Checks:** `npm test`, `node --test tests/site-assets.test.mjs`, blocked-network and real-model browser checks as described in the method. A mock-worker test does not establish live WASM inference.
