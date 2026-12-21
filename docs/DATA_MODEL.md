# Data model and publication boundaries

| Product | Grain | Use and exclusions |
| --- | --- | --- |
| Complaint Parquet | One recorded CFPB complaint, unique complaint ID | Historical dates, structured labels and flags; no narrative prose. The ID preserves the audited grain and is not included in the compact browser projection. |
| Response Parquet | One company × product pair with at least 25 complaints in the seven-day extract | A matched response comparison, not a ranking of firms or all potential customers. |
| SQLite browser copy | One projected row per complaint; repeated identical tuples intentionally retained | Seven category/day fields, binary indicators and source-grain QA flags. No complaint ID or narrative prose. Exact projection and checks live in the [builder](../tools/build_operational_index.py). |
| Semantic exercises | One authored fictional case | Twelve examples in the demonstration. Separate from complaint counts, historical sample and visitor input. |

See [metric definitions](METRIC_CATALOG.md) for denominators and chronology, and [snapshot reproduction](SNAPSHOT_REBUILD.md) for the separate source/migration paths.
