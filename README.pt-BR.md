# Clearline | Inteligência de atendimento

**Qual fila de reclamações merece revisão primeiro?** Os relatórios de crédito concentram **64.786** reclamações nesta amostra do CFPB, mas cobrança de dívidas reúne mais respostas marcadas como fora do prazo: **114 contra 73**. Se o objetivo é revisar o maior número de atrasos, comece por cobrança. Isso prioriza uma fila, não classifica a qualidade das empresas.

**[Abrir o painel operacional](https://clearline-service-intelligence.pages.dev/)** · [Reproduzir a decisão em um minuto](docs/DEMO_GUIDE.md#revisão-em-um-minuto) · [English](README.md)

![Captura histórica do Comando de Atendimento com indicadores de entrada e resposta](docs/images/pt/overview.png)

## O que conferir

| Evidência | O que ela mostra |
|---|---|
| [Leitura operacional](docs/ANALYSIS_READOUT.pt-BR.md) | São **74.076** reclamações recebidas de **1 a 7 de janeiro de 2025**. Das 320 respostas marcadas como fora do prazo, 114 são de cobrança: 35,6% das exceções. O indicador descreve o processo de resposta do CFPB, não o tempo até resolver o problema. |
| [SQL da comparação](docs/DEMO_GUIDE.md#check-the-math) | Recalcule numerador e denominador no Parquet incluído no repositório. Volume não é taxa por consumidor: a fonte não informa quantos clientes ou transações havia. |
| [Auditoria dos dados](docs/DATA_AUDIT.md) | O resumo separado por empresa e produto exige pelo menos 25 registros por grupo. São 69.351 reclamações em 103 grupos, não as 74.076 da base. Compare recortes equivalentes. |
| [Laboratório semântico](docs/SEMANTIC_LAB.md) | Nesta versão do repositório, o laboratório é opcional e usa exemplos sintéticos para mostrar quando um classificador local atribui ou recusa um rótulo. Não avalia consumidores, comprova fatos nem altera as contagens operacionais. |

O link público abre o painel operacional publicado; a captura é histórica. Se os filtros ainda estiverem carregando, a [consulta SQL de quatro linhas de resultado](docs/DEMO_GUIDE.md#check-the-math) reproduz a comparação sem navegador. Para avaliar esta revisão, incluindo o laboratório, rode o projeto localmente. Alterar o Git não publica uma nova versão na Cloudflare.

## Rodar o painel

Na raiz do repositório, com Node.js 22.12+ e npm:

```sh
npm ci
npm run dev
```

Abra o endereço que o Vite indicar. Os dados preparados já estão no repositório: o painel operacional não exige baixar o CSV do CFPB, instalar Python, carregar modelo ou iniciar um servidor de banco de dados. Use `npm test` para os testes de frontend e `npm run build` para gerar o pacote de produção.

**De onde saem os números:** Python e DuckDB transformam um CSV do CFPB em Parquet e JSON. Um [modelo dbt separado](models/mart_response_performance.sql) projeta o resumo empresa–produto; ele não grava o Parquet publicado. A interface React consulta os dados derivados localmente no navegador. Para reconstruir os dados, siga o [contrato do pipeline](pipeline/CONTEXT.md).

**Fonte e limites:** o [banco de reclamações do CFPB](https://www.consumerfinance.gov/data-research/consumer-complaints/) não representa estatisticamente a experiência de todos os consumidores. Em [14 de agosto de 2026](https://www.consumerfinance.gov/about-us/newsroom/the-cfpb-to-cease-discretionary-publication-of-complaint-narratives-and-visualizations/), o CFPB anunciou que deixaria de publicar relatos no banco. A cobertura narrativa apresentada é um indicador do recorte histórico de janeiro de 2025, não uma garantia de acesso atual aos textos. Nenhum relato individual é necessário para reproduzir este caso.

[Guia do painel](docs/DASHBOARD_GUIDE.pt-BR.md) · [Dicionário de métricas](docs/METRIC_CATALOG.md) · [Mapa do projeto](CONTEXT.md)
