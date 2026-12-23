---
name: verify-complaint-metrics
description: Reconcile exact response categories, known timely flags and eligible company/product coverage independently of the application.
---
**Doctor:** use Python 3.12 with requirements-check.txt and Node 24 (node:sqlite). Both input marts and the operational index must have the hashes in [the versioned contract](../../../audit/stakeholder_rules.v1.json). No login, model, raw download or publication is needed.
**Drive:** at repo root, run `python audit/verify_rules.py --prove-mutants`. This is the same command enforced by CI. The oracle reads original label/flag fields in the snapshot and raw labels in a pinned synthetic CSV. A driver runs genuine SQL used by the browser on the real SQLite projection; it never computes expectations.
**Screen proof:** after `npm ci && npm run build`, run `npx playwright test tests/e2e/stakeholder.spec.ts`. This drives the mobile interface across the default period, California and all history, then checks the separate lab. It starts and stops its own preview.
**Expected evidence:** see the [feature map](features/README.md). CI logs retain any mismatched expected/actual values and mutation witnesses. Temporary databases and code variants are deleted automatically, and never contain published narrative text. Change an input hash only through a reviewed dataset version change, not to silence a failure.
