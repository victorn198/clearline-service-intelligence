# Clearline | follow the evidence

**Form: a system map.** The operational dashboard and the optional semantic lab share an interface, not a denominator. Changing keyword classification or a browser review must never silently change the official complaint counts.

- [Complaint pipeline](pipeline/CONTEXT.md): the scoped CFPB CSV feeds Python/DuckDB. Compact operational artifacts are versioned in [public/data](public/data/); raw extracts stay local.
- [Dashboard](src/CONTEXT.md): consumes those marts and metadata for the six operational views. [Data model](docs/DATA_MODEL.md) owns the grain; the [metric catalog](docs/METRIC_CATALOG.md) owns interpretation.
- [Semantic laboratory](src/semantic/CONTEXT.md): a separate curated narrative sample feeds browser inference and session-only review. [Semantic method](docs/SEMANTIC_LAB.md) owns the sample, model and evaluation conventions.

The [data audit](docs/DATA_AUDIT.md) explains source limitations; [browser QA](docs/BROWSER_QA.md) records observed behavior. Neither is a runtime input. Keep these paths stable: Vite loads the data URLs as published, tests open the same files, and dbt resolves model paths from [project configuration](dbt_project.yml).
