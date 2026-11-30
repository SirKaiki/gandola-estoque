(() => {
"use strict";

/* Página de apresentação do Cais.
   1. Links antigos (/#estoque, /#pedidos...) vão para o app.
   2. A mini-sincronização do topo simula vendas em canais aleatórios. */

const VIEWS = ["visao-geral", "estoque", "pedidos", "reposicao", "canais"];
const h = location.hash.slice(1);
if (VIEWS.includes(h)) { location.replace("app.html#" + h); return; }

const CANAIS = [
  { id: "ml", nome: "Mercado Livre", peso: 4 },
  { id: "sh", nome: "Shopee", peso: 4 },
  { id: "az", nome: "Amazon", peso: 2 },
  { id: "site", nome: "Site próprio", peso: 1 }
];
const PRODUTOS = ["Fone Bluetooth TWS Preto"];
const SEGURANCA = 5, CHEIO = 172, MINIMO = 150;
const nf = new Intl.NumberFormat("pt-BR");

const num = document.querySelector("[data-mini-num]");
const chip = document.querySelector("[data-mini-canal]");
const venda = document.querySelector(".mini-sale-t");
const linhas = [...document.querySelectorAll("[data-mini-ch]")];
if (!num || !chip || !venda || !linhas.length) return;
if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

let disp = CHEIO;
const sortear = () => {
  let x = Math.random() * CANAIS.reduce((s, c) => s + c.peso, 0);
  return CANAIS.find(c => (x -= c.peso) <= 0) || CANAIS[0];
};
const piscar = (li, atraso) => setTimeout(() => {
  li.classList.add("flash");
  li.querySelector("[data-mini-q]").textContent = nf.format(Math.max(0, disp - SEGURANCA));
  setTimeout(() => li.classList.remove("flash"), 800);
}, atraso);

function passo() {
  if (document.hidden) return;
  if (disp <= MINIMO) {
    disp = CHEIO;
    chip.hidden = true;
    venda.textContent = `Mercadoria recebida: estoque volta a ${nf.format(CHEIO)} un`;
  } else {
    const c = sortear();
    disp -= 1;
    chip.hidden = false;
    const i = document.createElement("i");
    i.className = "ch-" + c.id;
    chip.replaceChildren(i, c.nome);
    venda.textContent = `Venda: 1× ${PRODUTOS[0]}`;
    linhas.sort((a, b) => (b.dataset.miniCh === c.id) - (a.dataset.miniCh === c.id));
  }
  num.textContent = nf.format(disp);
  linhas.forEach((li, k) => piscar(li, 250 + k * 220));
}

setInterval(passo, 3200);
})();
