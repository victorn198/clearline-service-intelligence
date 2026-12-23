# Working on Clearline

| If the request is about… | Start here |
| --- | --- |
| Complaint grain, a response indicator, a dashboard extract, or keyword coverage | [Complaint pipeline](pipeline/CONTEXT.md) |
| Browser filters, historical comparisons, navigation, or a translated chart | [Operational dashboard](src/CONTEXT.md) |
| Local narrative inference, uncertainty, review, undo, or export | [Semantic laboratory](src/semantic/CONTEXT.md) |
| Runtime, deployment boundary, on-device performance or safe release | [Architecture and checks](docs/ARCHITECTURE.md) |
| How these fit together | [System map](CONTEXT.md) |
| Running the demo | [README](README.md) · [Português](README.pt-BR.md) |

Commands run from the repository root. Choose the contract first. Keep complaint volume distinct from customer incidence and operational indicators distinct from a quality ranking.

| Numerical rule | Blocking evidence |
|---|---|
| Monetary is an exact outcome, late is a flag, denominators reflect actual populations. | [Versioned contract](audit/stakeholder_rules.v1.json), [independent executable gate](audit/verify_rules.py) and [local runbook](.agents/skills/verify-complaint-metrics/SKILL.md). |
