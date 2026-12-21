# Reproduce the Clearline operational snapshot

The [release receipt](../public/data/snapshot_provenance.json) links four products to the exact source bytes. It is a reproducibility record, not proof of a new download or an upstream certification. The archived capture covers **January 1–7, 2025**. The historical snapshot date is retained in the migration; it is not a new observation date.

## Shipped correction: offline

From a fresh clone retaining the archived commit, with Python 3.11+ and DuckDB 1.5.4:

```sh
git worktree add --detach ../clearline-archive 4068649bc511238b718398078e59584ac4ae4aff
python -m pipeline migrate-legacy --source ../clearline-archive/public/data/mart_complaints.parquet --products ../clearline-reproduced
python -O -m pipeline validate --products ../clearline-reproduced
python -m pipeline topics-audit --products ../clearline-reproduced
```

Compare the five files in the new output directory with their equivalents under `public/data/`. The migration rejects any input other than the pinned SHA-256. It retains all complaint keys, dates and category labels, corrects the monetary flag, recomputes the response mart (minimum 25 complaints by company/product), and regenerates aggregate-only operational JSON. Cached raw narratives are neither needed nor reconstructed. The unrelated historical narrative lab is not an input or output.

## Different snapshot: explicit local source

```sh
python -m pipeline build --source /path/to/authorized-complaints.csv --workspace ../clearline-local
python -O -m pipeline validate --products ../clearline-local/public/data
python -m pipeline topics-audit --products ../clearline-local/public/data
```

If acquiring a new sample, explicitly run `python -m pipeline download --date-min YYYY-MM-DD --date-max YYYY-MM-DD --output /path/to/new.csv`. The downloader does not replace a prior extract. A new CSV may differ from historical CFPB records or contain new response categories; label your source and dates. Do not add the CSV, internal DuckDB file, or individual narratives to a public build. Refresh the public entrypoint only after its full validation and allowlisted distribution checks.

## Acceptance and boundaries

- Grain: one unique complaint ID with a valid date, company, issue and product. An invalid date, repeated key or unknown nonblank timely flag fails the build before replacing the prior validated products.
- Monetary relief: exact trimmed, case-insensitive `Closed with monetary relief` divided by **all** complaints. Timeliness: explicit Yes among known Yes/No; no known values yields null. Unknown is not late. See the [audit](DATA_AUDIT.md) for counts, period limits and sample exclusions.
- Acceptance runs under normal Python and `-O`. Validate reconciles labels and every eligible response group, compares the dashboard and topic report against a fresh derivation, and verifies the output digests. Use the distinct [dbt response reconciliation](../tests/assert_response_taxonomy_reconciliation.sql) and [source flag gate](../tests/assert_exact_monetary_label.sql) for a second check when running dbt.
- The local CSV build writes only structured columns into `data/clearline.duckdb`: topic labels and narrative-presence flags, not original prose. The dashboard never publishes individual narrative excerpts. Topic rules are descriptive triage, not a trained classifier or ground truth.
- DuckDB and Parquet already support this bounded, static 74k-row product without an always-on database, API or upstream credentials. A backend should address an evidenced need (e.g. authenticated private cases, governed longer histories or continuous ingestion), not redefine the seven-day evidence.
