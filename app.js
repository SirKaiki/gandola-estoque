(() => {
"use strict";

const STORE_KEY = "gondola-demo-v1";
const DAY = 86400000;
const CATEGORIAS = ["Hortifruti", "Padaria", "Açougue", "Laticínios", "Mercearia", "Bebidas", "Limpeza"];
const MOTIVOS = {
  entrada: ["Recebimento de fornecedor", "Devolução de cliente", "Ajuste de inventário"],
  saida: ["Venda", "Perda por vencimento", "Avaria", "Ajuste de inventário"]
};
const LOSS = new Set(["Perda por vencimento", "Avaria"]);
const VENCE_EM = 3; // dias para considerar "vencendo"

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const nf = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const today = () => startOfDay(new Date());
const isoDate = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const parseISODate = s => { if (!s) return null; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const daysUntil = s => { const d = parseISODate(s); return d ? Math.round((d - today()) / DAY) : null; };
const uid = () => Math.random().toString(36).slice(2, 10);

/* ---------- Dados de exemplo ---------- */
function seed() {
  // nome, categoria, unidade, qtd, mínimo, custo, preço, validade (dias a partir de hoje), giro diário
  const base = [
    ["Banana prata", "Hortifruti", "kg", 18, 30, 3.2, 5.99, 4, 14],
    ["Tomate italiano", "Hortifruti", "kg", 42, 25, 4.1, 7.49, 6, 9],
    ["Alface crespa", "Hortifruti", "un", 6, 15, 1.2, 2.99, 2, 8],
    ["Batata inglesa", "Hortifruti", "kg", 80, 40, 2.6, 4.99, 20, 11],
    ["Pão francês", "Padaria", "kg", 25, 20, 7, 14.9, 1, 22],
    ["Bolo de fubá", "Padaria", "un", 4, 6, 6, 12.9, 3, 3],
    ["Patinho moído", "Açougue", "kg", 13, 10, 34, 46.9, 5, 5],
    ["Coxa e sobrecoxa de frango", "Açougue", "kg", 38, 20, 11, 16.9, 4, 8],
    ["Leite integral 1 L", "Laticínios", "un", 120, 96, 3.9, 5.49, 12, 30],
    ["Iogurte natural 170 g", "Laticínios", "un", 14, 24, 1.8, 3.29, -1, 6],
    ["Muçarela fatiada", "Laticínios", "kg", 9, 8, 32, 49.9, 9, 3],
    ["Manteiga com sal 200 g", "Laticínios", "un", 0, 12, 8.5, 13.9, 60, 4],
    ["Arroz tipo 1 5 kg", "Mercearia", "un", 64, 40, 19.9, 27.9, 300, 9],
    ["Feijão carioca 1 kg", "Mercearia", "un", 22, 36, 6.2, 8.99, 200, 10],
    ["Café torrado 500 g", "Mercearia", "un", 31, 24, 14, 21.9, 180, 7],
    ["Óleo de soja 900 ml", "Mercearia", "un", 55, 36, 5.4, 7.99, 240, 8],
    ["Açúcar refinado 1 kg", "Mercearia", "un", 0, 30, 3.6, 4.99, 365, 9],
    ["Macarrão espaguete 500 g", "Mercearia", "un", 48, 30, 3.1, 4.79, 300, 7],
    ["Refrigerante cola 2 L", "Bebidas", "un", 72, 48, 6.8, 10.49, 120, 16],
    ["Água mineral 1,5 L", "Bebidas", "un", 140, 60, 1.4, 2.99, 365, 18],
    ["Suco de uva integral 1 L", "Bebidas", "un", 11, 12, 7.5, 11.9, 150, 3],
    ["Cerveja lata 350 ml", "Bebidas", "un", 210, 120, 2.7, 4.29, 150, 40],
    ["Detergente 500 ml", "Limpeza", "un", 90, 48, 1.7, 2.79, null, 9],
    ["Sabão em pó 1,6 kg", "Limpeza", "un", 8, 18, 15, 22.9, null, 4],
    ["Papel higiênico 12 rolos", "Limpeza", "un", 26, 20, 14, 21.9, null, 5]
  ];
  const t0 = today();
  let ean = 7891000100017;
  const produtos = base.map(([nome, categoria, unidade, qtd, minimo, custo, preco, val, giro]) => ({
    id: uid(), nome, categoria, unidade, qtd, minimo, custo, preco,
    ean: String(ean += 1137),
    validade: val === null ? null : isoDate(t0.getTime() + val * DAY),
    _giro: giro
  }));

  // Movimentações dos últimos 7 dias, determinísticas
  let r = 7;
  const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const movs = [];
  for (let d = 6; d >= 0; d--) {
    const dia = t0.getTime() - d * DAY;
    produtos.forEach(p => {
      if (rand() < 0.55) {
        const q = Math.max(1, Math.round(p._giro * (0.5 + rand())));
        movs.push({ id: uid(), produtoId: p.id, tipo: "saida", qtd: q, motivo: "Venda", data: new Date(dia + (8 + rand() * 11) * 3600000).toISOString() });
      }
      if (rand() < 0.08) {
        movs.push({ id: uid(), produtoId: p.id, tipo: "entrada", qtd: Math.round(p.minimo * (1 + rand())), motivo: "Recebimento de fornecedor", data: new Date(dia + (7 + rand() * 3) * 3600000).toISOString() });
      }
    });
  }
  const iog = produtos.find(p => p.nome.startsWith("Iogurte"));
  movs.push({ id: uid(), produtoId: iog.id, tipo: "saida", qtd: 4, motivo: "Perda por vencimento", data: new Date(t0.getTime() + 8.5 * 3600000).toISOString() });
  produtos.forEach(p => delete p._giro);
  movs.sort((a, b) => b.data.localeCompare(a.data));
  return { produtos, movs };
}

/* ---------- Estado ---------- */
let state;
// Valida tudo que vem do localStorage: dados corrompidos ou alterados à mão
// são descartados em vez de quebrar a página ou entrar no HTML.
const UNIDADES = new Set(["un", "kg", "cx"]);
const ISO_DIA = /^\d{4}-\d{2}-\d{2}$/;
const ID_OK = /^[a-z0-9]{1,16}$/;
const num = (v, max = 1e7) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= max ? n : null; };
const txt = (v, max) => typeof v === "string" ? v.slice(0, max) : "";
function cleanProduto(p) {
  if (!p || typeof p !== "object" || !ID_OK.test(p.id)) return null;
  const nome = txt(p.nome, 120).trim();
  const qtd = num(p.qtd), minimo = num(p.minimo);
  if (!nome || qtd === null || minimo === null) return null;
  return {
    id: p.id, nome,
    ean: txt(p.ean, 20).replace(/\D/g, ""),
    categoria: CATEGORIAS.includes(p.categoria) ? p.categoria : "Mercearia",
    unidade: UNIDADES.has(p.unidade) ? p.unidade : "un",
    qtd, minimo,
    custo: num(p.custo, 1e6) ?? 0, preco: num(p.preco, 1e6) ?? 0,
    validade: typeof p.validade === "string" && ISO_DIA.test(p.validade) ? p.validade : null
  };
}
function cleanMov(m, ids) {
  if (!m || typeof m !== "object" || !ID_OK.test(m.id) || !ids.has(m.produtoId)) return null;
  const tipo = m.tipo === "entrada" || m.tipo === "saida" ? m.tipo : null;
  const qtd = num(m.qtd);
  const data = typeof m.data === "string" && !Number.isNaN(Date.parse(m.data)) ? new Date(m.data).toISOString() : null;
  if (!tipo || !qtd || !data || !MOTIVOS[tipo].includes(m.motivo)) return null;
  return { id: m.id, produtoId: m.produtoId, tipo, qtd, motivo: m.motivo, data };
}
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw && raw.length < 2e6) {
      const s = JSON.parse(raw);
      if (s && Array.isArray(s.produtos) && Array.isArray(s.movs)) {
        const produtos = s.produtos.slice(0, 5000).map(cleanProduto).filter(Boolean);
        const ids = new Set(produtos.map(p => p.id));
        const movs = s.movs.slice(0, 20000).map(m => cleanMov(m, ids)).filter(Boolean);
        if (produtos.length) return { produtos, movs };
      }
    }
  } catch (e) { /* armazenamento indisponível ou dados inválidos */ }
  return seed();
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* segue só em memória */ }
}
state = load();
save();

