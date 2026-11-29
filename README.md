# Gôndola — controle de estoque para supermercados

Demo de um sistema de estoque pensado para mercados e varejo. Mostra o que precisa de atenção hoje: produtos para repor, vencendo, vencidos ou sem estoque. Também registra entradas e saídas.

**Acesse o demo:** https://sirkaiki.github.io/gandola-estoque/

## O que dá para fazer

- **Hoje na loja**: os produtos que precisam de ação aparecem como etiquetas de gôndola, em ordem de urgência: vencido, sem estoque, vencendo e abaixo do mínimo. Mostra também as vendas do dia, o valor em estoque, as perdas da semana e os mais vendidos.
- **Produtos**: busca por nome ou código de barras, filtro por categoria e cadastro e edição de produtos com estoque mínimo, validade, custo e preço.
- **Movimentações**: entradas (recebimento de fornecedor, devolução, ajuste) e saídas (venda, perda por vencimento, avaria, ajuste), com o histórico agrupado por dia. A entrada pode atualizar a validade do lote.

## Como funciona

É uma página única em HTML, CSS e JavaScript puro, sem build e sem servidor. Os dados de exemplo são gerados em relação à data de hoje, então os alertas de validade sempre fazem sentido. O que for alterado fica salvo no `localStorage` do navegador. O link "Restaurar dados de exemplo" volta tudo ao estado original.

Para rodar localmente, sirva a pasta com qualquer servidor estático, por exemplo `python3 -m http.server`, e abra `http://localhost:8000`.

## Segurança

- **Content Security Policy** restritiva via `<meta>`: só carrega scripts, estilos e fontes do próprio site. Não há scripts inline nem conexões externas.
- **Sem terceiros**: as fontes (Barlow, licença SIL OFL) são servidas pelo próprio repositório. Nenhuma requisição sai para Google ou CDNs, e o `Referrer-Policy` é `no-referrer`.
- **Proteção contra XSS**: todo texto inserido na página passa por escape de HTML.
- **Dados do navegador validados**: o que vem do `localStorage` é checado campo a campo. Dados corrompidos ou alterados à mão são descartados.
- **Sem backend, login ou dados pessoais**: não há segredos nem dependências no repositório.

Limitação conhecida: o GitHub Pages não permite configurar cabeçalhos HTTP, então não há `frame-ancestors` ou `X-Frame-Options` contra embutir o site em iframe. Para um demo sem login e sem dados reais, o risco é baixo. Numa versão de produção com backend, esses cabeçalhos devem ser configurados no servidor.

## Próximos passos possíveis

- Leitura de código de barras pela câmera do celular
- Backend com banco de dados e login por loja e por usuário
- Pedido de compra automático para o fornecedor quando o estoque atinge o mínimo
- Integração com o PDV para dar baixa nas vendas automaticamente
- Relatórios de perdas, giro e curva ABC
