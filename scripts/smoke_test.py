"""Teste de fumaça do Cais.

Uso:
    python3 -m http.server 8000            # em outro terminal, na raiz do repo
    python3 scripts/smoke_test.py http://localhost:8000/

Requer: pip install playwright && python3 -m playwright install chromium
(ou defina CHROME_PATH com o caminho de um Chrome já instalado)
Screenshots em scripts/out/. Sai com código 1 se encontrar problemas.
"""
import os, sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000/"
APP = URL + "app.html"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(OUT, exist_ok=True)
problemas = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None)
    ctx = b.new_context(locale="pt-BR", timezone_id="America/Sao_Paulo")
    for nome, vp in [("desktop", {"width": 1440, "height": 900}), ("celular", {"width": 390, "height": 844})]:
        pg = ctx.new_page(); pg.set_viewport_size(vp)
        pg.on("console", lambda m, n=nome: problemas.append(f"{n} console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e, n=nome: problemas.append(f"{n} erro JS: {e}"))
        pg.on("dialog", lambda d, n=nome: (problemas.append(f"{n} diálogo nativo: {d.message}"), d.dismiss()))
        pg.on("request", lambda r, n=nome: problemas.append(f"{n} requisição externa: {r.url}") if not r.url.startswith(URL) and not r.url.startswith("data:") else None)
        # Página de apresentação
        pg.goto(URL); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
        pg.screenshot(path=f"{OUT}/{nome}-apresentacao.png", full_page=True)
        if pg.evaluate("document.documentElement.scrollWidth > window.innerWidth"):
            problemas.append(f"{nome}: rolagem horizontal na apresentação")
        pg.locator(".hero a.btn.primary").click(); pg.wait_for_url("**/app.html#visao-geral"); pg.wait_for_timeout(600)
        # Tour guiado: abre na primeira visita e percorre os 5 passos
        if not pg.locator("#tour-card").is_visible(): problemas.append(f"{nome}: tour não abriu na primeira visita")
        for i in range(1, 6):
            pg.wait_for_timeout(350)
            pg.screenshot(path=f"{OUT}/{nome}-tour-{i}.png")
            card, spot = pg.locator("#tour-card").bounding_box(), pg.locator("#tour-spot").bounding_box()
            vh = vp["height"]
            if card["y"] < 0 or card["y"] + card["height"] > vh or card["x"] < 0 or card["x"] + card["width"] > vp["width"]:
                problemas.append(f"{nome}: cartão do tour fora da tela no passo {i}")
            if spot["height"] < 40: problemas.append(f"{nome}: destaque do tour vazio no passo {i}")
            pg.click("#tour-next")
        pg.wait_for_timeout(300)
        if pg.locator("#tour-card").is_visible(): problemas.append(f"{nome}: tour não fechou ao concluir")
        pg.click("[data-acao='tour']"); pg.wait_for_timeout(200); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
        if pg.locator("#tour-card").is_visible(): problemas.append(f"{nome}: Esc não fechou o tour")
        pg.reload(); pg.wait_for_timeout(500)
        if pg.locator("#tour-card").is_visible(): problemas.append(f"{nome}: tour reapareceu depois de visto")
        # Central de alertas: sem estoque, pedidos parados, compra atrasada
        pg.click("#alert-btn"); pg.wait_for_timeout(200)
        pg.screenshot(path=f"{OUT}/{nome}-alertas.png")
        textos = pg.locator(".alert-title").all_inner_texts()
        for trecho in ["sem estoque", "há mais de 24 h", "atrasada"]:
            if not any(trecho in t for t in textos): problemas.append(f"{nome}: alerta '{trecho}' não apareceu ({textos})")
        pg.locator("[data-acao='alerta-ir']", has_text="Ver pedidos").click(); pg.wait_for_timeout(300)
        if not pg.url.endswith("#pedidos") or not pg.locator("#alert-panel").is_hidden(): problemas.append(f"{nome}: 'Ver pedidos' não levou aos pedidos")
        pg.goto(APP + "#visao-geral"); pg.wait_for_timeout(300)
        # Dashboard: período, indicadores, gráficos, canais, mais vendidos, operação
        for per in ["hoje", "7d", "14d"]:
            pg.click(f"[data-acao='periodo'][data-id='{per}']"); pg.wait_for_timeout(250)
            pg.screenshot(path=f"{OUT}/{nome}-dash-{per}.png", full_page=True)
            if pg.locator(".kpis .kpi").count() != 4: problemas.append(f"{nome}: dashboard {per} sem os 4 indicadores")
            if pg.locator(".ch-table tbody tr").count() < 2: problemas.append(f"{nome}: tabela de canais vazia em {per}")
            if not pg.locator(".rank li").count(): problemas.append(f"{nome}: mais vendidos vazio em {per}")
            # "Hoje" só tem comparação quando ontem já vendia no mesmo horário (de madrugada, não)
            if per != "hoje" and pg.locator(".kpis .delta-v").count() != 4: problemas.append(f"{nome}: indicadores sem comparação com o período anterior em {per}")
            esperado = ".ln-hoje" if per == "hoje" else ".col"
            if not pg.locator(f"#chart {esperado}").count(): problemas.append(f"{nome}: gráfico errado em {per}")
        pg.click("[data-acao='periodo'][data-id='hoje']"); pg.wait_for_timeout(200)
        pg.locator("#chart").scroll_into_view_if_needed(); pg.wait_for_timeout(200)
        pg.locator("#chart .hit").nth(10).hover(force=True); pg.wait_for_timeout(150)
        if pg.locator("#tooltip").is_hidden() or pg.locator("#chart .xhair").get_attribute("visibility") != "visible":
            problemas.append(f"{nome}: tooltip ou mira do gráfico por hora não apareceu")
        pg.screenshot(path=f"{OUT}/{nome}-dash-tooltip.png")
        pg.mouse.move(0, 0)
        pg.click("[data-acao='ir'][data-id='pedidos:parados']"); pg.wait_for_timeout(300)
        if pg.locator("[data-pfiltro='parados'][aria-pressed='true']").count() != 1 or not pg.locator("#view tbody tr").count():
            problemas.append(f"{nome}: atalho 'Parados há 24 h' não abriu os pedidos parados")
        pg.goto(APP + "#visao-geral"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/{nome}-visao-geral.png", full_page=True)
        pg.click("#sim-btn"); pg.wait_for_timeout(400)
        # Kits: simula vendas até sair um kit (cerca de 5% das vendas)
        for _ in range(250):
            pg.click("#sim-btn")
            if "Kits" in pg.locator(".dock-core-label").inner_text(): break
        else: problemas.append(f"{nome}: nenhuma venda de kit em 250 simulações")
        pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/{nome}-dock-kit.png")
        pg.goto(APP + "#estoque"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/{nome}-estoque.png", full_page=True)
        if pg.locator("#kits-t").count() != 1 or pg.locator(".kit-comp").count() != 3: problemas.append(f"{nome}: painel de kits incompleto")
        pg.locator(".kit-comp [data-acao='abrir'][data-id='PEL-VID-3D']").click(); pg.wait_for_timeout(300)
        if not pg.locator("#drawer .tag-lim").count(): problemas.append(f"{nome}: película não aparece limitando o kit")
        pg.keyboard.press("Escape")
        pg.fill("#busca", "Smartwatch"); pg.wait_for_timeout(200)
        pg.locator("tr.clickable").first.click(); pg.wait_for_timeout(300)
        if pg.locator("#drawer .var-chip").count() != 2: problemas.append(f"{nome}: variações do smartwatch não aparecem")
        pg.screenshot(path=f"{OUT}/{nome}-variacoes.png")
        pg.keyboard.press("Escape"); pg.fill("#busca", ""); pg.wait_for_timeout(200)
        pg.locator("tr.clickable").first.click(); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/{nome}-produto.png")
        pg.click("#drawer [data-acao='entrada']"); pg.fill("#entrada-qtd", "50"); pg.click("#dlg-entrada button[type=submit]"); pg.wait_for_timeout(200)
        pg.keyboard.press("Escape")
        pg.goto(APP + "#pedidos"); pg.wait_for_timeout(300); pg.click("[data-pfiltro='novo']")
        pg.screenshot(path=f"{OUT}/{nome}-pedidos.png")
        if not pg.locator("#view .tag", has_text="Kit").count(): problemas.append(f"{nome}: pedido de kit não aparece na fila")
        pg.click("[data-acao='separar-todos']"); pg.click("[data-pfiltro='separacao']"); pg.locator("[data-acao='enviar']").first.click()
        pg.goto(APP + "#reposicao"); pg.wait_for_timeout(300)
        pg.locator("[data-acao='selecionar']").first.check(); pg.click("[data-acao='gerar-pc']"); pg.locator("[data-acao='receber']").first.click()
        pg.screenshot(path=f"{OUT}/{nome}-reposicao.png", full_page=True)
        pg.goto(APP + "#canais"); pg.wait_for_timeout(300)
        pg.locator("[data-acao='canal']").first.uncheck(force=True); pg.wait_for_timeout(200)
        pg.screenshot(path=f"{OUT}/{nome}-canais.png", full_page=True)
        # Conectar canal: autorização, importação com progresso, canal ativo
        pg.click("[data-acao='conectar'][data-id='mg']"); pg.wait_for_timeout(200)
        pg.screenshot(path=f"{OUT}/{nome}-conectar-1.png")
        pg.click("[data-con='autorizar']"); pg.wait_for_timeout(1200)
        pg.screenshot(path=f"{OUT}/{nome}-conectar-2.png")
        pg.wait_for_selector("[data-con='concluir']", timeout=8000)
        pg.screenshot(path=f"{OUT}/{nome}-conectar-3.png")
        pg.click("[data-con='concluir']"); pg.wait_for_timeout(300)
        if not pg.locator("#ch-mg").count(): problemas.append(f"{nome}: Magalu não apareceu como canal depois de conectar")
        pg.click("[data-acao='conectar'][data-id='tt']"); pg.click("[data-con='autorizar']"); pg.wait_for_timeout(500)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(2600)
        if pg.locator("#ch-tt").count(): problemas.append(f"{nome}: cancelar a importação conectou o TikTok Shop mesmo assim")
        pg.screenshot(path=f"{OUT}/{nome}-canais-conectado.png", full_page=True)
        for _ in range(12): pg.click("#sim-btn")
        pg.goto(APP + "#visao-geral"); pg.wait_for_timeout(400)
        pg.screenshot(path=f"{OUT}/{nome}-visao-geral-5-canais.png", full_page=True)
        pg.close()

    # Injeção via localStorage
    pg = ctx.new_page()
    pg.on("dialog", lambda d: (problemas.append(f"XSS executou: {d.message}"), d.dismiss()))
    pg.goto(APP); pg.wait_for_timeout(400)
    pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('cais-demo-v1'));
        s.pedidos[0].numero = '<img src=x onerror=alert(1)>';
        s.atividade[0].texto = '"><svg onload=alert(2)>';
        localStorage.setItem('cais-demo-v1', JSON.stringify(s)); }""")
    for v in ["", "#pedidos"]:
        pg.goto(APP + v); pg.wait_for_timeout(300)
        if pg.locator("#view img, #view svg[onload]").count():
            problemas.append(f"HTML injetado renderizado em {v or 'visão geral'}")
    # Tema escuro automático (sistema escuro) e escolha manual pelo menu
    escuro = b.new_context(locale="pt-BR", timezone_id="America/Sao_Paulo", color_scheme="dark")
    for nome, vp in [("desktop", {"width": 1440, "height": 900}), ("celular", {"width": 390, "height": 844})]:
        pg = escuro.new_page(); pg.set_viewport_size(vp)
        pg.on("console", lambda m, n=nome: problemas.append(f"{n} escuro console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e, n=nome: problemas.append(f"{n} escuro erro JS: {e}"))
        pg.goto(URL); pg.evaluate("localStorage.clear(); localStorage.setItem('cais-tour', 'visto')"); pg.reload(); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/{nome}-escuro-apresentacao.png", full_page=True)
        for v in ["visao-geral", "estoque", "canais"]:
            pg.goto(APP + "#" + v); pg.wait_for_timeout(400)
            pg.screenshot(path=f"{OUT}/{nome}-escuro-{v}.png", full_page=True)
            if pg.evaluate("document.documentElement.scrollWidth > window.innerWidth"):
                problemas.append(f"{nome}: rolagem horizontal em {v}")
        fundo = pg.evaluate("getComputedStyle(document.body).backgroundColor")
        if fundo != "rgb(11, 23, 33)": problemas.append(f"{nome}: tema automático não ficou escuro ({fundo})")
        pg.click("#theme-btn"); pg.wait_for_timeout(100)
        pg.screenshot(path=f"{OUT}/{nome}-escuro-menu-tema.png")
        pg.click("[data-tema='claro']"); pg.reload(); pg.wait_for_timeout(300)
        if pg.evaluate("document.documentElement.dataset.theme") != "light": problemas.append(f"{nome}: tema claro não persistiu")
        if pg.evaluate("getComputedStyle(document.body).backgroundColor") != "rgb(238, 242, 244)": problemas.append(f"{nome}: tema claro não aplicou")
        pg.close()
    escuro.close()

    # CSV: importar produtos (com linha inválida, HTML e fórmula) e exportar relatórios
    pg = ctx.new_page(); pg.set_viewport_size({"width": 1440, "height": 900})
    pg.on("dialog", lambda d: (problemas.append(f"CSV: diálogo nativo/XSS: {d.message}"), d.dismiss()))
    pg.on("pageerror", lambda e: problemas.append(f"CSV erro JS: {e}"))
    pg.goto(URL); pg.evaluate("localStorage.clear(); localStorage.setItem('cais-tour', 'visto')")
    pg.goto(APP + "#estoque"); pg.wait_for_timeout(300)
    csv_path = os.path.join(OUT, "teste-import.csv")
    with open(csv_path, "w", encoding="cp1252") as f:
        f.write("SKU;Nome;Variação;Categoria;Custo;Preço;Físico;Segurança;Prazo;Fornecedor\n"
                "FON-BT-PRT;;;;;;999;7;;\n"
                "LAN-USB-RGB;Lanterna recarregável;USB-C;Casa;18,50;59,90;120;5;12;Luz & Cia Atacado\n"
                "BAD-PRECO;Produto ruim;;;10;abc;5;;;\n"
                "XSS-1;<img src=x onerror=alert(1)>;=HYPERLINK(\"x\");Teste;1;2;3;0;10;Forn\n")
    pg.click("[data-acao='importar']"); pg.set_input_files("#importar-arquivo", csv_path); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/desktop-importar.png")
    prev = pg.locator("#importar-preview").inner_text()
    if "Linha 4" not in prev or "2 produtos novos" not in prev or "1 atualizado" not in prev: problemas.append(f"CSV: prévia inesperada: {prev!r}")
    pg.click("#importar-btn"); pg.wait_for_timeout(300)
    if pg.locator("#view img").count(): problemas.append("CSV: HTML do nome importado foi renderizado")
    if not pg.locator("#view .prod-sku", has_text="LAN-USB-RGB").count(): problemas.append("CSV: produto novo não apareceu no estoque")
    pg.reload(); pg.wait_for_timeout(300)
    if not pg.locator("#view .prod-sku", has_text="LAN-USB-RGB").count(): problemas.append("CSV: produto importado não sobreviveu ao recarregar (clean)")
    pg.screenshot(path=f"{OUT}/desktop-estoque-importado.png", full_page=True)
    with pg.expect_download() as dl: pg.click("[data-acao='exportar-estoque']")
    txt = open(dl.value.path(), encoding="utf-8").read()
    if not txt.startswith("\ufeffSKU;Produto"): problemas.append("CSV: exportação de estoque sem BOM ou cabeçalho")
    if "FON-BT-PRT;Fone Bluetooth TWS;Preto;Áudio;Shenzhen Link Importação;999;" not in txt: problemas.append("CSV: físico importado não saiu na exportação")
    if ";'=HYPERLINK" not in txt.replace('"', ""): problemas.append("CSV: fórmula exportada sem proteção")
    pg.goto(APP + "#pedidos"); pg.wait_for_timeout(300)
    with pg.expect_download() as dl: pg.click("[data-acao='exportar-pedidos']")
    linhas = open(dl.value.path(), encoding="utf-8-sig", newline="").read().strip().split("\r\n")
    if linhas[0] != "Canal;Pedido;Data;Hora;Itens;SKUs;Unidades;Total;Situação" or len(linhas) < 20: problemas.append(f"CSV: exportação de pedidos inesperada ({len(linhas)} linhas)")
    pg.close()

    # Largura mínima: 360 px sem rolagem horizontal
    pg = ctx.new_page(); pg.set_viewport_size({"width": 360, "height": 740})
    pg.goto(URL); pg.evaluate("localStorage.setItem('cais-tour', 'visto')")
    for v in ["", "app.html#visao-geral", "app.html#estoque", "app.html#pedidos", "app.html#reposicao", "app.html#canais"]:
        pg.goto(URL + v); pg.wait_for_timeout(300)
        if pg.evaluate("document.documentElement.scrollWidth > window.innerWidth"):
            problemas.append(f"360 px: rolagem horizontal em {v or 'apresentação'}")
    pg.screenshot(path=f"{OUT}/360-canais.png"); pg.close()

    # Botão "Vendas ao vivo" no celular: ícone visível, não só a bolinha
    pg = ctx.new_page(); pg.set_viewport_size({"width": 390, "height": 844})
    pg.goto(APP); pg.wait_for_timeout(300)
    if not pg.locator("#live-btn .live-ic").is_visible(): problemas.append("celular: botão Vendas ao vivo sem ícone")
    pg.close()

    # Rodapé e páginas legais: links funcionam, sem rolagem horizontal a 360 px
    for vp in [{"width": 1440, "height": 900}, {"width": 360, "height": 740}]:
        pg = ctx.new_page(); pg.set_viewport_size(vp)
        pg.on("console", lambda m: problemas.append(f"legal console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: problemas.append(f"legal erro JS: {e}"))
        for pagina, titulo in [("termos.html", "Termos de uso"), ("privacidade.html", "Privacidade")]:
            pg.goto(URL); pg.evaluate("localStorage.setItem('cais-tour', 'visto')")
            pg.locator(f".site-foot a[href='{pagina}']").first.click(); pg.wait_for_load_state(); pg.wait_for_timeout(200)
            if pg.locator("h1").inner_text() != titulo: problemas.append(f"rodapé: link para {pagina} não abriu a página certa")
            if pg.evaluate("document.documentElement.scrollWidth > window.innerWidth"): problemas.append(f"{vp['width']} px: rolagem horizontal em {pagina}")
            pg.screenshot(path=f"{OUT}/{vp['width']}-{pagina.replace('.html', '')}.png", full_page=True)
        pg.goto(APP + "#estoque"); pg.wait_for_timeout(300)
        pg.evaluate("window.scrollTo(0, document.body.scrollHeight)"); pg.wait_for_timeout(200)
        if not pg.locator(".app-foot a[href='termos.html']").is_visible(): problemas.append(f"{vp['width']} px: rodapé do app escondido")
        pg.screenshot(path=f"{OUT}/{vp['width']}-app-rodape.png")
        pg.close()

    # Página 404 (só quando o site está sob /gandola-estoque/, como no GitHub Pages)
    if URL.rstrip("/").endswith("/gandola-estoque"):
        pg = ctx.new_page()
        pg.on("console", lambda m: problemas.append(f"404 console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
        resp = pg.goto(URL + "404.html"); pg.wait_for_timeout(300)
        if "Esta página não existe" not in pg.locator("h1").inner_text(): problemas.append("404: título errado")
        if pg.evaluate("getComputedStyle(document.body).fontFamily").find("Schibsted") < 0: problemas.append("404: estilos não carregaram")
        pg.screenshot(path=f"{OUT}/404.png"); pg.close()

    # Links antigos (/#estoque) vão para o app
    pg = ctx.new_page(); pg.goto(URL + "#estoque"); pg.wait_for_timeout(400)
    if not pg.url.endswith("app.html#estoque"): problemas.append(f"Link antigo não redirecionou: {pg.url}")
    pg.close()

    # Prévia de link (Open Graph e Twitter Card)
    pg = ctx.new_page(); pg.goto(URL)
    meta = pg.evaluate("""() => Object.fromEntries([...document.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]')]
        .map(m => [m.getAttribute('property') || m.getAttribute('name'), m.content]))""")
    for k in ["og:title", "og:description", "og:url", "og:image", "og:image:width", "og:image:height", "twitter:card", "twitter:image"]:
        if not meta.get(k): problemas.append(f"Open Graph: falta {k}")
    for k in ["og:url", "og:image", "twitter:image"]:
        if meta.get(k) and not meta[k].startswith("https://"): problemas.append(f"Open Graph: {k} precisa ser absoluto")
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    with open(os.path.join(raiz, "og.png"), "rb") as f:
        cab = f.read(24)
    if int.from_bytes(cab[16:20], "big") != 1200 or int.from_bytes(cab[20:24], "big") != 630:
        problemas.append("og.png precisa ter 1200×630")
    if os.path.getsize(os.path.join(raiz, "og.png")) > 300_000:
        problemas.append("og.png passou de 300 KB (o WhatsApp pode não mostrar)")
    b.close()

if problemas:
    print("PROBLEMAS:\n" + "\n".join(problemas)); sys.exit(1)
print(f"OK. Screenshots em {OUT}")
