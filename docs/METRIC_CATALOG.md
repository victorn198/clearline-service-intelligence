# Metric catalog

The operational unit is one published complaint, not a customer, account or transaction. The seven-day extract supports workload triage. Neither complaint volume nor a concentration index ranks a company's quality.

| Measure | Numerator / denominator | Interpretation |
|---|---|---|
| Complaints received | Count of records with unique source complaint IDs, at received-date grain | Count in scope, not incidence. Browser projection keeps no complaint IDs. |
| Timeliness | Timely = Yes / known Yes or No | Count late flags directly (`timely = 0`); missing flags are reported separately, not converted to lateness. With no known flags, the rate is unavailable. The response category “Untimely response” is **not** the same field. |
| Monetary relief | Exact normalized “Closed with monetary relief” / **all** complaints in scope | “Closed with non-monetary relief” is a separate outcome. Blank/other responses are not affirmative monetary classifications. The field says nothing about dollar amounts, fairness or adequate compensation. |
| Narrative coverage | Records with a published, nonempty narrative / all complaints | Filtered topic bars and concentration on the Narratives page describe only records with published narratives; unavailable text does not mean an issue is absent. No prevalence inference. |
| Timeliness/volume comparison | Selected window versus the preceding, equally long, non-overlapping window only when supported | Empty or unavailable rate denominators are not zero. The full seven-day period has no preceding comparison in this extract. |
| Concentration | Sum of squared group shares × 10,000, across **all** groups in the filtered population | The UI displays at most 12 bars, but this limit does not truncate the index. Top-three share uses a population denominator. Issue, jurisdiction and company are different groupings. |
| Company–product coverage | Count of company × product pairs meeting the cutoff, and complaints in those pairs / all scoped complaints | Compute after applying period and filters, independently of the 25 detail rows. The published comparison uses n ≥ 25; larger thresholds are sensitivity checks. Never average percentages from groups of different sizes. |

**Checks on the published 1–7 Jan 2025 extract:** 541 / 74,076 complaints have the monetary outcome (0.73%); 34,560 have the **non-monetary** outcome. There are 320 untimely flags, but only 89 records with the “Untimely response” category. At n ≥ 25, the 103 eligible company–product pairs cover 69,351 complaints out of 74,076, not all of them. In the latest three days (5–7 Jan), there are 233 monetary outcomes and 148 late flags in 34,010 complaints; 46 of 1,039 pairs meet the cutoff and cover 30,959 complaints. None of these counts uses narrative text.

The [data audit](DATA_AUDIT.md) owns source qualifications; the [semantic method](SEMANTIC_LAB.md) explains the separate curated lab sample. Its proportions must not be substituted into the operational metrics.

**Authority and replay.** The [CFPB 2025 annual report, p. 13](https://files.consumerfinance.gov/f/documents/cfpb_2025-cr-annual-report_2026-03.pdf#page=13) distinguishes monetary and non-monetary relief. Its annual counts are not this seven-day population. Replay the [independent, versioned verification](../audit/stakeholder_rules.v1.json) with `python audit/verify_rules.py --prove-mutants`.
