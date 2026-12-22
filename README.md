# Clearline Service Intelligence

**Which complaints should a service team review first?** Credit reporting accounts for **64,786** of the complaints in this CFPB extract, but debt collection accounts for more responses flagged as untimely: **114 versus 73**. If the goal is to review the largest number of late responses, start with debt collection. That is a queue decision, not a company quality score.

**[Open the operational dashboard](https://clearline-service-intelligence.pages.dev/)** · [Reproduce the decision in one minute](docs/DEMO_GUIDE.md#one-minute-review) · [Português](README.pt-BR.md)

![Historical Service Command screenshot showing the intake and response dashboard](docs/images/en/service-command.png)

## Read the evidence

| What to inspect | What it tells you |
|---|---|
| [Operational snapshot](docs/ANALYSIS_READOUT.md) | **74,076** complaints received **1–7 January 2025**, of which 320 were marked untimely. Debt collection contributed 114, or 35.6% of those exceptions. The flags describe the CFPB response process, not resolution time. |
| [SQL behind the comparison](docs/DEMO_GUIDE.md#check-the-math) | Recalculate the numerator and denominator directly from the checked-in Parquet. Volume is not a rate per customer; no account or transaction counts are available. |
| [Data audit](docs/DATA_AUDIT.md) | The separate company–product extract keeps groups with at least 25 complaints: 69,351 complaints in 103 groups, not the full 74,076. Compare within like scopes. |
| [Semantic lab](docs/SEMANTIC_LAB.md) | In this checkout, a separate opt-in lab uses synthetic examples to explore how a local classifier assigns or withholds a label. It does not score consumers, establish facts or change the operational counts. |

The public URL opens the deployed operational dashboard; the screenshot is historical. If the public filters are still loading, the [four-row SQL check](docs/DEMO_GUIDE.md#check-the-math) gives the same comparison without a browser. To review this checkout, including its lab, run it locally. A Git change is not a Cloudflare deployment.

## Run the dashboard locally

With Node.js 22.12+ and npm, from the repository root:

```sh
npm ci
npm run dev
```

Open the URL Vite prints. The prepared data is in the repository: no CFPB download, Python environment, model or database server is required for the operational demo. Use `npm test` for frontend tests and `npm run build` for the production bundle.

**How the data gets there:** Python and DuckDB transform a scoped CFPB CSV into Parquet and dashboard JSON. A [separate dbt model](models/mart_response_performance.sql) projects the company–product summary; it does not write the published Parquet. The React interface queries derived data locally in the browser. For a data rebuild rather than a demo, start at the [pipeline contract](pipeline/CONTEXT.md).

**Source and scope:** the [CFPB Consumer Complaint Database](https://www.consumerfinance.gov/data-research/consumer-complaints/) is not a representative sample of all consumer experiences. On [14 August 2026](https://www.consumerfinance.gov/about-us/newsroom/the-cfpb-to-cease-discretionary-publication-of-complaint-narratives-and-visualizations/) the CFPB announced it would stop publishing narratives in the database. Narrative coverage here is a historical flag in the January 2025 extract, not a promise of current text access. No individual complaint text is needed to reproduce the case.

[Dashboard guide](docs/DASHBOARD_GUIDE.md) · [Metric definitions](docs/METRIC_CATALOG.md) · [Project map](CONTEXT.md)
