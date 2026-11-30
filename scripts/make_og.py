"""Gera og.png (1200×630) a partir de scripts/og/og.html.

Uso: python3 scripts/make_og.py   (defina CHROME_PATH se o Chromium do Playwright não estiver instalado)
"""
import os, pathlib
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None)
    pg = b.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
    pg.goto((RAIZ / "scripts/og/og.html").as_uri())
    pg.evaluate("document.fonts.ready")
    pg.wait_for_timeout(300)
    pg.screenshot(path=str(RAIZ / "og.png"))
    b.close()
print("og.png gerado")
