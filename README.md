# Cais — um estoque só para todos os seus canais

[![Teste de fumaça](https://github.com/SirKaiki/gandola-estoque/actions/workflows/smoke.yml/badge.svg)](https://github.com/SirKaiki/gandola-estoque/actions/workflows/smoke.yml)

Protótipo de um hub de estoque multicanal. O vendedor mantém **um estoque só**, e o Cais publica e sincroniza esse estoque no Mercado Livre, na Shopee, na Amazon e no site próprio. Uma venda em qualquer canal atualiza os outros na hora, então a loja não vende o que já não tem.

**[Abrir a demo](https://sirkaiki.github.io/gandola-estoque/)**: funciona no navegador, sem cadastro, com dados fictícios.

![Visão geral do Cais: a última venda sincronizada nos quatro canais, a operação do momento e o painel de vendas dos últimos 7 dias](docs/visao-geral.png)

<p align="center">
  <img src="docs/celular-claro.png" width="260" alt="Cais no celular, tema claro">
  &nbsp;&nbsp;
  <img src="docs/celular-escuro.png" width="260" alt="Cais no celular, tema escuro">
</p>

## O que o protótipo mostra

- **Visão geral**: a última venda e o estoque sendo atualizado em todos os canais; a operação do momento (pedidos por etapa, parados, valor em estoque, compras); e um painel de vendas por período (hoje, 7 ou 14 dias) com faturamento, pedidos, ticket médio e margem comparados com o período anterior, faturamento por hora ou por canal, mais vendidos e desempenho de cada canal depois das taxas.
- **Estoque**: físico, reservado (vendido e ainda não enviado), disponível e cobertura em dias pelo ritmo de venda somado dos canais. No detalhe do produto aparecem preço e lucro por canal, estoque de segurança, variações e a opção de ligar ou desligar o anúncio em cada canal.
- **Kits**: anúncios que consomem vários SKUs, com disponibilidade igual à do componente que limita.
- **Pedidos**: fila única com os pedidos de todos os canais. Ao marcar um pedido como enviado, o sistema dá baixa no estoque físico. Ao cancelar, as unidades voltam para os anúncios.
- **Reposição**: sugestões de compra pelo giro e pelo prazo de cada fornecedor, descontando o que já está a caminho. Gera um pedido de compra por fornecedor, e ao receber a mercadoria o estoque e os anúncios são atualizados.
- **Canais**: anúncios ativos e pausados, vendas por canal, sincronização manual, pausa das vendas de um canal inteiro e conexão simulada de novos canais (Magalu e TikTok Shop).
- **Alertas**: produtos sem estoque, pedidos parados há mais de 24 h e compras atrasadas.
- **CSV**: importação de produtos e exportação de estoque e pedidos, tudo gerado no navegador.
- **Experiência**: página de apresentação, tour guiado na primeira visita, tema claro, escuro ou automático e layout para celular a partir de 360 px.

O botão **Simular venda** gera uma venda num canal aleatório, e **Vendas ao vivo** gera uma a cada 7 segundos. Assim dá para ver a sincronização acontecendo durante uma apresentação.

## Como funciona

Site estático em HTML, CSS e JavaScript puro, sem build, sem dependências e sem servidor. Os dados são fictícios e gerados em relação à data de hoje, com quatro semanas de histórico. Tudo que for alterado fica salvo no `localStorage` do navegador, e o link "Restaurar dados de exemplo" volta ao estado original.

Para rodar localmente:

```
python3 -m http.server 8000
```

Depois abra `http://localhost:8000`.

## Qualidade

- **Teste de fumaça automatizado** (`scripts/smoke_test.py`, com Playwright) a cada push: percorre todas as telas no desktop e no celular, nos temas claro e escuro, a 360 px de largura, simula vendas, envia pedidos, gera e recebe compras, conecta canais, importa e exporta CSV e tenta injetar HTML. Falha com qualquer erro no console, requisição externa ou HTML injetado.
- **Acessibilidade**: status sempre com ícone e texto, gráficos com descrição e tabela alternativa, navegação por teclado, foco visível e `prefers-reduced-motion` respeitado.
- **Cores validadas** para daltonismo nos dois temas.

## Segurança

- **Content Security Policy** restritiva: a página só carrega scripts, estilos e fontes do próprio site. Não há scripts inline nem conexões externas.
- **Sem terceiros**: a fonte Schibsted Grotesk, sob licença SIL OFL, é servida pelo repositório, e o `Referrer-Policy` é `no-referrer`.
- **Proteção contra XSS**: todo valor inserido no HTML passa por escape.
- **Dados do navegador validados**: o que vem do `localStorage` é conferido campo a campo. Dados corrompidos ou alterados são descartados.
- **CSV seguro**: células exportadas que começam com `=`, `+`, `-` ou `@` são protegidas contra injeção de fórmula na planilha.
- **Sem backend, login ou dados pessoais reais**: não há segredos nem dependências no repositório.

Limitação conhecida: o GitHub Pages não permite configurar cabeçalhos HTTP, então não há `frame-ancestors` nem `X-Frame-Options`. Na versão com backend, esses cabeçalhos devem ser configurados no servidor.

## Do protótipo ao produto

1. Integração real com as APIs dos marketplaces (Mercado Livre, Shopee e Amazon SP-API) para importar anúncios e pedidos e atualizar quantidades.
2. Backend com fila de sincronização, banco de dados e login por empresa e por usuário.
3. Etiquetas de envio, notas fiscais e integração com ERPs como o Bling.
4. Relatórios de margem por canal, curva ABC e previsão de ruptura.

## Licença

© 2026 SirKaiki. Todos os direitos reservados. O código está público para avaliação do protótipo; uso, cópia ou redistribuição dependem de autorização. A fonte Schibsted Grotesk segue sua própria licença ([SIL OFL](fonts/OFL-LICENSE.txt)).
