# Clearline | which queue should be reviewed first?

[Open the deployed dashboard](https://clearline-service-intelligence.pages.dev/) · [Português](#revisão-em-um-minuto)

If the hosted filters are still loading, skip to the [SQL and four expected rows](#check-the-math). The tour also works with the [local operational dashboard](../README.md#run-the-dashboard-locally).

## One-minute review

1. Open **Response Performance**, select **History** (all seven days), and leave product, company and jurisdiction unfiltered. There are **320 responses flagged as untimely** among 74,076 complaints received 1–7 January 2025. The default three-day view is a different population.
2. Set **Product → Debt collection**. There are **114** untimely responses among **4,369** complaints. Switch to **Credit reporting or other personal consumer reports**: **73** among **64,786**. If the aim is to review the largest number of recorded exceptions, start with debt collection, despite its smaller intake.
3. Change the question to *which category has a high fraction of late responses?* **Debt or credit management** has **34 of 153** (22.22%). That small queue deserves investigation, but it does not contain the most exceptions. Neither calculation is a rate per customer, and the received period is not a response timestamp.

## Revisão em um minuto

1. Em **Desempenho de Resposta**, selecione **Histórico** e deixe todos os filtros abertos. São **320 respostas fora do prazo em 74.076 reclamações** recebidas de 1 a 7 de janeiro de 2025. A tela inicial usa outro recorte, de três dias.
2. Em **Produto**, escolha **Debt collection**: **114 de 4.369**. Troque para **Credit reporting or other personal consumer reports**: **73 de 64.786**. Para revisar o maior volume de exceções, comece por cobrança de dívidas, não pelo produto com mais reclamações.
3. Se o critério mudar para a *proporção* de atrasos, **Debt or credit management** registra **34 de 153** (22,22%). Vale investigar, mas essa fila não tem o maior número absoluto de atrasos. O denominador é reclamações no recorte, não clientes; a data é de recebimento, não de resposta.

## Check the math

From the repository root, run this SQL in DuckDB against the shipped complaint mart. It includes an all-product total rather than renormalizing across the three example rows. No raw CSV, narrative text or service credentials are required.

```sql
WITH counts AS (
  SELECT product, count(*) AS complaints,
         count(*) FILTER (WHERE timely = 0) AS untimely
  FROM read_parquet('public/data/mart_complaints.parquet')
  GROUP BY GROUPING SETS ((product), ())
)
SELECT coalesce(product, 'All products') AS scope, complaints, untimely,
       round(100.0 * untimely / complaints, 2) AS pct_untimely
FROM counts
WHERE product IS NULL OR product IN
  ('Debt collection', 'Credit reporting or other personal consumer reports',
   'Debt or credit management')
ORDER BY untimely DESC;
```

| Scope | Complaints | Untimely | % untimely |
|---|---:|---:|---:|
| All products | 74,076 | 320 | 0.43 |
| Debt collection | 4,369 | 114 | 2.61 |
| Credit reporting or other personal consumer reports | 64,786 | 73 | 0.11 |
| Debt or credit management | 153 | 34 | 22.22 |

**Stop here before calling this a performance ranking.** The `timely` flag does not say whether the consumer agreed, received compensation, or had the problem resolved. For a separate text-review demonstration, the local [semantic lab](SEMANTIC_LAB.md) uses synthetic examples. It is not a model of the consumers in the operational extract.

[English analysis](ANALYSIS_READOUT.md) · [Leitura em português](ANALYSIS_READOUT.pt-BR.md)
