# Operational dashboard | trace a selected population

**Inputs.** [Scope, metric and drill SQL](martQuery.ts), [UI types](types.ts) and the [metric catalog](../docs/METRIC_CATALOG.md). The worker consumes the [browser index](../public/data/operational-index.json), which binds a SQLite projection to two released Parquets. For semantic review, use [the separate contract](semantic/CONTEXT.md); the model is not needed to render any operational view.

**Process.** Reproduce filters on one of the six views in [App](App.tsx). Follow the [query client](operationalClient.ts) to the dedicated [worker](operational.worker.ts). It validates a release fingerprint, decompresses the approved projection and evaluates SQL without a data server or remote engine. Code and snapshots are separate: update the [builder](../tools/build_operational_index.py) only if the projection changes. Don't fill a missing comparison or failed query with zero.

**Outputs.** Updated query, component, locale and applicable tests. No raw record or pasted narrative is a browser projection output. For changes to the data contract, regenerate via `python tools/build_operational_index.py --write` **after** validating the two source marts; check with `--check` before building. For change in visible workflow, update the [dashboard guide](../docs/DASHBOARD_GUIDE.md).

**Checks.** `npm test`, `node --test tests/*.mjs`, `npm run build`, then `npm run test:e2e`. Browser tests use the built app locally. The [integrity verifier](MartVerifier.tsx) checks downloaded bytes against the release receipt and displays its row count; it doesn't independently count the Parquet in-browser.

Definitions visible beside the KPIs: [CalculationNotes.tsx](CalculationNotes.tsx). Fixed-example reconciliation: [real mart tests](../tests/test_stakeholder_examples.py); EN/PT [browser journey](../tests/e2e/stakeholder.spec.ts).