const byId = id => state.produtos.find(p => p.id === id);
const fmtQty = (q, un) => `${nf.format(q)} ${esc(un)}`;

function statusOf(p) {
  const dias = daysUntil(p.validade);
  if (dias !== null && dias < 0) return { key: "vencido", rank: 0, label: "Vencido", cls: "bad" };
  if (p.qtd <= 0) return { key: "ruptura", rank: 1, label: "Sem estoque", cls: "bad" };
  if (dias !== null && dias <= VENCE_EM) return { key: "vencendo", rank: 2, label: dias === 0 ? "Vence hoje" : `Vence em ${dias} ${dias === 1 ? "dia" : "dias"}`, cls: "warn" };
  if (p.qtd <= p.minimo) return { key: "baixo", rank: 3, label: "Repor", cls: "warn" };
  return { key: "ok", rank: 9, label: "Em dia", cls: "" };
}
const attention = () => state.produtos.map(p => ({ p, s: statusOf(p) })).filter(x => x.s.rank < 9).sort((a, b) => a.s.rank - b.s.rank || a.p.nome.localeCompare(b.p.nome));

/* ---------- Navegação ---------- */
let current = "hoje";
const ui = { busca: "", cat: "Todas", movFiltro: "todas" };
function go(view, focus = true) {
  current = view;
  $$("[data-view]").forEach(b => b.setAttribute("aria-current", b.dataset.view === view ? "page" : "false"));
  render();
  if (focus) { $("#main").focus({ preventScroll: true }); window.scrollTo(0, 0); }
  try { history.replaceState(null, "", "#" + view); } catch (e) {}
}
$$("[data-view]").forEach(b => b.addEventListener("click", () => go(b.dataset.view)));

