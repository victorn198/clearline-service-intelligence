# Clearline | browser evidence and its limits

Do not carry a successful check of an older page or model forward as a result for a new release. For the revised checkout’s runtime choices, parity checks and measurements, use the [architecture record](ARCHITECTURE.md). The [demo guide](DEMO_GUIDE.md) supplies expected aggregate values that can also be checked without a browser.

## Deployed origin observed on 21 December 2026

A fresh anonymous Chromium reached the [public site](https://clearline-service-intelligence.pages.dev/) (HTTP 200), rendered Service Command and navigated to Response Performance. At a 390-pixel viewport the body width was 390 pixels. In a separate visit, requesting `?view=semantic&lang=pt` returned Service Command in English with six operational destinations, not the local synthetic lab. In that session History remained disabled for at least 30 seconds while the page calculated. The filtered value of 114 **was not verified on that hosted visit**; it was verified against the checked-in mart. These observations describe the deployment at the time, not all users’ latency or the branch awaiting publication.

## Historical local check, 31 October 2026

An earlier, different build was exercised in Chromium on the owner’s computer. Its local browser model ran; filter, export, correction and undo were exercised, and the page fitted a 390-pixel viewport. That build used a different input corpus than the synthetic-only release. The old run does **not** establish present sample counts, model accuracy, present privacy behavior or hosted availability.

## How to interpret current checks

- For the operations worker, test a fresh session: load the scoped result, switch period and product, then compare counts with the SQL on the same extract. A rendered page or an HTTP 200 alone does not establish that the worker calculated a valid result.
- In Data Trust, **Verify mart file** compares downloaded bytes with the versioned hash and displays the row count stored in the index. This is not a second in-browser SQL count. The derived operational SQLite database has its own hash check before queries run.
- For the opt-in synthetic lab, distinguish a real browser-model run from a mocked worker test. Neither supplies labeled ground truth for actual consumers. Do not record individual complaint text or treat model labels as CFPB facts.
