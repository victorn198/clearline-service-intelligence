# ClearLine: use a small browser database for service triage

**Decision.** Keep React, the static host, and the Python/DuckDB/Parquet producer. Replace the dashboard's remote DuckDB-WASM boot path with one same-origin SQLite-WASM worker. Reserve the opt-in semantic model for its own synthetic lab; opening any of the six operational screens requires neither model weights, external requests, private credentials nor a data server.

## Why the split

There are 74,076 complaint rows and just seven observed days. The questions are filtered counts, group sizes, coverage and rates. A server adds deployment and privacy overhead without supplying a missing fact. Pre-rendering every combination of company, product, location, period and drill path would duplicate SQL and make exclusions harder to inspect. A fixed menu of precomputed charts is not equivalent to a functioning filtered dashboard.

- In a local single-thread native comparison over 34,010 default rows, running one aggregate in DuckDB took 1.83 ms median, versus 16.72 ms for projecting rows into Python and aggregating there. Keep the release producer in SQL; those native numbers are **not browser timings**.
- The compact query copy is **610,937 bytes gzip**; the local SQLite-WASM binary is **688,280 bytes** before HTTP compression. Sorting the projection by frequent categories before serialization helps compression; 12 structured columns retain grain and flags without exporting complaint identifiers or narrative prose in SQLite. Source Parquets remain separate audit artifacts.
- A date index in a native SQLite experiment reduced six unfiltered page queries from about 1.51 s to 0.90 s but increased the compressed download from 611 kB to 851 kB. An additional state/date index brought the file above 1.17 MB. Keep the delivery file unindexed for this bounded release. Revisit indexes, aggregation or a service if workload or duration grows.
- The old browser stack fetched an analytics engine and Parquet support to answer simple categorical questions and depended on an external CDN. The new worker checks the downloaded index fingerprint once, decompresses it in memory, and reuses the connection. No claims about mobile network speed follow from local tests. See [browser verification](BROWSER_QA.md) for release versus historical scope.

## What changed in a real browser

With one Chromium process at a time, three cold 390px runs per version were alternated on the same loopback file server (Range enabled, no extra HTTP compression). The old build used its own SQL and Parquet, the equivalent local DuckDB 1.32.0 where the release requested a CDN, and blocked Google Fonts. The new app made no external requests and loaded no semantic model. Times are local medians, not production throughput.

| Measured step | Previous browser stack | SQLite candidate, before bounds optimization |
| --- | ---: | ---: |
| First useful 3-day result | 1,395 ms | 678 ms |
| Change 3 days → 1 day | 130 ms | 298 ms |
| Return 1 day → 3 days | 139 ms | 349 ms |
| Resource bodies, no additional filter downloads | 14,090,884 bytes | 2,355,339 bytes |

The useful opening was **51% faster** and the transferred bodies **83% smaller**; repeated scopes were slower on SQLite. They remained interactive and returned 34,010 → 14,793 → 34,010 complaints. The corrected late counts were 148 → 41 → 148; the previous strip falsely showed zero. To reduce warm cost without a larger download, global date bounds are read once per immutable connection. In a separate Chromium/sql.js experiment (one warm-up + five alternating runs per version, same in-memory database, no network), caching bounds reduced median SQL/JS time for six pages from 2,325 to 2,001 ms unfiltered and 919 to 415 ms for California. All 12 result objects remained identical. These query-only times are **not** new end-to-end timings or a claim that SQLite beats DuckDB on every filter.

## Where the numbers come from

The [source contract](../pipeline/CONTEXT.md) reconciles exact labels, every eligible company × product group and the dashboard artifacts. The [browser builder](../tools/build_operational_index.py) compares all projected values and the expected schema against the source Parquet; fingerprint checks alone are insufficient. The [SQL and fixtures](../tests/operational-metrics.test.mjs) test boundary cases independently of the shipped data. The release test additionally checks six actual query paths against [independently aggregated counts](../tests/operational-release.test.mjs). Distinguish zero, unknown and absent prior history.

The corrected release is derived from an archived structured snapshot, not a fresh re-download of individual complaints. The [source receipt](../public/data/snapshot_provenance.json) records hashes. The [data audit](DATA_AUDIT.md) explains representativeness, sample restrictions and the substantial monetary-classification correction. Individually identifiable historical texts are not needed for the demo. The public bundle's lab uses 12 explicitly fictional exercises; visitor input stays local and is never a dashboard fact. No claim of population-wide model accuracy follows from this small illustrative test.

## Reproduce and release

1. With Node 24 and the lockfile, run `npm ci`, `npm test`, `node --test tests/*.mjs`, `npm run build`. Vite stages an explicit allowlist into an empty directory. The legacy narrative archive and arbitrary files under public/ are not copied.
2. With Python 3.12, install `pip install -r requirements-check.txt`. Run `python -m pytest -q`, `python -O -m pipeline validate`, `python -m pipeline topics-audit`, `python -O tools/build_operational_index.py --check`. Only `--write` regenerates the SQLite assets. Source reconciliation against the original dated CSV is optional and honestly skipped when it is absent.
3. With `requirements-dbt.txt` installed, run `python tools/check_dbt.py`. It imports the two released Parquets into a temporary database and runs the independent dbt projection and tests; it does not publish or overwrite the marts.
4. `npx playwright install chromium`, then `npm run test:e2e` against the production build. A separate, optional gate exercises the pinned real WASM model when `CLEARLINE_TEST_MODEL_DIR` identifies its cached official revision. Real model proof is not inferred from mocked component tests.
5. [CI](../.github/workflows/verify.yml) has read-only repository access. It does not deploy. Manual production publishing requires a reviewed, clean main checkout and explicit action by its maintainer. Nothing in this branch changes the hosted version by itself.