function render() {
  const n = attention().length;
  $$("[data-attn]").forEach(el => { el.textContent = n || ""; el.hidden = !n; });
  const v = $("#view");
  if (current === "hoje") v.innerHTML = viewHoje();
  else if (current === "produtos") v.innerHTML = viewProdutos();
  else v.innerHTML = viewMovs();
  bindView();
  $$("#view .bar-fill[data-pct]").forEach(el => { el.style.width = el.dataset.pct + "%"; });
}

/* ---------- Views ---------- */
function tagHTML({ p, s }) {
  const dias = daysUntil(p.validade);
  let figure, sub, urgent = s.rank <= 1;
  if (s.key === "vencido") { figure = `${nf.format(p.qtd)}<small>${esc(p.unidade)}</small>`; sub = `Venceu em ${parseISODate(p.validade).toLocaleDateString("pt-BR")}. Retirar da gôndola.`; }
  else if (s.key === "ruptura") { figure = `0<small>${esc(p.unidade)}</small>`; sub = `Mínimo de ${nf.format(p.minimo)} ${p.unidade}`; }
  else if (s.key === "vencendo") { figure = `${dias}<small>${dias === 1 ? "dia" : "dias"}</small>`; sub = `${fmtQty(p.qtd, p.unidade)} em estoque`; }
  else { figure = `${nf.format(p.qtd)}<small>${esc(p.unidade)}</small>`; sub = `Mínimo de ${nf.format(p.minimo)} ${p.unidade}`; }
  const action = s.key === "vencido" || s.key === "vencendo"
    ? `<button type="button" data-move="${esc(p.id)}" data-tipo="saida" data-motivo="Perda por vencimento">Registrar perda</button>`
    : `<button type="button" data-move="${esc(p.id)}" data-tipo="entrada">Registrar entrada</button>`;
  return `<article class="tag${urgent ? " urgent" : ""}">
    <div class="tag-reason"><i aria-hidden="true"></i>${esc(s.label)}</div>
    <div class="tag-name">${esc(p.nome)}</div>
    <div class="tag-figure">${figure}</div>
    <div class="tag-sub">${esc(sub)}</div>
    ${action}
  </article>`;
}

