"""Gera as imagens do README em docs/ a partir do site rodando localmente.

Uso:
    python3 -m http.server 8000            # em outro terminal, na raiz do repo
    python3 scripts/make_screens.py http://localhost:8000/
(defina CHROME_PATH se o Chromium do Playwright não estiver instalado)
"""
import io, os, sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000/"
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(RAIZ, "docs")
os.makedirs(DOCS, exist_ok=True)


def preparar(pg, tema=None):
    pg.goto(URL + "app.html")
    pg.evaluate("localStorage.clear(); localStorage.setItem('cais-tour', 'visto')")
    if tema:
        pg.evaluate(f"localStorage.setItem('cais-tema', '{tema}')")
    pg.goto(URL + "app.html#visao-geral"); pg.reload(); pg.wait_for_timeout(500)
    pg.click("#sim-btn"); pg.wait_for_timeout(1500)  # uma venda no dock, já sincronizada
    pg.click("[data-acao='periodo'][data-id='7d']"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#toast').classList.remove('show'); document.activeElement.blur(); window.scrollTo(0, 0)")
    pg.wait_for_timeout(400)


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None)
    # Desktop, tema claro: do topo até o gráfico
    ctx = b.new_context(locale="pt-BR", timezone_id="America/Sao_Paulo", viewport={"width": 1280, "height": 800}, device_scale_factor=2, color_scheme="light")
    pg = ctx.new_page(); preparar(pg, "claro")
    fim = pg.evaluate("document.querySelector('.sales .grid-main').getBoundingClientRect().bottom + window.scrollY + 24")
    pg.screenshot(path=os.path.join(DOCS, "visao-geral.png"), full_page=True, clip={"x": 0, "y": 0, "width": 1280, "height": fim})
    ctx.close()
    # Celular, claro e escuro
    for tema in ["claro", "escuro"]:
        ctx = b.new_context(locale="pt-BR", timezone_id="America/Sao_Paulo", viewport={"width": 390, "height": 844}, device_scale_factor=2, color_scheme="light")
        pg = ctx.new_page(); preparar(pg, tema)
        pg.screenshot(path=os.path.join(DOCS, f"celular-{tema}.png"))
        ctx.close()
    b.close()
print("Imagens geradas em docs/")
