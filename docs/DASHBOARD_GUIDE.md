# Clearline | guide to the operational dashboard

Use this dashboard to decide which complaint queue deserves review, not which company is “best.” For the worked example (114 vs 73 untimely responses) and its SQL, start with the [one-minute review](DEMO_GUIDE.md#one-minute-review). The public link opens an earlier deployment; this guide describes the checkout.

## Find and filter a view

- Search the navigation by section name. **Enter** opens the sole match; **Escape** clears the search. The language toggle changes the interface labels, not the English source categories or their meaning.
- Filter by product, company and jurisdiction, then select **1 day**, **3 days** or **History**. Dates refer to complaint receipt. One- and three-day views compare with the previous non-overlapping period of equal length when available; History has no earlier full-history comparator.
- Drill into a displayed group using a bar or its keyboard-accessible table control. Follow the displayed path; drill up or reset to leave it. **Restore evidence view** returns to the three-day window and clears filters. A selection with no records is not a 0% timeliness result.
- An unavailable prior value is not a numeric zero. A loading or failed query is not evidence; retry or use the [SQL check](DEMO_GUIDE.md#check-the-math).

## Six operational views; one separate lab

| View | Investigation | Boundary |
|---|---|---|
| Service Command | Look at daily intake, product mix and absolute changes versus a comparable period. | Seven dates describe this sample; they do not establish statistical control, trend or incidence. |
| Emerging Issues | Which structured issue and product combinations account for the observed intake? | A high count is an investigation lead, not proof of misconduct. |
| Response Performance | Count known untimely flags; compare with complaints whose response status is known. | The CFPB timely indicator does not say when or whether the consumer’s problem was resolved. |
| Narrative Explorer | Compare the historical narrative-availability flag and topic groups. | No individual consumer excerpts are needed or displayed as evidence. A rule-derived topic is not a verified finding. |
| Product & Geography | Compare like product, period and jurisdiction. Inspect how many company–product pairs and complaints survive a minimum sample. | A cutoff can change coverage; the table’s first groups are not the denominator. No market exposure is available. |
| Data Trust | Inspect row scope, coverage and checks. Use **Verify mart file** to check the published asset against the release. | A matching file is not independent verification of consumer allegations or of source completeness. |
| Semantic Laboratory (optional, local checkout) | Explore labels and abstentions on explicitly synthetic examples. | The examples are not consumer records, a gold standard for the CFPB data or an input to the six views. [Method](SEMANTIC_LAB.md). |

## Read the denominator before acting

The operational mart covers **74,076 complaints** received 1–7 January 2025. The response rate uses known binary timely flags; count missing status separately rather than treating it as late. **320** were recorded as untimely. Narrative coverage is the historic share flagged as having text (20,330/74,076), not a list of narratives available today. Monetary relief is a response category, not an amount or a measure of harm.

The separately published company–product summary retains only groups with at least 25 complaints. At full scope that leaves **103 groups and 69,351 complaints**. Raising the threshold in the sensitivity view changes the population, not the source records. Compare sample coverage alongside any rate. [Metric definitions](METRIC_CATALOG.md) · [Analysis](ANALYSIS_READOUT.md).

## What runs in the browser

Python and DuckDB produce the release evidence. A React worker loads the same-origin SQLite/WASM runtime and a compressed, read-only operational database derived from it; it checks the database bytes against the release index before opening them. The operational index carries no individual complaint text or complaint identifiers.

**Verify mart file** checks a different thing: it downloads the selected source mart, checks its SHA-256 against the index, and displays the row count recorded for that file in the index. It does **not** run a fresh row count on the downloaded Parquet in the browser. Compare independently with the [DuckDB worked example](DEMO_GUIDE.md#check-the-math) or inspect the [release architecture and measurements](ARCHITECTURE.md).

### Check these calculations
Open the calculation notes on each operational view for its live scope, denominators, exclusions and fixed examples reconciled against the shipped complaint mart. The separate Semantic Laboratory disclosure explains model similarity, abstention and human corrections.