function moveItem(m) {
  const p = byId(m.produtoId);
  if (!p) return "";
  const cls = m.tipo === "entrada" ? "mv-in" : LOSS.has(m.motivo) ? "mv-loss" : "mv-out";
  const d = new Date(m.data);
  const isToday = startOfDay(d).getTime() === today().getTime();
  const when = isToday ? `hoje, ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) + `, ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
  return `<li class="${cls}">
    <span class="mv-icon" aria-hidden="true">${m.tipo === "entrada" ? "+" : "−"}</span>
    <div class="mv-main"><div class="mv-name">${esc(p.nome)}</div><div class="mv-meta">${esc(m.motivo)}, ${esc(when)}</div></div>
    <span class="mv-qty">${m.tipo === "entrada" ? "+" : "−"}${fmtQty(m.qtd, p.unidade)}</span>
  </li>`;
}

function viewHoje() {
  const att = attention();
  const t0 = today().getTime();
  const valor = state.produtos.reduce((s, p) => s + p.qtd * (p.custo || 0), 0);
  const vendasHoje = state.movs.filter(m => m.tipo === "saida" && m.motivo === "Venda" && new Date(m.data).getTime() >= t0)
    .reduce((s, m) => { const p = byId(m.produtoId); return s + (p ? m.qtd * (p.preco || 0) : 0); }, 0);
  const perdasSemana = state.movs.filter(m => LOSS.has(m.motivo) && new Date(m.data).getTime() >= t0 - 6 * DAY)
    .reduce((s, m) => { const p = byId(m.produtoId); return s + (p ? m.qtd * (p.custo || 0) : 0); }, 0);

  const giro = {};
  state.movs.filter(m => m.tipo === "saida" && m.motivo === "Venda" && new Date(m.data).getTime() >= t0 - 6 * DAY)
    .forEach(m => { const p = byId(m.produtoId); if (p) giro[p.id] = (giro[p.id] || 0) + m.qtd * (p.preco || 0); });
  const top = Object.entries(giro).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const max = top.length ? top[0][1] : 1;

  const dataLonga = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  return `
    <div class="view-head">
      <div><h1>Hoje na loja</h1><p>${esc(dataLonga.charAt(0).toUpperCase() + dataLonga.slice(1))}</p></div>
      <button type="button" class="btn" data-move=""><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>Registrar movimentação</button>
    </div>

    <section class="gondola" aria-labelledby="g-title">
      <h2 id="g-title">${att.length ? `${att.length} ${att.length === 1 ? "produto precisa" : "produtos precisam"} de atenção` : "Nada pendente na gôndola"}</h2>
      ${att.length
        ? `<div class="gondola-scroll" tabindex="0" aria-label="Produtos que precisam de atenção">${att.map(tagHTML).join("")}</div><div class="rail" aria-hidden="true"></div>`
        : `<p class="gondola-empty">Todos os produtos estão acima do mínimo e dentro da validade.</p><div class="rail" aria-hidden="true"></div>`}
    </section>

    <dl class="figures">
      <div class="figure"><dt>Vendas registradas hoje</dt><dd>${brl.format(vendasHoje)}</dd></div>
      <div class="figure"><dt>Valor em estoque (custo)</dt><dd>${brl.format(valor)}</dd></div>
      <div class="figure"><dt>Perdas nos últimos 7 dias</dt><dd>${brl.format(perdasSemana)}</dd></div>
      <div class="figure"><dt>Produtos cadastrados</dt><dd>${state.produtos.length}</dd></div>
    </dl>

    <div class="two">
      <section class="panel" aria-labelledby="top-title">
        <h2 id="top-title">Mais vendidos nos últimos 7 dias</h2>
        ${top.length ? `<ul class="bars">${top.map(([id, v]) => { const p = byId(id); return `<li><span class="bar-name">${esc(p.nome)}</span><span class="bar-val">${brl.format(v).replace(/,\d\d$/, "")}</span><span class="bar-track"><span class="bar-fill" data-pct="${(v / max * 100).toFixed(1)}"></span></span></li>`; }).join("")}</ul>` : `<p class="empty">Nenhuma venda registrada na semana.</p>`}
      </section>
      <section class="panel" aria-labelledby="ult-title">
        <h2 id="ult-title">Últimas movimentações</h2>
        ${state.movs.length ? `<ul class="moves">${state.movs.slice(0, 6).map(moveItem).join("")}</ul>` : `<p class="empty">Nenhuma movimentação ainda.</p>`}
        <p class="more-link"><button type="button" class="btn ghost small" data-goto="movimentacoes">Ver todas as movimentações</button></p>
      </section>
    </div>`;
}

