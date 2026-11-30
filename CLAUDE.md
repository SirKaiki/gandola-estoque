# Cais — contexto do projeto

## O que é

Protótipo de um **hub de estoque multicanal** para quem vende em marketplaces: um estoque só, sincronizado com Mercado Livre, Shopee, Amazon e site próprio. Uma venda num canal atualiza os outros na hora e evita vender o que acabou.

- **Para quem:** um contato de um amigo de César (dono do repositório, conta GitHub `SirKaiki`). O contato é pragmático e tem uma grande rede no mercado digital. Ele quer ver algo funcionando antes de investir.
- **Objetivo do demo:** convencer, já no primeiro contato com o link, de que César sabe construir um produto bem-feito. A qualidade visual e a ausência de bugs importam tanto quanto as funções.
- **A confirmar:** o nicho exato (vendedor multicanal) veio da memória de César, e não de um briefing escrito. Mantenha o código fácil de redirecionar.
- **Publicação:** GitHub Pages, a partir da branch `main` e da raiz. URL atual: https://sirkaiki.github.io/gandola-estoque/ (o repositório pode ser renomeado para `cais`).

## Arquitetura

Site estático, **sem build e sem dependências em tempo de execução**:

- `index.html` + `landing.js`: página de apresentação (problema, solução, números, botão "Abrir demo"). Links antigos `/#estoque` redirecionam para o app.
- `app.html`: casca da aplicação (topo, navegação, diálogos).
- `styles.css`: todos os estilos e os tokens de design em `:root`.
- `app.js`: todo o JavaScript num IIFE, com dados de exemplo, estado, cálculos, telas, eventos e simulação.
- `og.png`: prévia de link 1200×630, gerada por `scripts/make_og.py` a partir de `scripts/og/og.html`.
- `fonts/`: Schibsted Grotesk em woff2, licença OFL.
- `favicon.svg`

As telas usam roteamento por hash: `#visao-geral`, `#estoque`, `#pedidos`, `#reposicao` e `#canais`. Cada tela é uma função `viewX()` que devolve HTML. `render()` redesenha a tela atual e preserva o foco. Os eventos são delegados no `document` por meio de `data-acao`.

O estado fica no `localStorage`, na chave `cais-demo-v1`. Preferências do visitante ficam à parte: `cais-tour` (`"visto"`) e `cais-tema` (`claro`/`escuro`; ausente = automático). A função `seed()` gera dados determinísticos em relação à data de hoje, incluindo o pico de Black Friday e Cyber Monday. A função `clean()` valida campo a campo tudo que vem do armazenamento, e qualquer dado inválido faz voltar ao seed.

Outras peças:
- **Canais dinâmicos:** `ALL_CHANNELS` define os seis; `CHANNELS`/`CH_IDS` têm só os conectados (`atualizarCanais()`). Magalu e TikTok Shop entram pelo fluxo `conectarAbrir()`.
- **Kits:** `KITS` é fixo no código. Disponível do kit = mínimo de `floor(disponível ÷ qtd)` dos componentes. Pedido de kit = pedido com os componentes em `itens` e `kit: id`.
- **Alertas:** `alertas()` calcula tudo a partir do estado (sem estoque, pedido aberto há mais de 24 h, compra com previsão vencida). Nada é salvo.
- **CSV:** exportação com `;`, vírgula decimal, BOM e proteção contra fórmula (`celula()`). Importação valida linha a linha; produtos novos ganham `importado: true` e são validados em `clean()`.
- **Tour:** `TOUR` em `app.js`; cada passo tem `view`, seletor `alvo` e texto.
- **Dashboard (visão geral):** `state.vendas` guarda o histórico de 13 a 2 dias atrás como unidades por dia, SKU e canal; ontem e hoje vêm dos pedidos. `diasMetricas()` junta os dois e deriva faturamento, pedidos, margem e mais vendidos. O período (`ui.periodo`: hoje, 7d, 14d) vale para indicadores, gráfico, mais vendidos e desempenho por canal. "Hoje" compara com ontem até o mesmo horário; 7 dias compara com os 7 anteriores. A faixa de operação e as listas de baixo mostram o agora e não seguem o período.

Conceitos do domínio:
- **disponível** = físico − reservado (pedidos `novo` e `separacao`)
- **publicado no canal** = disponível − estoque de segurança, quando o canal e o anúncio estão ativos
- **cobertura** = disponível ÷ giro diário somado dos canais
- **situação:** sem estoque, crítico (cobertura menor que o prazo do fornecedor), repor em breve (menor que o prazo + 7 dias) e saudável

## Regras que não podem ser quebradas

