# Operational dashboard | trace a selected population

**Inputs.** [UI types](types.ts), [DuckDB browser queries](queryMart.ts), [published marts](../public/data/), and the [metric catalog](../docs/METRIC_CATALOG.md). For semantic review behavior, go to [the lab contract](semantic/CONTEXT.md) instead; inference is not needed to render the operational dashboard.

**Process.**
1. Reproduce the view through [App.tsx](App.tsx). Follow the filter, previous-period window, and drill depth to the selected population in the query.
2. Update the appropriate component, [analytical helper](innovation.tsx), or [locale](i18n.ts). Check both languages if any label or navigation changes.

**Outputs.** Updated source and tests for one operational interaction. The [dashboard guide](../docs/DASHBOARD_GUIDE.md) describes user-visible behavior; adjust it if that behavior changes. No raw complaint data or new model artifact is an output of UI work.

**Check.** For dashboard math and navigation run `npm test`; exercise changed browser flows with `npm run test:e2e` using the [Playwright coverage](../tests/e2e/app.spec.ts). A passing unit test alone is not a browser result.