function viewProdutos() {
  const q = ui.busca.trim().toLowerCase();
  const list = state.produtos
    .filter(p => ui.cat === "Todas" || p.categoria === ui.cat)
    .filter(p => !q || p.nome.toLowerCase().includes(q) || (p.ean || "").includes(q))
    .sort((a, b) => statusOf(a).rank - statusOf(b).rank || a.nome.localeCompare(b.nome));
  const rows = list.map(p => {
    const s = statusOf(p);
    return `<div class="row">
      <div class="c-name"><div class="p-name">${esc(p.nome)}</div><div class="p-ean">${esc(p.ean || "Sem código")}</div></div>
      <div class="col-cat">${esc(p.categoria)}</div>
      <div class="c-qty qty-cell num">${nf.format(p.qtd)}<small>${esc(p.unidade)}</small></div>
      <div class="c-status"><span class="status ${s.cls}"><i aria-hidden="true"></i>${esc(s.label)}</span></div>
      <div class="col-price num">${p.preco ? brl.format(p.preco) : "—"}</div>
      <div class="c-val num">${p.validade ? esc(parseISODate(p.validade).toLocaleDateString("pt-BR")) : "Sem validade"}</div>
      <div class="c-act"><button type="button" class="icon-btn" data-edit="${esc(p.id)}" aria-label="Editar ${esc(p.nome)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg></button></div>
    </div>`;
  }).join("");
  return `
    <div class="view-head">
      <div><h1>Produtos</h1><p>${state.produtos.length} itens cadastrados. Os que precisam de atenção aparecem primeiro.</p></div>
      <button type="button" class="btn" data-new-prod><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>Novo produto</button>
    </div>
    <div class="toolbar">
      <div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <label class="sr-only" for="busca">Buscar produto</label>
        <input id="busca" type="search" placeholder="Buscar por nome ou código de barras" value="${esc(ui.busca)}" autocomplete="off"></div>
    </div>
    <div class="chips" role="group" aria-label="Filtrar por categoria">
      ${["Todas", ...CATEGORIAS].map(c => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${ui.cat === c}">${esc(c)}</button>`).join("")}
    </div>
    <div class="table" role="table" aria-label="Lista de produtos">
      <div class="row head" role="row"><div>Produto</div><div class="col-cat">Categoria</div><div>Estoque</div><div>Situação</div><div class="col-price">Preço</div><div>Validade</div><div><span class="sr-only">Ações</span></div></div>
      <div id="rows">${rows || `<p class="empty">Nenhum produto encontrado. Confira a busca ou cadastre um novo produto.</p>`}</div>
    </div>`;
}

function viewMovs() {
  const f = ui.movFiltro;
  const list = state.movs.filter(m => f === "todas" || (f === "entrada" && m.tipo === "entrada") || (f === "saida" && m.tipo === "saida" && !LOSS.has(m.motivo)) || (f === "perda" && LOSS.has(m.motivo)));
  const groups = {};
  list.slice(0, 200).forEach(m => { const k = isoDate(m.data); (groups[k] = groups[k] || []).push(m); });
  const body = Object.entries(groups).map(([k, ms]) => {
    const d = parseISODate(k);
    const label = d.getTime() === today().getTime() ? "Hoje" : d.getTime() === today().getTime() - DAY ? "Ontem" : d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
    return `<section class="panel day-panel"><h2>${esc(label.charAt(0).toUpperCase() + label.slice(1))}</h2><ul class="moves">${ms.map(moveItem).join("")}</ul></section>`;
  }).join("");
  const opts = [["todas", "Todas"], ["entrada", "Entradas"], ["saida", "Vendas e saídas"], ["perda", "Perdas e avarias"]];
  return `
    <div class="view-head">
      <div><h1>Movimentações</h1><p>Tudo que entrou e saiu do estoque, do mais recente para o mais antigo.</p></div>
      <button type="button" class="btn" data-move=""><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>Registrar movimentação</button>
    </div>
    <div class="chips" role="group" aria-label="Filtrar movimentações">
      ${opts.map(([k, l]) => `<button type="button" class="chip" data-movf="${k}" aria-pressed="${f === k}">${l}</button>`).join("")}
    </div>
    ${body || `<p class="empty">Nenhuma movimentação neste filtro.</p>`}`;
}

function bindView() {
  $$("#view [data-move]").forEach(b => b.addEventListener("click", () => openMove(b.dataset.move, b.dataset.tipo, b.dataset.motivo)));
  $$("#view [data-goto]").forEach(b => b.addEventListener("click", () => go(b.dataset.goto)));
  $$("#view [data-edit]").forEach(b => b.addEventListener("click", () => openProd(b.dataset.edit)));
  const np = $("#view [data-new-prod]"); if (np) np.addEventListener("click", () => openProd());
  $$("#view [data-cat]").forEach(b => b.addEventListener("click", () => { ui.cat = b.dataset.cat; render(); $$("#view [data-cat]").find(b => b.dataset.cat === ui.cat)?.focus(); }));
  $$("#view [data-movf]").forEach(b => b.addEventListener("click", () => { ui.movFiltro = b.dataset.movf; render(); $$("#view [data-movf]").find(b => b.dataset.movf === ui.movFiltro)?.focus(); }));
  const busca = $("#busca");
  if (busca) busca.addEventListener("input", () => {
    ui.busca = busca.value;
    const pos = busca.selectionStart;
    render();
    const nb = $("#busca"); nb.focus(); try { nb.setSelectionRange(pos, pos); } catch (e) {}
  });
}

/* ---------- Toast ---------- */
let toastT;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600);
}

/* ---------- Dialog: movimentação ---------- */
const dm = $("#dlg-move"), fm = $("form", dm);
function fillMotivos(tipo, motivo) {
  const sel = $("#mv-motivo");
  sel.innerHTML = MOTIVOS[tipo].map(m => `<option${m === motivo ? " selected" : ""}>${esc(m)}</option>`).join("");
  $("#mv-validade-wrap").hidden = tipo !== "entrada";
  $("#mv-submit").textContent = tipo === "entrada" ? "Registrar entrada" : "Registrar saída";
}
function updateStock() {
  const p = byId($("#mv-produto").value);
  $("#mv-stock").textContent = p ? `Em estoque agora: ${fmtQty(p.qtd, p.unidade)}` : "";
}
function openMove(prodId, tipo = "entrada", motivo) {
  fm.reset();
  $("#mv-error").textContent = "";
  const sorted = [...state.produtos].sort((a, b) => a.nome.localeCompare(b.nome));
  $("#mv-produto").innerHTML = `<option value="">Escolha um produto</option>` + sorted.map(p => `<option value="${esc(p.id)}"${p.id === prodId ? " selected" : ""}>${esc(p.nome)}</option>`).join("");
  $(`#tipo-${tipo}`).checked = true;
  fillMotivos(tipo, motivo);
  updateStock();
  dm.showModal();
  (prodId ? $("#mv-qtd") : $("#mv-produto")).focus();
}
$$('input[name="tipo"]', dm).forEach(r => r.addEventListener("change", () => fillMotivos(r.value)));
$("#mv-produto").addEventListener("change", updateStock);
fm.addEventListener("submit", e => {
  e.preventDefault();
  const tipo = $('input[name="tipo"]:checked', dm).value;
  const p = byId($("#mv-produto").value);
  const qtd = parseFloat($("#mv-qtd").value);
  const err = $("#mv-error");
  if (!p) { err.textContent = "Escolha o produto da movimentação."; $("#mv-produto").focus(); return; }
  if (!(qtd > 0)) { err.textContent = "Informe uma quantidade maior que zero."; $("#mv-qtd").focus(); return; }
  if (tipo === "saida" && qtd > p.qtd) { err.textContent = `A saída é maior que o estoque atual (${fmtQty(p.qtd, p.unidade)}). Ajuste a quantidade.`; $("#mv-qtd").focus(); return; }
  const motivo = $("#mv-motivo").value;
  p.qtd = Math.round((p.qtd + (tipo === "entrada" ? qtd : -qtd)) * 1000) / 1000;
  const val = $("#mv-validade").value;
  if (tipo === "entrada" && val) p.validade = val;
  state.movs.unshift({ id: uid(), produtoId: p.id, tipo, qtd, motivo, data: new Date().toISOString() });
  save(); dm.close(); render();
  toast(`${tipo === "entrada" ? "Entrada registrada" : "Saída registrada"}: ${fmtQty(qtd, p.unidade)} de ${p.nome}`);
});

