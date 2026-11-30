# Cais — estoque único para quem vende em marketplaces

Protótipo de um hub de estoque multicanal. O vendedor mantém **um estoque só**, e o Cais publica e sincroniza esse estoque no Mercado Livre, na Shopee, na Amazon e no site próprio. Uma venda em qualquer canal atualiza os outros na hora, então a loja não vende o que já não tem.

**Demo:** https://sirkaiki.github.io/gandola-estoque/

## O que o protótipo mostra

- **Apresentação** (raiz do site): o problema, a solução e o botão para abrir a demo, que fica em `app.html`. Na primeira visita, um tour de cinco passos mostra o essencial.

- **Visão geral**: a última venda e o estoque sendo atualizado em todos os canais; a operação de agora (pedidos por etapa, parados, valor em estoque, compras); e um painel de vendas com período (hoje, 7 ou 14 dias) que mostra faturamento, pedidos, ticket médio e margem comparados com o período anterior, o faturamento por hora contra ontem ou por canal e por dia, os mais vendidos e o desempenho de cada canal depois das taxas.
- **Estoque**: físico, reservado (vendido e ainda não enviado), disponível e cobertura em dias pelo ritmo de venda somado dos canais. No detalhe do produto aparecem o preço e o lucro por canal, o estoque de segurança e a opção de ligar ou desligar o anúncio em cada canal.
- **Pedidos**: fila única com os pedidos de todos os canais. Ao marcar um pedido como enviado, o sistema dá baixa no estoque físico. Ao cancelar, as unidades voltam para os anúncios.
- **Reposição**: sugestões de compra pelo giro e pelo prazo de cada fornecedor, descontando o que já está a caminho. Gera um pedido de compra por fornecedor, e ao receber a mercadoria o estoque e os anúncios são atualizados.
- **Canais**: anúncios ativos e pausados, vendas por canal, sincronização manual, a opção de pausar as vendas de um canal inteiro e a conexão simulada de Magalu e TikTok Shop.
- **Kits e variações**: kits que consomem vários SKUs, com disponibilidade igual à do componente que limita, e variações do mesmo anúncio.
- **Alertas**: produtos sem estoque, pedidos parados há mais de 24 h e compras atrasadas.
- **CSV**: importação de produtos e exportação de estoque e pedidos, tudo gerado no navegador.
- **Tema** claro, escuro ou automático.

O botão **Simular venda** gera uma venda num canal aleatório, e **Vendas ao vivo** gera uma a cada 7 segundos. Assim dá para ver a sincronização acontecendo durante uma apresentação.

## Como funciona

Página estática em HTML, CSS e JavaScript puro, sem build e sem servidor. Os dados são fictícios e gerados em relação à data de hoje, incluindo o pico da Black Friday. Tudo que for alterado fica salvo no `localStorage` do navegador, e o link "Restaurar dados de exemplo" volta ao estado original.

Para rodar localmente:

```
python3 -m http.server
```

Depois abra `http://localhost:8000`.

## Segurança

- **Content Security Policy** restritiva: a página só carrega scripts, estilos e fontes do próprio site. Não há scripts inline nem conexões externas.
- **Sem terceiros**: a fonte Schibsted Grotesk, sob licença SIL OFL, é servida pelo repositório, e o `Referrer-Policy` é `no-referrer`.
- **Proteção contra XSS**: todo valor inserido no HTML passa por escape.
- **Dados do navegador validados**: o que vem do `localStorage` é conferido campo a campo contra o catálogo. Dados corrompidos ou alterados são descartados.
- **Sem backend, login ou dados pessoais reais**: não há segredos nem dependências no repositório.

Limitação conhecida: o GitHub Pages não permite configurar cabeçalhos HTTP, então não há `frame-ancestors` nem `X-Frame-Options`. Na versão com backend, esses cabeçalhos devem ser configurados no servidor.

## Do protótipo ao produto

1. Integração real com as APIs dos marketplaces (Mercado Livre, Shopee e Amazon SP-API) para importar anúncios e pedidos e atualizar quantidades.
2. Backend com fila de sincronização, banco de dados e login por empresa e por usuário.
3. Etiquetas de envio, notas fiscais e integração com ERPs como o Bling.
4. Relatórios de margem por canal, curva ABC e previsão de ruptura.
