# Complaint pipeline | derive the operational products

**Inputs.** An original dated CFPB extract (default local path `data/raw/complaints.csv`), the [CLI](./__main__.py), [keyword rules](topics.py), and the [source audit](../docs/DATA_AUDIT.md). For checking the shipped demo, use the versioned outputs instead; no download or model weights are required.

**Process.**
1. To reproduce the demo window, use `python -m pipeline download --date-min 2025-01-01 --date-max 2025-01-07` if the CSV is missing. Run `python -m pipeline build` or pass a different authorized CSV via `--source`.
2. Run `python -m pipeline topics-audit` against the populated local DuckDB for baseline rule coverage. This is not a run of the browser model.
3. For changes to the relational representation, inspect the [response projection](../models/mart_response_performance.sql) and its [schema](../models/schema.yml); the Python build writes the Parquet directly.

**Outputs.** Local `data/clearline.duckdb`; published [complaint mart](../public/data/mart_complaints.parquet), [response mart](../public/data/mart_response_performance.parquet), [dashboard payload](../public/data/dashboard.json), and [topic audit](../public/data/topic_audit.json). The [lab sample](../public/data/narrative-lab.json) is produced separately, not by this CLI.

**Check.** Run `python -m pytest -q tests/test_pipeline.py tests/test_data_quality.py tests/test_topics.py` and confirm success before handing off the marts, dashboard, or keyword rule changes.
