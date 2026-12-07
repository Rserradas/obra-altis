# Como o código está organizado

A aplicação abre em `app.js`, que só arranca o resto. O código de cada ecrã está num ficheiro desta pasta.

| Ficheiro | O que tem | Linhas |
|---|---|---|
| `ajuda.js` | Ajuda de cada ecrã e guia de primeira utilização. | 99 |
| `base.js` | Utilidades: datas, texto, ícones, filtros guardados, avisos (toast), permissões. | 247 |
| `calculo.js` | Cálculo do estado da obra a partir dos dados. | 80 |
| `definicoes.js` | Definições: sequência, simulação, acessos e cópia de segurança. | 522 |
| `equipas.js` | Equipas de trabalho e plano das equipas. | 719 |
| `estado.js` | Estado partilhado pela aplicação. Só se muda através das funções set...(), para todos os módulos verem o valor novo. | 19 |
| `ficha.js` | Ficha da atividade. | 407 |
| `folha.js` | Folha da semana: atividades da semana agrupadas por andar, apartamento ou atividade, filtros de andar e apartamentos, para mexer e imprimir (completa ou compacta). | 267 |
| `gantt.js` | Gantt e caminho crítico. Níveis arrastáveis (Ver por). | 580 |
| `nova.js` | Criar e eliminar frações; nova atividade. | 427 |
| `nucleo.js` | Arranque, versão, desenho principal da página e login. | 355 |
| `painel.js` | Precisa de atenção e Painel. | 158 |
| `pendentes.js` | Pendentes: regras, lista, formulários e o ecrã Pendentes. | 335 |
| `plano.js` | Trabalhos: lista, escolha em massa, datas e gravação com as seguintes. | 895 |
| `previsao.js` | Fim da obra. | 242 |
| `proximas.js` | Próximas semanas e impedimentos (o que falta para cada trabalho poder arrancar). | 330 |
| `relgraf.js` | Gráficos do relatório de vistoria: avanço de cada fração vistoriada e Gantt de cada fração. | 85 |
| `relcliente.js` | Relatório para o cliente: capa ALTIS Residences, avanço do apartamento (percentagem mais alta), fotografias por vistoria e zonas comuns. | 287 |
| `logo.js` | Logótipo ALTIS Residences em SVG (vetorizado), cor do texto. | 1 |
| `segurar.js` | O que está a segurar a obra. | 202 |
| `semana.js` | A minha semana, relatório para reunião e pesquisa rápida. | 206 |
| `ultimas.js` | Últimas alterações: lista do que se gravou nesta sessão, para anular depois de o aviso desaparecer. | 120 |
| `unidades.js` | Apartamentos, página da fração, vistoria e fotografias. | 534 |
| `vistorias.js` | Relatórios de vistoria. | 258 |

Fora desta pasta:

- `engine.js`: o motor de datas (dependências, filas das equipas, previsões e simulações).
- `store.js`: onde os dados são lidos e gravados (Firebase na app real, o próprio dispositivo na demo).
- `styles.css`: o aspeto.
- `sw.js`: guarda a aplicação no dispositivo para abrir sem rede. Um ficheiro novo em `js/` tem de entrar na lista `FILES`.

## Regras

- O estado partilhado (`S`, `store` e outros) está em `estado.js` e só se muda com as funções `set...()`.
- Para usar uma função de outro ficheiro, junte o nome ao `import` do topo.
- A versão muda em três sítios: `VERSAO` em `base.js`, `versao.json` e `CACHE` em `sw.js`.
