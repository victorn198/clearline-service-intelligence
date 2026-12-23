# ClearLine | follow the evidence

**What this project does.** Choose a complaint queue to review using counts, denominators and actual response labels, not quality rankings. The [seven-day audit](docs/DATA_AUDIT.md) covers a bounded historical extract, not a live national feed.

- **Change a fact, grain or label:** start at the [complaint pipeline](pipeline/CONTEXT.md). Its two structured Parquets are the sources of truth for the dashboard release. The migration [receipt](public/data/snapshot_provenance.json) distinguishes archived input from a fresh source.
- **Change a dashboard query, filter or navigation:** use the [browser contract](src/CONTEXT.md). The [projection tool](tools/build_operational_index.py) derives a compact SQLite copy without individual identifiers or narrative text. It is not a second independently maintained dataset.
- **Change the optional lab:** use the [semantic contract](src/semantic/CONTEXT.md). Public exercises are authored and synthetic; user text is local to the tab. Neither group contributes to historical counts.
- **Change delivery or performance:** the [architecture decision](docs/ARCHITECTURE.md) explains the boundary and timings. [Build staging](scripts/site-assets.mjs) writes only reviewed products. [CI](.github/workflows/verify.yml) verifies the data, interface and safe distribution with no production credentials.

The [data model](docs/DATA_MODEL.md) owns grain, the [metric catalog](docs/METRIC_CATALOG.md) owns denominators, and the [product walkthrough](docs/DEMO_GUIDE.md) shows the actual prioritization question. For local setup, start at [README](README.md).

**Independent numerical gate:** `python audit/verify_rules.py --prove-mutants` reconstructs expected results independently of production queries. [Scope, lineage and reproducible source hashes](audit/stakeholder_rules.v1.json). The same gate runs in CI.
