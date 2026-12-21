# Complaint pipeline | derive the operational products

**Inputs.** For the bundled correction, use only the immutable archived complaint Parquet pinned in the [receipt](../public/data/snapshot_provenance.json); this is not a new upstream extraction. A separate build can use a user-provided CFPB-format CSV. See [snapshot reproduction](../docs/SNAPSHOT_REBUILD.md) and the [data audit](../docs/DATA_AUDIT.md).

**Process.** [The CLI](./__main__.py) stages both modes in a temporary directory. The [operational contract](./operational.py) validates complaint grain, exact company-response labels and minimum group size; it creates the two Parquets and derives the dashboard using the [layout](./dashboard_layout.json). [Keyword rules](./topics.py) supply labels; neither the products nor the persisted operational database includes narrative prose. The [dbt projection](../models/mart_response_performance.sql) references the local structured tables.

**Outputs.** The [complaint mart](../public/data/mart_complaints.parquet), [response mart](../public/data/mart_response_performance.parquet), [aggregate dashboard](../public/data/dashboard.json), [topic audit](../public/data/topic_audit.json), and the output digests in the receipt. Only a CSV build produces a local DuckDB database. The optional historical narrative sample is separate: never add it to an operational export or refresh it during a migration.

**Check.** From the repository root, run `python -O -m pipeline validate`, `python -m pipeline topics-audit`, and `python -m pytest -q`. The [fixture tests](../tests/test_operational_snapshot.py) run the CLI on invented records; the [dbt taxonomy gate](../tests/assert_response_taxonomy_reconciliation.sql) independently reconstructs both rates and denominator from source columns.

**Handoff to the browser.** After validating a changed release, regenerate its [SQLite projection](../tools/build_operational_index.py) with `--write`, then `--check` it. SQL and UI ownership start at [the operational dashboard](../src/CONTEXT.md). The binary is a derivative, never an input to the raw build.
