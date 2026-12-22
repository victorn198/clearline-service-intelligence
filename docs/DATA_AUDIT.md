# Clearline data audit

Historical seven-day snapshot, rebuilt from the archived structured mart. See the [source receipt](../public/data/snapshot_provenance.json) and [reproduction steps](SNAPSHOT_REBUILD.md). No fresh upstream extraction is claimed.

| Check | Result |
|---|---:|
| Complaint rows | 74,076 |
| Distinct complaint IDs | 74,076 |
| Coverage | 2025-01-01 to 2025-01-07 |
| Critical key/date nulls | 0 |
| Binary flags outside 0/1 | 0 |
| Timely responses | 99.568% |
| Untimely responses | 320 |
| Published narratives | 20,330 (27.44%) |
| Monetary-relief classifications | 541 of 74,076 (0.7303%) |
| Company-product rows | 103 unique groups |
| Minimum company-product sample | 25 |
| Company-product complaint coverage | 69,351 (93.62%) |

## Findings

- **High:** The previous classifier matched the substring “monetary relief” inside “non-monetary relief” and reported 35,101 outcomes. The archived response labels show 541 monetary and 34,560 non-monetary outcomes. Only the exact, trimmed, case-insensitive “Closed with monetary relief” label qualifies; the denominator is all complaints. For Jan 5–7 this is 233/34,010, compared with 256/34,613 on Jan 2–4.
- **High:** The generated snapshot previously presented unsupported prior values. Static priors are now null, not zero. Runtime comparisons require actual non-overlapping observed windows. An explicit “No” is untimely; missing timeliness flags are unknown and excluded from the timeliness denominator.
- **High:** Seven days are insufficient for robust anomaly detection, seasonality, or trend claims. The dashboard therefore uses a descriptive daily profile instead of a control limit.
- **Medium:** The company-product mart excludes groups below 25 complaints. This is appropriate for minimum-sample comparisons but loses 6.38% of complaints and 11.45% of narratives.
- **Medium:** Narrative coverage is 27.44%, and topic assignment is deterministic keyword matching. The operational topic audit covers all rows, including issue-label fallback when no narrative was published. Topic shares are sensitive to text availability and must not be interpreted as prevalence, prediction accuracy or truth. The operational dashboard now exposes aggregate topic counts, not quoted consumer excerpts.
- **Low:** The source contains 57 non-null `State` codes; user-facing language should call these jurisdictions rather than assume 57 US states.

The mart is qualified for portfolio demonstration and bounded operational triage. It has no customer, account, or transaction denominator and is not qualified for company-quality ranking, complaint-rate measurement, causal claims, or statistical trend monitoring.