### Segurança
- A **CSP** está na `<meta>` do `index.html` e do `app.html`: `script-src 'self'; style-src 'self'`. Não use scripts inline, `style="..."` em HTML gerado nem `on*=` em atributos. Para larguras dinâmicas, defina `data-w` e aplique via `el.style` no `pos()`, porque o CSSOM é permitido.
- **Todo valor interpolado em HTML passa por `esc()`**, inclusive IDs, SKUs, números de pedido e textos de log.
- Todo campo novo salvo no `localStorage` precisa entrar em `clean()`.
- Sem CDNs nem requisições externas. Fontes, ícones e imagens ficam no repositório.
- Não use `alert`, `confirm` ou `prompt`. Use `<dialog>` e `toast()`.

### Design
- Tokens em `:root`. Cores dos canais (validadas para daltonismo e não reaproveitar para outra coisa): ML `#257DE0`, Shopee `#F47230`, Amazon `#00B894`, Site `#F2A600`. Elas abaixo de 3:1 de contraste exigem rótulo visível ou tabela, que já existem. Canais extras: Magalu `#6A4CE2`, TikTok Shop `#EE7FAC`.
- **Tema escuro:** tokens próprios em `styles.css` (bloco `prefers-color-scheme` + `[data-theme="dark"]`). Canais no escuro, e sempre dentro do dock: ML `#338CED`, Shopee `#E76624`, Amazon `#00A888`, Site `#D28E05`, Magalu `#9887EF`, TikTok `#E24D8B` (validados com `validate_palette.js` contra `#12212D`). Use `--inverse`/`--on-inverse` em vez de `#fff` sobre `--ink`. A escolha fica em `localStorage` `cais-tema` (`theme.js` aplica antes da pintura; `tema-menu.js` cuida do menu).
- Status sempre com **ícone e texto**, nunca só cor.
- O elemento marcante é o **dock escuro** da visão geral, com a sincronização ao vivo. O resto deve ser discreto.
- Evitar: rótulos em CAIXA ALTA, texto meta com "·", "→" em botões, fonte monoespaçada para dados e cards idênticos com sombra.
- `font-variant-numeric: tabular-nums` deixa a vírgula e o ponto largos nesta fonte. Não aplicar.
- Responsivo até 360 px de largura. No celular, as tabelas viram cartões (`.table-cards` com `data-label`). Respeitar `prefers-reduced-motion`.

### Texto (pt-BR)
- Usar maiúscula só no início da frase, verbos diretos e a mesma palavra para a mesma ação em todo o fluxo. Por exemplo, o botão "Receber mercadoria" gera o toast "...recebido".
- Mensagens de erro dizem o que fazer e não pedem desculpas. Estados vazios convidam a agir.

## Como testar

```
python3 -m http.server 8000
python3 scripts/smoke_test.py http://localhost:8000/
```

Se o Chromium do Playwright não estiver instalado, defina `CHROME_PATH` (no ambiente na nuvem: `/opt/pw-browsers/chromium`).

O teste de fumaça (Playwright) percorre todas as telas no desktop e no celular, simula vendas, separa e envia pedidos, gera e recebe compras, pausa um canal e tenta injetar HTML pelo `localStorage`. Ele falha se aparecer erro no console, requisição externa ou HTML injetado. Rode o teste e **olhe os screenshots** em `scripts/out/` antes de dar qualquer tarefa por concluída.

## Backlog — "deixar o site completão"

Itens 1 a 8 entregues (novembro de 2026). Pendente: testar a prévia de link no WhatsApp com o site publicado.

Prioridade alta (primeiro contato com o link):
1. **Prévia de link (Open Graph e Twitter Card).** Imagem `og.png` de 1200×630 no repositório, título, descrição e `og:url` absoluto. Testar no WhatsApp.
2. **Página de apresentação** antes do app, com problema, solução, três números de impacto e o botão "Abrir demo". O app pode ir para `#app/...` ou `app.html`.
3. **Tour guiado** na primeira visita, com 4 a 5 passos: venda entrando, canais atualizando, estoque, reposição e canais. Deve dar para pular e repetir.
4. **Tema claro, escuro e automático**, com tokens próprios para o escuro. Validar as cores dos canais no fundo escuro com o validador de paleta da skill de dataviz.

Prioridade média (profundidade):
5. **Fluxo "Conectar canal" simulado** (Magalu, TikTok Shop): autorização fictícia, depois importação de anúncios com barra de progresso, depois canal ativo.
6. **Central de alertas** (sininho): sem estoque, pedidos parados há mais de 24 h, compras atrasadas.
7. **Kits e variações:** um anúncio "Kit" consome vários SKUs, e a disponibilidade do kit é o mínimo entre os componentes.
8. **Importar CSV de produtos e exportar relatórios** (estoque, pedidos), gerando o arquivo no navegador.

Depois, se o contato topar:
9. PWA (instalável e offline), domínio próprio, busca rápida com Ctrl+K e backend real com integrações por API.