/* ---------- Dialog: produto ---------- */
const dp = $("#dlg-prod"), fp = $("form", dp);
$("#pd-cat").innerHTML = CATEGORIAS.map(c => `<option>${esc(c)}</option>`).join("");
let editing = null;
function openProd(id) {
  fp.reset(); $("#pd-error").textContent = "";
  editing = id ? byId(id) : null;
  $("#dlg-prod-title").textContent = editing ? "Editar produto" : "Novo produto";
  $("#pd-submit").textContent = editing ? "Salvar alterações" : "Salvar produto";
  if (editing) {
    const p = editing;
    $("#pd-nome").value = p.nome; $("#pd-ean").value = p.ean || ""; $("#pd-cat").value = p.categoria;
    $("#pd-un").value = p.unidade; $("#pd-validade").value = p.validade || ""; $("#pd-qtd").value = p.qtd;
    $("#pd-min").value = p.minimo; $("#pd-custo").value = p.custo ?? ""; $("#pd-preco").value = p.preco ?? "";
  } else if (ui.cat !== "Todas") { $("#pd-cat").value = ui.cat; }
  dp.showModal(); $("#pd-nome").focus();
}
fp.addEventListener("submit", e => {
  e.preventDefault();
  const err = $("#pd-error");
  const nome = $("#pd-nome").value.trim();
  const qtd = parseFloat($("#pd-qtd").value), minimo = parseFloat($("#pd-min").value);
  if (!nome) { err.textContent = "Dê um nome ao produto."; $("#pd-nome").focus(); return; }
  if (!(qtd >= 0)) { err.textContent = "Informe o estoque atual (pode ser zero)."; $("#pd-qtd").focus(); return; }
  if (!(minimo >= 0)) { err.textContent = "Informe o estoque mínimo para receber alertas de reposição."; $("#pd-min").focus(); return; }
  const data = {
    nome: nome.slice(0, 120), ean: $("#pd-ean").value.replace(/\D/g, "").slice(0, 20), categoria: $("#pd-cat").value, unidade: $("#pd-un").value,
    validade: $("#pd-validade").value || null, qtd, minimo,
    custo: Math.max(0, parseFloat($("#pd-custo").value) || 0), preco: Math.max(0, parseFloat($("#pd-preco").value) || 0)
  };
  if (editing) Object.assign(editing, data); else state.produtos.push({ id: uid(), ...data });
  save(); dp.close(); render();
  toast(editing ? "Alterações salvas" : `Produto salvo: ${nome}`);
});

/* ---------- Restaurar ---------- */
const dr = $("#dlg-reset");
$$("[data-reset]").forEach(b => b.addEventListener("click", () => dr.showModal()));
dr.addEventListener("close", () => {
  if (dr.returnValue === "ok") { state = seed(); save(); ui.busca = ""; ui.cat = "Todas"; ui.movFiltro = "todas"; render(); toast("Dados de exemplo restaurados"); }
  dr.returnValue = "";
});

$$("[data-close]").forEach(b => b.addEventListener("click", () => b.closest("dialog").close()));

/* ---------- Início ---------- */
const fromHash = location.hash.slice(1);
go(["hoje", "produtos", "movimentacoes"].includes(fromHash) ? fromHash : "hoje", false);
})();
