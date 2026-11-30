(() => {
"use strict";
/* Seletor de tema (automático, claro, escuro), usado pela apresentação e pelo app.
   A escolha fica em localStorage "cais-tema"; theme.js aplica antes da pintura. */
const KEY = "cais-tema";
const NOMES = { auto: "automático", claro: "claro", escuro: "escuro" };
const btn = document.getElementById("theme-btn");
const menu = document.getElementById("theme-menu");
if (!btn || !menu) return;
const itens = [...menu.querySelectorAll("[data-tema]")];

function atual() {
  try { const t = localStorage.getItem(KEY); return t === "claro" || t === "escuro" ? t : "auto"; } catch (e) { return "auto"; }
}
function aplicar(t) {
  const html = document.documentElement;
  if (t === "claro") html.setAttribute("data-theme", "light");
  else if (t === "escuro") html.setAttribute("data-theme", "dark");
  else html.removeAttribute("data-theme");
  itens.forEach(b => b.setAttribute("aria-checked", String(b.dataset.tema === t)));
  btn.setAttribute("aria-label", `Tema: ${NOMES[t]}`);
  btn.replaceChildren(itens.find(b => b.dataset.tema === t).querySelector("svg").cloneNode(true));
}
function abrir() {
  menu.hidden = false; btn.setAttribute("aria-expanded", "true");
  (itens.find(b => b.getAttribute("aria-checked") === "true") || itens[0]).focus();
}
function fechar(foco) {
  if (menu.hidden) return;
  menu.hidden = true; btn.setAttribute("aria-expanded", "false");
  if (foco) btn.focus();
}

btn.addEventListener("click", () => (menu.hidden ? abrir() : fechar(true)));
menu.addEventListener("click", e => {
  const b = e.target.closest("[data-tema]");
  if (!b) return;
  const t = b.dataset.tema;
  try { if (t === "auto") localStorage.removeItem(KEY); else localStorage.setItem(KEY, t); } catch (err) { /* vale só nesta visita */ }
  aplicar(t);
  fechar(true);
});
menu.addEventListener("keydown", e => {
  const i = itens.indexOf(document.activeElement);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    itens[(i + (e.key === "ArrowDown" ? 1 : itens.length - 1)) % itens.length].focus();
  } else if (e.key === "Escape") { e.stopPropagation(); fechar(true); }
  else if (e.key === "Tab") fechar(false);
});
document.addEventListener("click", e => { if (!e.target.closest(".theme")) fechar(false); });

aplicar(atual());
})();
