# Clearline | guia do painel operacional

Este painel ajuda a escolher qual fila de reclamações revisar. Não serve para apontar a “melhor” empresa. Para conferir por que 114 e 73 respostas fora do prazo mudam a prioridade, consulte o [caso de um minuto e sua consulta SQL](DEMO_GUIDE.md#revisão-em-um-minuto). O endereço público abre uma implantação anterior; o guia descreve a versão do repositório.

## Encontrar e filtrar uma visão

- Busque o nome da seção na navegação. **Enter** abre o único resultado; **Escape** limpa a busca. Trocar o idioma muda os rótulos do painel, mas não traduz nem altera as categorias da fonte em inglês.
- Filtre produto, empresa e jurisdição; escolha **1 dia**, **3 dias** ou **Histórico**. A data é de recebimento da reclamação. Os períodos de um ou três dias usam, quando disponível, a janela anterior não sobreposta de mesma duração. O histórico completo não tem outra janela completa para comparação.
- Use uma barra ou o controle acessível pelo teclado na tabela para detalhar um grupo. Acompanhe o caminho, volte um nível ou reinicie. A opção de restaurar a visão limpa os filtros e volta ao período de três dias. Um recorte sem registros não tem taxa de pontualidade de 0%.
- Comparação indisponível não é variação zero. Enquanto houver carregamento ou erro, não interprete os números: tente novamente ou use o [SQL de conferência](DEMO_GUIDE.md#check-the-math).

## Seis visões operacionais e um laboratório separado

| Visão | Pergunta prática | Limite |
|---|---|---|
| Comando de Atendimento | Como se distribuem a entrada diária, o mix de produtos e as mudanças frente a um período comparável? | Sete datas descrevem a amostra; não comprovam tendência, controle estatístico ou incidência. |
| Problemas Emergentes | Quais combinações de problema e produto explicam o volume observado? | Muito volume orienta investigação, não comprova irregularidade. |
| Desempenho de Resposta | Quantas respostas estão marcadas fora do prazo, e entre quantas com situação conhecida? | A pontualidade do CFPB não informa se o problema foi resolvido nem quando. |
| Explorador de Relatos | Compare o indicador histórico de presença de relato e os grupos temáticos. | O painel não exibe trechos individuais como evidência; o rótulo de uma regra não comprova uma alegação. |
| Produto e Geografia | Compare recortes equivalentes e veja quantos pares empresa–produto e reclamações restam ao elevar o mínimo por grupo. | As primeiras linhas exibidas não são o denominador; a fonte não informa exposição de mercado. |
| Confiança dos Dados | Confira quantidade de registros, cobertura e consistência. Use **Verificar arquivo do mart** para confrontar o arquivo com a versão registrada. | Arquivo correspondente não comprova alegações nem a completude da fonte. |
| Laboratório Semântico (opcional, no repositório) | Explore rótulos e abstenções em exemplos explicitamente sintéticos. | Esses exemplos não são registros de consumidores nem referência de acerto sobre reclamações reais. Não alimentam as seis visões. [Método](SEMANTIC_LAB.md). |

## Antes de decidir, leia o denominador

São **74.076 reclamações** recebidas de 1 a 7 de janeiro de 2025. A taxa usa apenas marcações binárias de prazo conhecidas; situação ausente deve ser contada à parte. Há **320** respostas marcadas fora do prazo. A cobertura narrativa é a proporção histórica com texto (20.330/74.076), não um catálogo de relatos acessíveis hoje. Compensação monetária é uma categoria de resposta, não o valor pago nem uma medida de dano.

O resumo publicado por empresa e produto retém grupos com ao menos 25 reclamações. No histórico completo, isso representa **103 grupos e 69.351 reclamações**. Aumentar o limiar na análise de sensibilidade muda o recorte, não os registros originais. Compare a cobertura ao interpretar taxas. [Definições](METRIC_CATALOG.md) · [Leitura analítica](ANALYSIS_READOUT.pt-BR.md).

## O que roda no navegador

Python e DuckDB produzem os dados da versão. Um processo em segundo plano do painel React carrega o SQLite/WASM do próprio site e uma cópia compactada, somente para leitura, derivada dos dados operacionais. Ele confere os bytes com o índice da versão antes de abrir a cópia. O índice operacional não leva textos nem identificadores individuais de reclamação.

**Verificar arquivo do mart** faz outra checagem: baixa o mart selecionado, compara o SHA-256 com o índice e exibe a quantidade de linhas registrada para o arquivo. O botão **não** faz uma nova contagem de linhas do Parquet no navegador. Para conferir por um caminho independente, execute o [SQL em DuckDB](DEMO_GUIDE.md#check-the-math) ou veja a [arquitetura e as medições da versão](ARCHITECTURE.md).

### Conferir os cálculos
Nas páginas operacionais, abra o painel de cálculos para ver o recorte atual, as bases, exclusões e exemplos fixos reconciliados com o extrato publicado. No Laboratório Semântico, o painel separado explica similaridade, abstenção e prioridade da correção humana.
