(() => {
"use strict";

/* =========================================================
   Cais — protótipo de estoque multicanal
   Tudo roda no navegador. Dados fictícios, salvos no localStorage.
   ========================================================= */

const KEY = "cais-demo-v1";
const MIN = 6e4, HOUR = 36e5, DAY = 864e5;
// Canais extras (Magalu, TikTok Shop) só entram depois do fluxo "Conectar canal".
// O giro deles é uma fração do giro de um canal-base parecido.
const ALL_CHANNELS = [
  { id: "ml", nome: "Mercado Livre", taxa: 0.16, ajuste: 0.08 },
  { id: "sh", nome: "Shopee", taxa: 0.20, ajuste: 0.05 },
  { id: "az", nome: "Amazon", taxa: 0.15, ajuste: 0.06 },
  { id: "site", nome: "Site próprio", taxa: 0.05, ajuste: 0 },
  { id: "mg", nome: "Magalu", taxa: 0.16, ajuste: 0.06, extra: true, base: 0, fator: 0.35 },
  { id: "tt", nome: "TikTok Shop", taxa: 0.12, ajuste: 0.03, extra: true, base: 1, fator: 0.3 }
];
const ALL_IDS = ALL_CHANNELS.map(c => c.id);
const BASE_IDS = ALL_CHANNELS.filter(c => !c.extra).map(c => c.id);
const CH = Object.fromEntries(ALL_CHANNELS.map(c => [c.id, c]));
let CHANNELS = ALL_CHANNELS.filter(c => !c.extra);
let CH_IDS = CHANNELS.map(c => c.id);
function atualizarCanais() {
  CHANNELS = ALL_CHANNELS.filter(c => !c.extra || state.canais[c.id]);
  CH_IDS = CHANNELS.map(c => c.id);
}
const giroDe = g => Object.fromEntries(ALL_CHANNELS.map((c, i) => [c.id, c.extra ? Math.round(g[c.base] * c.fator * 10) / 10 : g[i]]));
const LOJA = "Loja Vértice";

/* ---------- utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brl0 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const nf = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const pct = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 0 });
const uid = () => Math.random().toString(36).slice(2, 12);
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const isoDay = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const hhmm = t => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const hhmmss = t => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const ddmm = t => new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, um, varios) => `${nf.format(n)} ${n === 1 ? um : varios}`;
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function quando(t) {
  const diff = Date.now() - t;
  if (diff < MIN) return "agora";
  if (diff < HOUR) return `há ${Math.round(diff / MIN)} min`;
  if (startOfDay(t) === startOfDay(Date.now())) return `hoje, ${hhmm(t)}`;
  if (startOfDay(t) === startOfDay(Date.now()) - DAY) return `ontem, ${hhmm(t)}`;
  return `${ddmm(t)}, ${hhmm(t)}`;
}

/* ---------- ícones ---------- */
const ICON = {
  bad: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.9 5.9l4.2 4.2M10.1 5.9l-4.2 4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  crit: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.2 14.3 13H1.7z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.5v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="11.2" r=".9" fill="currentColor"/></svg>',
  warn: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.8V8l2.2 1.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  good: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.3 8.2l1.8 1.8 3.6-3.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  dot: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="currentColor"/></svg>',
  venda: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5h10l-1 9H4zM6 5V4a2 2 0 0 1 4 0v1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  sync: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8a5.5 5.5 0 0 1 9.6-3.6M13.5 8a5.5 5.5 0 0 1-9.6 3.6M12.5 1.8v2.8H9.7M3.5 14.2v-2.8h2.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pausa: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6.4 5.6v4.8M9.6 5.6v4.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  entrada: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5.5 8 2.5l6 3v5l-6 3-6-3zM8 8.5v5M2 5.5l6 3 6-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  envio: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4h8v7h-8zM9.5 6.5h3l2 2.5V11h-5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="4.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></svg>',
  close: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg>',
  up: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3.5M3.8 7.7 8 3.5l4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v9.5M3.8 8.3 8 12.5l4.2-4.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  flat: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'
};

/* =========================================================
   Dados de exemplo
   ========================================================= */
const FORN = {
  sz: "Shenzhen Link Importação",
  volt: "Volt Distribuidora",
  luz: "Luz & Cia Atacado",
  casa: "Casa Prática Distribuidora",
  rota: "Bolsas Rota"
};
// sku, nome, variação, categoria, custo, preço, físico, segurança, prazo (dias), fornecedor, giro/dia [ml, sh, az, site]
const CATALOGO = [
  ["FON-BT-PRT", "Fone Bluetooth TWS", "Preto", "Áudio", 38, 129.9, 190, 5, 12, "sz", [2.4, 1.8, 0.9, 0.4]],
  ["FON-BT-BRC", "Fone Bluetooth TWS", "Branco", "Áudio", 38, 129.9, 14, 4, 12, "sz", [1.6, 1.2, 0.5, 0.3]],
  ["CAR-20W-USBC", "Carregador turbo 20 W", "USB-C", "Energia", 21, 69.9, 350, 10, 10, "volt", [3.1, 2.6, 1.4, 0.6]],
  ["CAB-USBC-2M", "Cabo USB-C trançado", "2 metros", "Energia", 9, 39.9, 480, 10, 10, "volt", [4.2, 5.1, 1.8, 0.9]],
  ["SUP-CAR-MAG", "Suporte veicular magnético", "Preto", "Acessórios auto", 14, 59.9, 0, 4, 15, "sz", [1.4, 1.9, 0.6, 0.3]],
  ["CXS-PORT-AZL", "Caixa de som portátil", "Azul", "Áudio", 72, 219.9, 40, 3, 15, "sz", [0.9, 0.6, 0.5, 0.2]],
  ["SMW-FIT-PRT", "Smartwatch fitness", "Preto", "Wearables", 95, 289.9, 110, 3, 20, "sz", [0.8, 0.7, 0.6, 0.3]],
  ["SMW-FIT-RSA", "Smartwatch fitness", "Rosa", "Wearables", 95, 289.9, 36, 3, 20, "sz", [0.4, 0.5, 0.3, 0.1]],
  ["RNG-LGT-26", "Ring light com tripé", "26 cm", "Foto e vídeo", 48, 149.9, 95, 3, 12, "luz", [0.7, 1.1, 0.3, 0.2]],
  ["HUB-USBC-7", "Hub USB-C 7 em 1", "Cinza espacial", "Informática", 62, 199.9, 95, 3, 15, "volt", [0.6, 0.3, 0.7, 0.3]],
  ["MOU-SF-GRF", "Mouse sem fio silencioso", "Grafite", "Informática", 26, 89.9, 145, 5, 12, "volt", [1.3, 1.1, 0.8, 0.4]],
  ["TEC-MEC-RGB", "Teclado mecânico RGB", "ABNT2", "Informática", 118, 349.9, 14, 2, 20, "sz", [0.5, 0.2, 0.4, 0.2]],
  ["GAR-TERM-750", "Garrafa térmica", "750 ml inox", "Casa", 29, 99.9, 175, 5, 10, "casa", [1.6, 2.2, 0.7, 0.5]],
  ["LUM-LED-MESA", "Luminária LED de mesa", "Branca", "Casa", 41, 139.9, 31, 3, 10, "luz", [0.7, 0.9, 0.4, 0.2]],
  ["ORG-CABO-KIT", "Kit organizador de cabos", "12 peças", "Casa", 6, 29.9, 330, 10, 10, "casa", [2.1, 3.4, 0.6, 0.4]],
  ["MOC-NOTE-156", "Mochila para notebook", "15,6 pol. cinza", "Acessórios", 55, 189.9, 110, 3, 15, "rota", [0.9, 0.8, 0.6, 0.4]],
  ["CAP-IPH15-TR", "Capinha antichoque iPhone 15", "Transparente", "Celular", 4, 34.9, 420, 10, 10, "sz", [3.0, 4.5, 1.2, 0.6]],
  ["PEL-VID-3D", "Película de vidro 3D", "Universal 6,1 pol.", "Celular", 2, 24.9, 22, 6, 10, "sz", [2.8, 4.1, 0.9, 0.5]],
  ["PWB-10K-PRT", "Power bank 10.000 mAh", "Preto", "Energia", 44, 159.9, 125, 4, 15, "volt", [1.1, 1.4, 0.8, 0.3]]
];

// Kits: um anúncio que consome vários SKUs. Disponível = mínimo entre os componentes.
// id, nome, preço base, componentes [sku, qtd], giro/dia [ml, sh, az, site]
const KITS = [
  { id: "KIT-CARGA", nome: "Kit carregamento rápido", preco: 99.9, itens: [["CAR-20W-USBC", 1], ["CAB-USBC-2M", 1]], giro: [0.8, 0.9, 0.4, 0.2] },
  { id: "KIT-IPH15", nome: "Kit proteção iPhone 15", preco: 49.9, itens: [["CAP-IPH15-TR", 1], ["PEL-VID-3D", 2]], giro: [0.9, 1.4, 0.3, 0.2] },
  { id: "KIT-HOME", nome: "Kit home office", preco: 289.9, itens: [["MOU-SF-GRF", 1], ["HUB-USBC-7", 1], ["ORG-CABO-KIT", 1]], giro: [0.3, 0.2, 0.3, 0.1] }
];
const KIT = Object.fromEntries(KITS.map(k => [k.id, k]));

function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function numeroPedido(canal, r) {
  const d = n => Array.from({ length: n }, () => Math.floor(r() * 10)).join("");
  if (canal === "ml") return "2000" + d(9);
  if (canal === "sh") return "2411" + d(2) + "AB" + d(5);
  if (canal === "az") return `702-${d(7)}-${d(7)}`;
  if (canal === "mg") return "MGL-" + d(9);
  if (canal === "tt") return "57" + d(16);
  return "#" + (10400 + Math.floor(r() * 600));
}

function isBlackFridayWindow(t) {
  const d = new Date(t);
  if (d.getMonth() !== 10) return 1;
  const day = d.getDate(), wd = d.getDay();
  if (wd === 5 && day >= 23 && day <= 29) return 2.6;          // Black Friday
  if ((wd === 6 && day >= 24 && day <= 30) || (wd === 0 && day >= 25)) return 1.5; // fim de semana seguinte
  if (wd === 1 && day >= 26) return 1.7;                          // Cyber Monday
  return 1;
}

function seed() {
  const r = rng(20261130);
  const now = Date.now();
  const hoje = startOfDay(now);

  const produtos = CATALOGO.map(([sku, nome, variacao, categoria, custo, preco, fisico, seguranca, prazo, forn, g]) => ({
    sku, nome, variacao, categoria, custo, preco, fisico, seguranca, prazo,
    fornecedor: FORN[forn],
    giro: giroDe(g),
    canais: Object.fromEntries(ALL_IDS.map(c => [c, true]))
  }));
  const bySku = Object.fromEntries(produtos.map(p => [p.sku, p]));

  // Histórico de 28 a 2 dias atrás: unidades vendidas por dia, SKU e canal.
  // Faturamento, pedidos, margem e mais vendidos saem daqui.
  const vendas = {};
  for (let d = 28; d >= 2; d--) {
    const t = hoje - d * DAY;
    const wd = new Date(t).getDay();
    const fator = isBlackFridayWindow(t) * (wd === 0 ? 0.8 : wd === 6 ? 0.9 : 1);
    const dia = {};
    produtos.forEach(p => {
      const u = {};
      BASE_IDS.forEach(c => { const n = Math.floor(p.giro[c] * fator * (0.75 + r() * 0.5) + r()); if (n > 0) u[c] = n; });
      if (Object.keys(u).length) dia[p.sku] = u;
    });
    vendas[isoDay(t)] = dia;
  }

  // Pedidos individuais de ontem e de hoje
  const pedidos = [];
  const reservado = {};
  const inicio = hoje - DAY;
  const fatorOntem = isBlackFridayWindow(inicio);
  produtos.forEach(p => BASE_IDS.forEach(c => {
    // ontem
    const nOntem = Math.round(p.giro[c] * fatorOntem * (0.6 + r() * 0.8));
    for (let i = 0; i < nOntem; i++) {
      const t = inicio + (7 + r() * 16) * HOUR;
      pedidos.push(novoPedido(p, c, r() < 0.12 ? 2 : 1, t, t < inicio + 21 * HOUR ? "enviado" : "separacao", r));
    }
    // hoje, proporcional às horas já passadas
    const horas = Math.max(1, (now - hoje) / HOUR);
    const nHoje = Math.round(p.giro[c] * isBlackFridayWindow(now) * (horas / 24) * 0.7 * (0.5 + r() * 0.9) + (r() < 0.25 ? 1 : 0));
    for (let i = 0; i < nHoje; i++) {
      const ini = now - hoje > 8 * HOUR ? hoje + 7 * HOUR : hoje;
      const t = ini + r() * (now - ini - 2 * MIN);
      pedidos.push(novoPedido(p, c, 1, t, "novo", r));
    }
  }));
  // Dois pedidos esquecidos em separação, para a central de alertas
  pedidos.push(novoPedido(bySku["GAR-TERM-750"], "ml", 1, now - 27 * HOUR, "separacao", r));
  pedidos.push(novoPedido(bySku["MOC-NOTE-156"], "az", 1, now - 31 * HOUR, "separacao", r));
  // Garante que nenhum pedido aberto reserve mais do que existe
  pedidos.sort((a, b) => a.t - b.t);
  const validos = pedidos.filter(o => {
    if (o.status === "enviado") return true;
    const it = o.itens[0], p = bySku[it.sku];
    const res = reservado[p.sku] || 0;
    if (p.fisico - res < it.qtd) return false;
    reservado[p.sku] = res + it.qtd;
    return true;
  });
  validos.sort((a, b) => b.t - a.t);

  const compras = [{
    id: uid(), numero: "PC-0187", fornecedor: FORN.sz, status: "aberto",
    t: hoje - 9 * DAY + 10 * HOUR, previsao: hoje + 6 * DAY,
    itens: [{ sku: "SUP-CAR-MAG", qtd: 150, custo: 14 }, { sku: "FON-BT-BRC", qtd: 60, custo: 38 }]
  }, {
    id: uid(), numero: "PC-0185", fornecedor: FORN.luz, status: "aberto",
    t: hoje - 12 * DAY + 14 * HOUR, previsao: hoje - 2 * DAY,
    itens: [{ sku: "LUM-LED-MESA", qtd: 40, custo: 41 }]
  }, {
    id: uid(), numero: "PC-0183", fornecedor: FORN.volt, status: "recebido",
    t: hoje - 13 * DAY + 15 * HOUR, previsao: hoje - 3 * DAY, recebido: hoje - 3 * DAY + 11 * HOUR,
    itens: [{ sku: "CAB-USBC-2M", qtd: 200, custo: 9 }, { sku: "CAR-20W-USBC", qtd: 100, custo: 21 }]
  }];

  const ultimo = validos.find(o => o.status === "novo") || validos[0];
  const atividade = [];
  const log = (t, tipo, texto) => atividade.push({ id: uid(), t, tipo, texto });
  log(hoje - DAY + 9 * HOUR, "pausa", "Suporte veicular magnético ficou sem estoque. Anúncios pausados em 4 canais.");
  log(hoje - 3 * DAY + 11 * HOUR, "entrada", "Pedido de compra PC-0183 recebido: 300 unidades de Volt Distribuidora.");
  validos.filter(o => o.t > now - 3 * HOUR).slice(0, 6).forEach(o => {
    const p = bySku[o.itens[0].sku];
    log(o.t, "venda", `Venda no ${CH[o.canal].nome}: ${o.itens[0].qtd}× ${p.nome} ${p.variacao}.`);
    log(o.t + 1800, "sync", `Estoque de ${p.nome} ${p.variacao} atualizado nos outros canais.`);
  });
  atividade.sort((a, b) => b.t - a.t);

  const st = {
    v: 1,
    produtos,
    pedidos: validos,
    vendas,
    compras,
    atividade,
    canais: Object.fromEntries(BASE_IDS.map(c => [c, { ativo: true, sync: now - Math.floor(r() * 50) * 1000 }])),
    dock: null
  };
  if (ultimo) {
    const p = bySku[ultimo.itens[0].sku];
    const depois = p.fisico - (reservado[p.sku] || 0);
    st.dock = { pedidoId: ultimo.id, sku: p.sku, antes: depois + (ultimo.status === "enviado" ? 0 : ultimo.itens[0].qtd), depois, t: ultimo.t };
  }
  return st;
}

function precoCanal(p, c) { return Math.floor(p.preco * (1 + CH[c].ajuste)) + 0.9; }

function novoPedido(p, canal, qtd, t, status, r = Math.random) {
  const preco = precoCanal(p, canal);
  return { id: uid(), canal, numero: numeroPedido(canal, r), itens: [{ sku: p.sku, qtd, preco }], total: Math.round(preco * qtd * 100) / 100, status, t };
}

/* =========================================================
   Estado + validação do que vem do localStorage
   ========================================================= */
const SKU_OK = /^[A-Z0-9-]{2,20}$/;
const ID_OK = /^[a-z0-9]{4,16}$/;
const STATUS_PED = ["novo", "separacao", "enviado", "cancelado"];
const TIPOS_LOG = ["venda", "sync", "pausa", "entrada", "envio"];
const num = (v, max = 1e7) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= max ? n : null; };
const txt = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const time = v => { const n = Number(v); return Number.isFinite(n) && n > 1e12 && n < 4e12 ? n : null; };

function clean(s) {
  if (!s || s.v !== 1 || !Array.isArray(s.produtos)) return null;
  const produtos = [];
  const vistos = new Set();
  for (const p of s.produtos.slice(0, 500)) {
    if (!p || !SKU_OK.test(p.sku) || vistos.has(p.sku)) continue;
    const base = CATALOGO.find(c => c[0] === p.sku);
    const fisico = num(p.fisico), seguranca = num(p.seguranca, 1e5);
    if (fisico === null || seguranca === null) continue;
    if (!base) {
      // Produto importado por CSV: tudo vem do armazenamento, então tudo é validado
      const nome = txt(p.nome, 80).trim(), custo = num(p.custo, 1e6), preco = num(p.preco, 1e6), prazo = num(p.prazo, 365);
      if (p.importado !== true || !nome || custo === null || !(preco > 0) || !(prazo >= 1)) continue;
      vistos.add(p.sku);
      produtos.push({
        sku: p.sku, nome, variacao: txt(p.variacao, 60), categoria: txt(p.categoria, 40) || "Sem categoria", custo, preco,
        fisico: Math.round(fisico), seguranca: Math.round(seguranca), prazo: Math.round(prazo), fornecedor: txt(p.fornecedor, 60) || "Fornecedor não informado",
        importado: true,
        giro: Object.fromEntries(ALL_IDS.map(c => [c, 0])),
        canais: Object.fromEntries(ALL_IDS.map(c => [c, !(p.canais && p.canais[c] === false)]))
      });
      continue;
    }
    vistos.add(p.sku);
    produtos.push({
      sku: p.sku, nome: base[1], variacao: base[2], categoria: base[3], custo: base[4], preco: base[5],
      fisico: Math.round(fisico), seguranca: Math.round(seguranca), prazo: base[8], fornecedor: FORN[base[9]],
      giro: giroDe(base[10]),
      canais: Object.fromEntries(ALL_IDS.map(c => [c, !(p.canais && p.canais[c] === false)]))
    });
  }
  if (!CATALOGO.every(c => vistos.has(c[0]))) return null;
  const skus = new Set(produtos.map(p => p.sku));
  const itensOk = it => Array.isArray(it) && it.length > 0 && it.length <= 20 && it.every(i => i && skus.has(i.sku) && num(i.qtd, 1e5) > 0 && num(i.preco ?? i.custo, 1e6) !== null);
  const pedidos = (Array.isArray(s.pedidos) ? s.pedidos : []).slice(0, 3000).filter(o =>
    o && ID_OK.test(o.id) && CH[o.canal] && STATUS_PED.includes(o.status) && time(o.t) && itensOk(o.itens) && num(o.total, 1e8) !== null
  ).map(o => ({ id: o.id, canal: o.canal, numero: txt(o.numero, 32), itens: o.itens.map(i => ({ sku: i.sku, qtd: Math.round(i.qtd), preco: Number(i.preco) })), total: Number(o.total), status: o.status, t: time(o.t), ...(KIT[o.kit] ? { kit: o.kit } : {}) }));
  // Histórico de vendas: { "AAAA-MM-DD": { SKU: { canal: unidades } } }. Sem ele, volta ao seed.
  if (!s.vendas || typeof s.vendas !== "object" || Array.isArray(s.vendas)) return null;
  const vendas = {};
  for (const [k, dia] of Object.entries(s.vendas).slice(0, 60)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !dia || typeof dia !== "object") continue;
    const d = {};
    for (const [sku, u] of Object.entries(dia).slice(0, 600)) {
      if (!skus.has(sku) || !u || typeof u !== "object") continue;
      const x = {};
      for (const c of ALL_IDS) { const n = num(u[c], 1e5); if (n) x[c] = Math.round(n); }
      d[sku] = x;
    }
    vendas[k] = d;
  }
  // Dados de uma versão antiga, com menos de 4 semanas de histórico: volta ao seed
  if (Object.keys(vendas).length < 20) return null;
  const compras = (Array.isArray(s.compras) ? s.compras : []).slice(0, 200).filter(c =>
    c && ID_OK.test(c.id) && ["aberto", "recebido"].includes(c.status) && time(c.t) && time(c.previsao) && itensOk(c.itens)
  ).map(c => ({ id: c.id, numero: txt(c.numero, 16), fornecedor: txt(c.fornecedor, 60), status: c.status, t: time(c.t), previsao: time(c.previsao), recebido: time(c.recebido) || undefined, itens: c.itens.map(i => ({ sku: i.sku, qtd: Math.round(i.qtd), custo: Number(i.custo) })) }));
  const atividade = (Array.isArray(s.atividade) ? s.atividade : []).slice(0, 80).filter(a =>
    a && ID_OK.test(a.id) && TIPOS_LOG.includes(a.tipo) && time(a.t) && typeof a.texto === "string"
  ).map(a => ({ id: a.id, t: time(a.t), tipo: a.tipo, texto: txt(a.texto, 200) }));
  const sc = s.canais && typeof s.canais === "object" ? s.canais : {};
  // Canais extras só existem se foram conectados; os de base sempre existem.
  const canais = Object.fromEntries(ALL_CHANNELS.filter(c => !c.extra || (sc[c.id] && typeof sc[c.id] === "object")).map(c => c.id).map(c => [c, { ativo: !(s.canais && s.canais[c] && s.canais[c].ativo === false), sync: (s.canais && s.canais[c] && time(s.canais[c].sync)) || Date.now() }]));
  let dock = null;
  if (s.dock && skus.has(s.dock.sku) && num(s.dock.antes) !== null && num(s.dock.depois) !== null && time(s.dock.t)) {
    dock = { pedidoId: txt(s.dock.pedidoId, 16), sku: s.dock.sku, antes: Number(s.dock.antes), depois: Number(s.dock.depois), t: time(s.dock.t), ...(KIT[s.dock.kit] ? { kit: s.dock.kit } : {}) };
  }
  return { v: 1, produtos, pedidos, vendas, compras, atividade, canais, dock };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw && raw.length < 3e6) { const s = clean(JSON.parse(raw)); if (s) return s; }
  } catch (e) { /* dados inválidos ou armazenamento indisponível */ }
  return seed();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* segue em memória */ } }

let state = load();
atualizarCanais();
save();

/* ---------- cálculos ---------- */
const prod = sku => state.produtos.find(p => p.sku === sku);
const nomeCompleto = p => (p.variacao ? `${p.nome} ${p.variacao}` : p.nome);
const ABERTOS = new Set(["novo", "separacao"]);

function reservado(sku) {
  let n = 0;
  for (const o of state.pedidos) if (ABERTOS.has(o.status)) for (const i of o.itens) if (i.sku === sku) n += i.qtd;
  return n;
}
const disponivel = p => Math.max(0, p.fisico - reservado(p.sku));
const publicado = (p, c) => (state.canais[c].ativo && p.canais[c]) ? Math.max(0, disponivel(p) - p.seguranca) : 0;
const giroTotal = p => CH_IDS.reduce((s, c) => s + p.giro[c], 0);
const cobertura = p => { const g = giroTotal(p); return g > 0 ? disponivel(p) / g : Infinity; };
function emTransito(sku) {
  let n = 0;
  for (const c of state.compras) if (c.status === "aberto") for (const i of c.itens) if (i.sku === sku) n += i.qtd;
  return n;
}

/* ---------- kits ---------- */
const kitComp = k => k.itens.map(([sku, q]) => ({ p: prod(sku), q }));
const kitDisp = k => Math.min(...kitComp(k).map(({ p, q }) => Math.floor(disponivel(p) / q)));
const kitPub = (k, c) => state.canais[c] && state.canais[c].ativo ? Math.min(...kitComp(k).map(({ p, q }) => Math.floor(Math.max(0, disponivel(p) - p.seguranca) / q))) : 0;
const kitLimite = k => kitComp(k).reduce((a, b) => (Math.floor(disponivel(b.p) / b.q) < Math.floor(disponivel(a.p) / a.q) ? b : a));
const kitGiro = k => giroDe(k.giro);
const precoKit = (k, c) => Math.floor(k.preco * (1 + CH[c].ajuste)) + 0.9;
const kitsCom = sku => KITS.filter(k => k.itens.some(([s]) => s === sku));
// Quantas vezes o kit foi pedido (a partir da quantidade do primeiro componente)
const kitQtd = o => Math.max(1, Math.round(o.itens[0].qtd / KIT[o.kit].itens[0][1]));
const descPedido = o => o.kit && KIT[o.kit] ? `${kitQtd(o)}× ${KIT[o.kit].nome}` : `${o.itens[0].qtd}× ${nomeCompleto(prod(o.itens[0].sku))}`;

function novoPedidoKit(k, canal, n, t, status) {
  const total = precoKit(k, canal) * n;
  const base = k.itens.reduce((s, [sku, q]) => s + prod(sku).preco * q, 0);
  const itens = k.itens.map(([sku, q]) => ({ sku, qtd: q * n, preco: Math.round(total * (prod(sku).preco * q / base) / (q * n) * 100) / 100 }));
  return { id: uid(), canal, numero: numeroPedido(canal, Math.random), itens, total: Math.round(total * 100) / 100, status, t, kit: k.id };
}

function situacao(p) {
  const d = cobertura(p);
  if (disponivel(p) <= 0) return { key: "ruptura", rank: 0, cls: "st-bad", icon: ICON.bad, label: "Sem estoque" };
  if (d < p.prazo) return { key: "critico", rank: 1, cls: "st-bad", icon: ICON.crit, label: `Acaba em ${Math.max(1, Math.floor(d))} ${Math.floor(d) <= 1 ? "dia" : "dias"}` };
  if (d < p.prazo + 7) return { key: "atencao", rank: 2, cls: "st-warn", icon: ICON.warn, label: "Repor em breve" };
  return { key: "ok", rank: 3, cls: "st-good", icon: ICON.good, label: "Saudável" };
}
const statusChip = s => `<span class="status ${s.cls}">${s.icon}${esc(s.label)}</span>`;
const chChip = (c, nome = CH[c].nome) => `<span class="channel ch-${c}"><i aria-hidden="true"></i>${esc(nome)}</span>`;

function sugestaoCompra(p) {
  const alvo = giroTotal(p) * (p.prazo + 30);
  return Math.max(0, Math.ceil((alvo - disponivel(p) - emTransito(p.sku)) / 10) * 10);
}
function precisaRepor(p) {
  const s = situacao(p);
  if (s.rank > 2) return false;
  const coberturaComTransito = (disponivel(p) + emTransito(p.sku)) / giroTotal(p);
  return coberturaComTransito < p.prazo + 7;
}

function log(tipo, texto) {
  state.atividade.unshift({ id: uid(), t: Date.now(), tipo, texto });
  state.atividade = state.atividade.slice(0, 80);
}
function canaisPublicando(p) { return CH_IDS.filter(c => publicado(p, c) > 0); }

/* =========================================================
   Ações
   ========================================================= */
function simularVenda() {
  const opcoes = [];
  for (const p of state.produtos) for (const c of CH_IDS) {
    const pub = publicado(p, c);
    if (pub > 0) opcoes.push({ p, c, w: p.giro[c], pub });
  }
  for (const k of KITS) for (const c of CH_IDS) {
    const pub = kitPub(k, c);
    if (pub > 0) opcoes.push({ k, c, w: kitGiro(k)[c], pub });
  }
  if (!opcoes.length) { toast("Nenhum anúncio com estoque. Registre uma entrada ou receba um pedido de compra."); return; }
  let x = Math.random() * opcoes.reduce((s, o) => s + o.w, 0);
  const pick = opcoes.find(o => (x -= o.w) <= 0) || opcoes[0];
  if (pick.k) { venderKit(pick); return; }
  const { p, c } = pick;
  const qtd = Math.min(pick.pub, Math.random() < 0.15 ? 2 : 1);
  const antes = disponivel(p);
  const canaisAntes = canaisPublicando(p);
  const o = novoPedido(p, c, qtd, Date.now(), "novo");
  state.pedidos.unshift(o);
  const depois = disponivel(p);
  state.dock = { pedidoId: o.id, sku: p.sku, antes, depois, t: o.t };
  CH_IDS.forEach(id => { if (state.canais[id].ativo) state.canais[id].sync = Date.now(); });
  log("venda", `Venda no ${CH[c].nome}: ${qtd}× ${nomeCompleto(p)}.`);
  const canaisDepois = canaisPublicando(p);
  if (canaisAntes.length && !canaisDepois.length) {
    log("pausa", `${nomeCompleto(p)} chegou ao estoque de segurança. Anúncios pausados em ${plural(canaisAntes.length, "canal", "canais")}.`);
  } else {
    log("sync", `Estoque de ${nomeCompleto(p)} atualizado em ${plural(canaisDepois.length, "canal", "canais")}: ${plural(publicado(p, canaisDepois[0] || c), "unidade", "unidades")} à venda.`);
  }
  ui.animar = true;
  save(); render();
  toast(`Nova venda no ${CH[c].nome}: ${qtd}× ${p.nome}. Estoque sincronizado.`);
}

function venderKit({ k, c }) {
  const antes = kitDisp(k);
  const comps = kitComp(k);
  const canaisAntes = comps.map(({ p }) => canaisPublicando(p).length);
  const o = novoPedidoKit(k, c, 1, Date.now(), "novo");
  state.pedidos.unshift(o);
  const lim = kitLimite(k);
  state.dock = { pedidoId: o.id, sku: lim.p.sku, kit: k.id, antes, depois: kitDisp(k), t: o.t };
  CH_IDS.forEach(id => { if (state.canais[id].ativo) state.canais[id].sync = Date.now(); });
  log("venda", `Venda no ${CH[c].nome}: 1× ${k.nome}.`);
  log("sync", `${k.nome}: ${comps.map(({ p, q }) => `${q}× ${p.nome}`).join(" + ")} reservados. Kit e anúncios avulsos atualizados em ${plural(CH_IDS.filter(id => state.canais[id].ativo).length, "canal", "canais")}.`);
  comps.forEach(({ p }, i) => { if (canaisAntes[i] && !canaisPublicando(p).length) log("pausa", `${nomeCompleto(p)} chegou ao estoque de segurança. Anúncios pausados.`); });
  ui.animar = true;
  save(); render();
  toast(`Nova venda no ${CH[c].nome}: 1× ${k.nome}. Componentes reservados e canais sincronizados.`);
}

function mudarPedido(id, acao) {
  const o = state.pedidos.find(x => x.id === id);
  if (!o) return;
  const p = prod(o.itens[0].sku);
  const desc = `${CH[o.canal].nome} ${o.numero}`;
  const itensTxt = o.kit ? `dos itens de ${descPedido(o)}` : `de ${plural(o.itens[0].qtd, "unidade", "unidades")} de ${nomeCompleto(p)}`;
  if (acao === "separar" && o.status === "novo") { o.status = "separacao"; toast(`Pedido ${desc} em separação`); }
  else if (acao === "enviar" && o.status === "separacao") {
    o.status = "enviado";
    o.itens.forEach(i => { const q = prod(i.sku); q.fisico = Math.max(0, q.fisico - i.qtd); });
    log("envio", `Pedido ${desc} enviado. Baixa ${itensTxt}.`);
    toast(`Pedido ${desc} marcado como enviado`);
  } else if (acao === "cancelar" && ABERTOS.has(o.status)) {
    const antes = canaisPublicando(p).length;
    o.status = "cancelado";
    const depois = canaisPublicando(p).length;
    log("sync", `Pedido ${desc} cancelado. ${o.kit ? `Os itens de ${descPedido(o)} voltaram` : plural(o.itens[0].qtd, "unidade voltou", "unidades voltaram")} para os anúncios${depois > antes ? ", que foram reativados" : ""}.`);
    toast(`Pedido ${desc} cancelado. Estoque devolvido aos canais.`);
  } else return;
  save(); render();
}

function separarTodos() {
  let n = 0;
  state.pedidos.forEach(o => { if (o.status === "novo") { o.status = "separacao"; n++; } });
  if (!n) return;
  save(); render();
  toast(`${plural(n, "pedido foi para", "pedidos foram para")} separação`);
}

function entradaEstoque(sku, qtd, origem) {
  const p = prod(sku);
  const antes = canaisPublicando(p).length;
  p.fisico += qtd;
  const depois = canaisPublicando(p).length;
  log("entrada", `${origem}: +${plural(qtd, "unidade", "unidades")} de ${nomeCompleto(p)}.`);
  if (depois > antes) log("sync", `${nomeCompleto(p)} voltou a ser anunciado em ${plural(depois, "canal", "canais")}.`);
}

function gerarCompras(itens) {
  const porForn = {};
  itens.forEach(({ p, qtd }) => { (porForn[p.fornecedor] = porForn[p.fornecedor] || []).push({ sku: p.sku, qtd, custo: p.custo, prazo: p.prazo }); });
  const ultimoNum = state.compras.reduce((m, c) => Math.max(m, parseInt(c.numero.replace(/\D/g, ""), 10) || 0), 180);
  let n = ultimoNum;
  const criados = [];
  Object.entries(porForn).forEach(([fornecedor, its]) => {
    n++;
    const prazo = Math.max(...its.map(i => i.prazo));
    const pc = { id: uid(), numero: `PC-${String(n).padStart(4, "0")}`, fornecedor, status: "aberto", t: Date.now(), previsao: startOfDay(Date.now()) + prazo * DAY, itens: its.map(({ sku, qtd, custo }) => ({ sku, qtd, custo })) };
    state.compras.unshift(pc);
    criados.push(pc);
  });
  return criados;
}

function receberCompra(id) {
  const c = state.compras.find(x => x.id === id);
  if (!c || c.status !== "aberto") return;
  c.itens.forEach(i => entradaEstoque(i.sku, i.qtd, `Pedido de compra ${c.numero} recebido`));
  c.status = "recebido"; c.recebido = Date.now();
  save(); render();
  toast(`Pedido de compra ${c.numero} recebido. Estoque e anúncios atualizados.`);
}

function sincronizarCanal(c) {
  state.canais[c].sync = Date.now();
  const n = state.produtos.filter(p => publicado(p, c) > 0).length;
  log("sync", `${CH[c].nome} sincronizado manualmente: ${plural(n, "anúncio conferido", "anúncios conferidos")}.`);
  save(); render();
  toast(`${CH[c].nome} sincronizado`);
}

function alternarCanal(c, ativo) {
  state.canais[c].ativo = ativo;
  state.canais[c].sync = Date.now();
  const n = state.produtos.filter(p => p.canais[c] && disponivel(p) > p.seguranca).length;
  log(ativo ? "sync" : "pausa", ativo ? `Vendas retomadas no ${CH[c].nome}: ${plural(n, "anúncio reativado", "anúncios reativados")}.` : `Vendas pausadas no ${CH[c].nome}: ${plural(n, "anúncio pausado", "anúncios pausados")}.`);
  save(); render();
  toast(ativo ? `Vendas retomadas no ${CH[c].nome}` : `Vendas pausadas no ${CH[c].nome}`);
}

/* =========================================================
   Navegação e renderização
   ========================================================= */
const VIEWS = ["visao-geral", "estoque", "pedidos", "reposicao", "canais"];
const ui = {
  view: "visao-geral",
  busca: "",
  filtroEstoque: "todos",
  filtroPedidos: "novo",
  tabelaGrafico: false,
  periodo: "hoje",
  grafico: null,
  selecao: new Set(),
  qtdCompra: {},
  drawerSku: null,
  animar: false
};

function route() {
  const h = location.hash.slice(1);
  const v = VIEWS.includes(h) ? h : "visao-geral";
  const mudou = v !== ui.view;
  ui.view = v;
  render();
  if (mudou && !tourAtivo()) { window.scrollTo(0, 0); $("#view").focus({ preventScroll: true }); }
}
window.addEventListener("hashchange", route);

function render() {
  $$("[data-view]").forEach(a => a.setAttribute("aria-current", a.dataset.view === ui.view ? "page" : "false"));
  const novos = state.pedidos.filter(o => o.status === "novo").length;
  const repor = state.produtos.filter(precisaRepor).length;
  $$('[data-badge="pedidos"]').forEach(b => { b.textContent = novos || ""; });
  $$('[data-badge="reposicao"]').forEach(b => { b.textContent = repor || ""; });
  renderAlertas();

  const v = $("#view");
  const html = { "visao-geral": viewGeral, estoque: viewEstoque, pedidos: viewPedidos, reposicao: viewReposicao, canais: viewCanais }[ui.view]();
  const ativo = document.activeElement;
  const focoId = ativo && v.contains(ativo) ? ativo.id : null;
  const focoSel = ativo && v.contains(ativo) && !ativo.id ? seletorEstavel(ativo) : null;
  v.innerHTML = html;
  pos();
  if (focoId && $("#" + CSS.escape(focoId))) $("#" + CSS.escape(focoId)).focus();
  else if (focoSel) { const el = $(focoSel, v); if (el) el.focus(); }
  if (ui.drawerSku && $("#drawer").open) renderDrawer();
  tourPos();
}
function seletorEstavel(el) {
  for (const a of ["data-filtro", "data-pfiltro", "data-acao"]) if (el.hasAttribute(a)) {
    const extra = el.dataset.id ? `[data-id="${CSS.escape(el.dataset.id)}"]` : "";
    return `[${a}="${CSS.escape(el.getAttribute(a))}"]${extra}`;
  }
  return null;
}

/* ---------- Visão geral: dashboard ---------- */
const PERIODOS = { hoje: "Hoje", "7d": "7 dias", "14d": "14 dias" };
const acum = () => ({ fat: 0, ped: 0, un: 0, marg: 0 });
function somar(a, b) { a.fat += b.fat; a.ped += b.ped; a.un += b.un; a.marg += b.marg; return a; }
function somarPedido(a, o) {
  a.fat += o.total; a.ped += 1;
  for (const i of o.itens) { const p = prod(i.sku); a.un += i.qtd; a.marg += i.preco * i.qtd * (1 - CH[o.canal].taxa) - (p ? p.custo : 0) * i.qtd; }
  return a;
}

// 29 dias (28 completos e hoje): histórico por SKU e canal + pedidos individuais. Só canais conectados.
function diasMetricas() {
  const hoje = startOfDay(Date.now());
  const dias = [], porK = {};
  for (let d = 28; d >= 0; d--) {
    const t = hoje - d * DAY, k = isoDay(t);
    const dia = { t, k, tot: acum(), ch: Object.fromEntries(CH_IDS.map(c => [c, acum()])), sku: {} };
    dias.push(dia); porK[k] = dia;
    const v = state.vendas[k];
    if (v) for (const [sku, u] of Object.entries(v)) {
      const p = prod(sku);
      if (!p) continue;
      for (const c of CH_IDS) {
        const n = u[c];
        if (!n) continue;
        const pr = precoCanal(p, c);
        const x = { fat: n * pr, ped: n / 1.12, un: n, marg: n * (pr * (1 - CH[c].taxa) - p.custo) };
        somar(dia.ch[c], x); somar(dia.tot, x);
        const s = dia.sku[sku] || (dia.sku[sku] = { un: 0, fat: 0 });
        s.un += n; s.fat += x.fat;
      }
    }
  }
  for (const o of state.pedidos) {
    if (o.status === "cancelado") continue;
    const dia = porK[isoDay(o.t)];
    if (!dia || !dia.ch[o.canal]) continue;
    somarPedido(dia.ch[o.canal], o); somarPedido(dia.tot, o);
    for (const i of o.itens) { const s = dia.sku[i.sku] || (dia.sku[i.sku] = { un: 0, fat: 0 }); s.un += i.qtd; s.fat += i.preco * i.qtd; }
  }
  return dias;
}
function agregar(dias) {
  const r = { tot: acum(), ch: Object.fromEntries(CH_IDS.map(c => [c, acum()])), sku: {} };
  for (const d of dias) {
    somar(r.tot, d.tot);
    CH_IDS.forEach(c => somar(r.ch[c], d.ch[c]));
    for (const [sku, s] of Object.entries(d.sku)) { const x = r.sku[sku] || (r.sku[sku] = { un: 0, fat: 0 }); x.un += s.un; x.fat += s.fat; }
  }
  return r;
}
// Compatível com a tela de canais: faturamento por dia e canal
function serie14() {
  return diasMetricas().slice(-14).map(d => ({ t: d.t, k: d.k, v: Object.fromEntries(CH_IDS.map(c => [c, d.ch[c].fat])), total: d.tot.fat }));
}

// Recorte do período escolhido e o período anterior para comparar
function recorte(dias) {
  const agora = Date.now(), hoje = startOfDay(agora);
  if (ui.periodo === "hoje") {
    const ant = acum();
    state.pedidos.forEach(o => { if (o.status !== "cancelado" && o.t >= hoje - DAY && o.t <= agora - DAY && CH_IDS.includes(o.canal)) somarPedido(ant, o); });
    return { sel: dias.slice(-1), atual: agregar(dias.slice(-1)), ant, comp: `ontem até ${hhmm(agora)}`, rotulo: `Hoje até ${hhmm(agora)}` };
  }
  // 7 ou 14 dias completos (até ontem), contra o mesmo número de dias logo antes.
  // Hoje fica de fora para não comparar um dia pela metade com dias inteiros.
  const n = ui.periodo === "7d" ? 7 : 14;
  const sel = dias.slice(-1 - n, -1);
  return {
    sel, atual: agregar(sel), ant: agregar(dias.slice(-1 - 2 * n, -1 - n)).tot,
    comp: `os ${n} dias anteriores`, rotulo: `De ${ddmm(sel[0].t)} a ${ddmm(sel[sel.length - 1].t)}, dias completos`
  };
}

const ticket = a => (a.ped >= 0.5 ? a.fat / Math.round(a.ped) : null);
const margemPct = a => (a.fat > 0 ? a.marg / a.fat : null);
function deltaHTML(atual, ant, comp, pontos) {
  if (ant === null || ant === undefined || atual === null || !comp) return "";
  let d, txt;
  if (pontos) { d = (atual - ant) * 100; txt = `${nf.format(Math.abs(d))} ${Math.abs(d) >= 1.95 || Math.abs(d) < 0.05 ? "pontos" : "ponto"}`; }
  else { if (!ant) return ""; d = (atual - ant) / ant * 100; txt = `${nf.format(Math.abs(Math.round(d)))}%`; }
  if (Math.abs(d) < 0.5) return `<p class="delta"><span class="delta-v flat">${ICON.flat}Estável</span> em relação a ${esc(comp)}</p>`;
  const up = d > 0;
  return `<p class="delta"><span class="delta-v ${up ? "up" : "down"}">${up ? ICON.up : ICON.down}${esc(txt)} a ${up ? "mais" : "menos"}</span> que ${esc(comp)}</p>`;
}
// Sparkline de 14 dias; o período escolhido em destaque
function sparkHTML(vals, nSel) {
  const ok = vals.map(v => (v === null || !Number.isFinite(v) ? null : v));
  const nums = ok.filter(v => v !== null);
  if (nums.length < 2) return "";
  const min = Math.min(...nums), max = Math.max(...nums), span = max - min || 1;
  const pt = (v, i) => `${(i / (ok.length - 1) * 100).toFixed(1)},${(26 - (v - min) / span * 22).toFixed(1)}`;
  const linha = idx => idx.filter(i => ok[i] !== null).map(i => pt(ok[i], i)).join(" ");
  const todos = ok.map((_, i) => i);
  const sel = nSel >= 2 ? todos.slice(-nSel) : [];
  return `<svg class="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline class="spark-all" points="${linha(todos)}" vector-effect="non-scaling-stroke"/>${sel.length ? `<polyline class="spark-sel" points="${linha(sel)}" vector-effect="non-scaling-stroke"/>` : ""}</svg>`;
}

function opsHTML() {
  const agora = Date.now(), hoje = startOfDay(agora);
  const n = st => state.pedidos.filter(o => o.status === st).length;
  const parados = state.pedidos.filter(o => ABERTOS.has(o.status) && agora - o.t > DAY).length;
  const enviadosHoje = state.atividade.filter(a => a.tipo === "envio" && a.t >= hoje).length;
  const valor = state.produtos.reduce((s, p) => s + p.fisico * p.custo, 0);
  const abertas = state.compras.filter(c => c.status === "aberto");
  const atrasadas = abertas.filter(c => c.previsao < hoje).length;
  const valorCompras = abertas.reduce((s, c) => s + c.itens.reduce((m, i) => m + i.qtd * i.custo, 0), 0);
  const itens = [
    ["pedidos:novo", "Para separar", nf.format(n("novo")), "pedidos novos", ""],
    ["pedidos:separacao", "Em separação", nf.format(n("separacao")), "aguardando envio", ""],
    ["pedidos:parados", "Parados há 24 h", nf.format(parados), parados ? "precisam de atenção" : "nenhum atrasado", parados ? "bad" : ""],
    ["pedidos:enviado", "Enviados hoje", nf.format(enviadosHoje), "baixados do estoque", ""],
    ["estoque", "Valor em estoque", brl0.format(valor), "a preço de custo", ""],
    ["reposicao", "Compras a caminho", nf.format(abertas.length), atrasadas ? `${brl0.format(valorCompras)}, ${plural(atrasadas, "atrasada", "atrasadas")}` : brl0.format(valorCompras), atrasadas ? "warn" : ""]
  ];
  return `<section class="panel ops-panel" aria-labelledby="ops-t">
    <h2 id="ops-t" class="sr-only">Operação agora</h2>
    <ul class="ops">${itens.map(([ir, rot, val, nota, tom]) => `<li><button type="button" class="op" data-acao="ir" data-id="${esc(ir)}">
      <span class="op-label">${esc(rot)}</span>
      <span class="op-val">${tom === "bad" ? `<span class="op-ic st-bad">${ICON.crit}</span>` : tom === "warn" ? `<span class="op-ic st-warn">${ICON.warn}</span>` : ""}${esc(val)}</span>
      <span class="op-note">${esc(nota)}</span></button></li>`).join("")}</ul>
  </section>`;
}

function topHTML(r) {
  const lista = Object.entries(r.sku).map(([sku, s]) => ({ p: prod(sku), ...s })).filter(x => x.p && x.un > 0).sort((a, b) => b.un - a.un || b.fat - a.fat).slice(0, 5);
  if (!lista.length) return `<p class="empty">Nenhuma venda no período. Use Simular venda para gerar uma.</p>`;
  const max = lista[0].un;
  return `<ol class="rank">${lista.map(x => `<li>
    <div class="rank-top"><button type="button" class="link rank-name" data-acao="abrir" data-id="${esc(x.p.sku)}">${esc(nomeCompleto(x.p))}</button><span class="rank-v"><strong>${plural(Math.round(x.un), "un.", "un.")}</strong> ${brl0.format(x.fat)}</span></div>
    <div class="rank-bar"><div class="rank-fill" data-w="${(x.un / max * 100).toFixed(1)}"></div></div>
  </li>`).join("")}</ol>`;
}

function canaisTabelaHTML(r) {
  const tot = r.tot;
  if (!(tot.fat > 0)) return `<p class="empty">Nenhuma venda no período. Use Simular venda para gerar uma.</p>`;
  const linhas = CHANNELS.map(c => ({ c, a: r.ch[c.id] })).sort((x, y) => y.a.fat - x.a.fat);
  const seg = linhas.filter(x => x.a.fat > 0).map(x => `<span class="segbar-part" data-w="${(x.a.fat / tot.fat * 100).toFixed(2)}" data-c="${x.c.id}"></span>`).join("");
  const linha = (nome, a, c) => {
    const tk = ticket(a), mp = margemPct(a);
    return `<tr${c ? "" : ' class="total-row"'}>
      <td class="span">${c ? chChip(c.id) : `<strong>${esc(nome)}</strong>`}</td>
      <td class="num" data-label="Faturamento">${brl0.format(a.fat)}</td>
      <td class="num" data-label="Participação">${pct.format(a.fat / tot.fat)}</td>
      <td class="num" data-label="Pedidos">${nf.format(Math.round(a.ped))}</td>
      <td class="num" data-label="Ticket médio">${tk === null ? "—" : brl.format(tk)}</td>
      <td class="num" data-label="Taxas">${brl0.format(c ? a.fat * c.taxa : CH_IDS.reduce((s, id) => s + r.ch[id].fat * CH[id].taxa, 0))}</td>
      <td class="num" data-label="Margem">${brl0.format(a.marg)}${mp === null ? "" : ` <small class="muted">${pct.format(mp)}</small>`}</td>
    </tr>`;
  };
  return `<div class="segbar" role="img" aria-label="${esc(linhas.filter(x => x.a.fat > 0).map(x => `${x.c.nome} ${pct.format(x.a.fat / tot.fat)}`).join(", "))}">${seg}</div>
    <div class="table-scroll"><table class="table table-cards ch-table">
    <caption class="sr-only">Desempenho por canal no período</caption>
    <thead><tr><th>Canal</th><th class="num">Faturamento</th><th class="num">Participação</th><th class="num">Pedidos</th><th class="num">Ticket médio</th><th class="num">Taxas</th><th class="num">Margem</th></tr></thead>
    <tbody>${linhas.map(x => linha(x.c.nome, x.a, x.c)).join("")}${linha("Total", tot, null)}</tbody></table></div>`;
}

// Faturamento acumulado por hora, hoje e ontem
function serieHoras() {
  const agora = Date.now(), hoje = startOfDay(agora), ontem = hoje - DAY;
  const hHoje = Array(25).fill(0), hOntem = Array(25).fill(0);
  state.pedidos.forEach(o => {
    if (o.status === "cancelado" || !CH_IDS.includes(o.canal)) return;
    const base = o.t >= hoje ? hHoje : o.t >= ontem ? hOntem : null;
    if (!base) return;
    const h = Math.min(24, Math.floor((o.t - (o.t >= hoje ? hoje : ontem)) / HOUR) + 1);
    base[h] += o.total;
  });
  for (let h = 1; h <= 24; h++) { hHoje[h] += hHoje[h - 1]; hOntem[h] += hOntem[h - 1]; }
  const agoraH = (agora - hoje) / HOUR;
  return { hHoje, hOntem, agoraH, atual: hHoje[Math.min(24, Math.ceil(agoraH))] };
}

function horasHTML() {
  const s = serieHoras();
  ui.grafico = { tipo: "horas", s };
  const estreito = window.innerWidth < 560;
  const W = estreito ? 340 : 640, H = estreito ? 240 : 250, L = estreito ? 52 : 64, R = 8, T = 22, B = 26;
  const iw = W - L - R, ih = H - T - B;
  const topo = Math.max(s.hOntem[24], s.atual, 1);
  const step = niceStep(topo), max = Math.ceil(topo / step) * step;
  const x = h => L + h / 24 * iw, y = v => T + ih - v / max * ih;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
  const ontemPts = s.hOntem.map((v, h) => `${x(h).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const hMax = Math.floor(s.agoraH);
  const hojeVals = s.hHoje.slice(0, hMax + 1).map((v, h) => [h, v]).concat([[s.agoraH, s.atual]]);
  const hojePts = hojeVals.map(([h, v]) => `${x(h).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const ex = x(s.agoraH), ey = y(s.atual);
  const area = `M${x(0).toFixed(1)},${y(0).toFixed(1)} L${hojePts.split(" ").join(" L")} L${ex.toFixed(1)},${y(0).toFixed(1)}Z`;
  const ancora = ex > W * 0.72 ? "end" : "start", dx = ancora === "end" ? -8 : 8;
  const resumo = `Faturamento acumulado hoje: ${brl0.format(s.atual)} até ${hhmm(Date.now())}. Ontem no mesmo horário: ${brl0.format(s.hOntem[Math.min(24, Math.ceil(s.agoraH))])}. Ontem no dia todo: ${brl0.format(s.hOntem[24])}.`;
  if (ui.tabelaGrafico) {
    const hs = [];
    for (let h = 2; h <= 24; h += 2) hs.push(h);
    return `<div class="table-scroll"><table class="table"><caption class="sr-only">Faturamento acumulado por hora</caption>
      <thead><tr><th>Até</th><th class="num">Hoje</th><th class="num">Ontem</th></tr></thead>
      <tbody>${hs.map(h => `<tr><td>${h}h</td><td class="num">${h <= Math.ceil(s.agoraH) ? brl0.format(s.hHoje[h]) : "—"}</td><td class="num">${brl0.format(s.hOntem[h])}</td></tr>`).join("")}</tbody></table></div>`;
  }
  const hits = Array.from({ length: 25 }, (_, h) => `<rect class="hit" x="${(x(h) - iw / 48).toFixed(1)}" y="${T}" width="${(iw / 24).toFixed(1)}" height="${ih}" data-i="${h}"/>`).join("");
  return `<div class="chart" id="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(resumo)}">
    <g class="grid">${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`).join("")}</g>
    <g class="axis">${ticks.map(v => `<text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${esc(kfmt(v))}</text>`).join("")}
      ${[0, 6, 12, 18, 24].map(h => `<text x="${x(h).toFixed(1)}" y="${H - 6}" text-anchor="${h === 0 ? "start" : h === 24 ? "end" : "middle"}">${h}h</text>`).join("")}</g>
    <polyline class="ln-ontem" points="${ontemPts}"/>
    <path class="area-hoje" d="${area}"/>
    <polyline class="ln-hoje" points="${hojePts}"/>
    <line class="xhair" x1="0" x2="0" y1="${T}" y2="${T + ih}" visibility="hidden"/>
    <circle class="dot-hoje" cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="4"/>
    <text class="end-lbl" x="${(ex + dx).toFixed(1)}" y="${(ey - 10).toFixed(1)}" text-anchor="${ancora}">Hoje ${esc(brl0.format(s.atual))}</text>
    <text class="end-lbl muted-lbl" x="${(W - R).toFixed(1)}" y="${(y(s.hOntem[24]) - 10).toFixed(1)}" text-anchor="end">Ontem ${esc(brl0.format(s.hOntem[24]))}</text>
    ${hits}
  </svg></div>`;
}

function barrasHTML(dias) {
  ui.grafico = { tipo: "barras", dias: dias.map(d => ({ t: d.t, k: d.k, v: Object.fromEntries(CH_IDS.map(c => [c, d.ch[c].fat])), total: d.tot.fat })) };
  const lista = ui.grafico.dias;
  const estreito = window.innerWidth < 560;
  const W = estreito ? 340 : 640, H = estreito ? 240 : 250, L = estreito ? 52 : 64, R = 4, T = 8, B = 26;
  const topo = Math.max(...lista.map(d => d.total), 1);
  const step = niceStep(topo), max = Math.ceil(topo / step) * step;
  const iw = W - L - R, ih = H - T - B, bw = iw / lista.length, barW = Math.min(24, bw * 0.62);
  const y = v => T + ih - (v / max) * ih;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
  const hojeK = isoDay(Date.now());
  const rot = d => (d.k === hojeK ? "Hoje" : ddmm(d.t));
  if (ui.tabelaGrafico) {
    return `<div class="table-scroll"><table class="table"><caption class="sr-only">Faturamento por canal e por dia</caption>
      <thead><tr><th>Dia</th>${CHANNELS.map(c => `<th class="num">${esc(c.nome)}</th>`).join("")}<th class="num">Total</th></tr></thead>
      <tbody>${lista.slice().reverse().map(d => `<tr><td>${esc(rot(d))}</td>${CH_IDS.map(c => `<td class="num">${brl0.format(d.v[c])}</td>`).join("")}<td class="num"><strong>${brl0.format(d.total)}</strong></td></tr>`).join("")}</tbody></table></div>`;
  }
  const cols = lista.map((d, i) => {
    const x = L + i * bw + (bw - barW) / 2;
    let base = T + ih;
    const ativos = CH_IDS.filter(c => d.v[c] > 0);
    const segs = ativos.map((c, j) => {
      const h = (d.v[c] / max) * ih, top = base - h, isTop = j === ativos.length - 1, gap = isTop ? 0 : 2;
      const hh = Math.max(0, h - gap), yy = top + gap;
      base = top;
      if (hh <= 0) return "";
      if (isTop) {
        const r = Math.min(4, hh, barW / 2);
        return `<path class="seg-${c}" d="M${x.toFixed(1)} ${(yy + hh).toFixed(1)}V${(yy + r).toFixed(1)}Q${x.toFixed(1)} ${yy.toFixed(1)} ${(x + r).toFixed(1)} ${yy.toFixed(1)}H${(x + barW - r).toFixed(1)}Q${(x + barW).toFixed(1)} ${yy.toFixed(1)} ${(x + barW).toFixed(1)} ${(yy + r).toFixed(1)}V${(yy + hh).toFixed(1)}Z"/>`;
      }
      return `<rect class="seg-${c}" x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="${barW.toFixed(1)}" height="${hh.toFixed(1)}"/>`;
    }).join("");
    const salto = lista.length <= 7 ? 1 : estreito ? 3 : 2;
    const lab = (lista.length - 1 - i) % salto === 0 ? `<text x="${(x + barW / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(rot(d))}</text>` : "";
    return `<g class="col" data-i="${i}">${segs}<rect class="hit" x="${(L + i * bw).toFixed(1)}" y="${T}" width="${bw.toFixed(1)}" height="${ih}" data-i="${i}"/></g><g class="axis">${lab}</g>`;
  }).join("");
  const total = lista.reduce((s, d) => s + d.total, 0);
  const pico = lista.reduce((a, b) => (b.total > a.total ? b : a));
  const resumo = `Faturamento de ${rot(lista[0])} a ${rot(lista[lista.length - 1])}: ${brl0.format(total)}. ` + CHANNELS.map(c => `${c.nome} ${pct.format(lista.reduce((s, d) => s + d.v[c.id], 0) / (total || 1))}`).join(", ") + `. Maior dia: ${rot(pico)}, ${brl0.format(pico.total)}.`;
  return `<div class="chart" id="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(resumo)}">
    <g class="grid">${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`).join("")}</g>
    <g class="axis">${ticks.map(v => `<text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${esc(kfmt(v))}</text>`).join("")}</g>${cols}</svg></div>`;
}

function viewGeral() {
  const dias = diasMetricas();
  const rc = recorte(dias);
  const r = rc.atual, a = r.tot, ant = rc.ant;
  const nSel = ui.periodo === "hoje" ? 0 : rc.sel.length;
  const ult14 = dias.slice(-15, -1);
  const risco = state.produtos.map(p => ({ p, s: situacao(p) })).filter(x => x.s.rank <= 2).sort((x, y) => x.s.rank - y.s.rank || cobertura(x.p) - cobertura(y.p));
  const dataLonga = cap(new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }));
  const tk = ticket(a), mp = margemPct(a);
  const kpis = [
    ["Faturamento", brl.format(a.fat), deltaHTML(a.fat, ant && ant.fat, rc.comp), sparkHTML(ult14.map(d => d.tot.fat), nSel)],
    ["Pedidos", nf.format(Math.round(a.ped)), deltaHTML(Math.round(a.ped), ant && Math.round(ant.ped), rc.comp), sparkHTML(ult14.map(d => d.tot.ped), nSel)],
    ["Ticket médio", tk === null ? "—" : brl.format(tk), deltaHTML(tk, ant && ticket(ant), rc.comp), sparkHTML(ult14.map(d => ticket(d.tot)), nSel)],
    ["Margem após custo e taxas", mp === null ? "—" : pct.format(mp), deltaHTML(mp, ant && margemPct(ant), rc.comp, true), sparkHTML(ult14.map(d => margemPct(d.tot)), nSel)]
  ];
  const tituloGraf = ui.periodo === "hoje" ? "Faturamento acumulado por hora" : "Faturamento por canal";
  const legenda = ui.periodo === "hoje"
    ? `<div class="legend"><span class="lkey"><i class="lk lk-hoje" aria-hidden="true"></i>Hoje</span><span class="lkey"><i class="lk lk-ontem" aria-hidden="true"></i>Ontem</span></div>`
    : `<div class="legend">${CHANNELS.map(c => chChip(c.id)).join("")}</div>`;
  const grafico = ui.periodo === "hoje" ? horasHTML() : barrasHTML(rc.sel);

  return `
  <div class="page-head">
    <div><h1>Visão geral</h1><p>${esc(dataLonga)}. Um estoque só, publicado em ${plural(CH_IDS.filter(c => state.canais[c].ativo).length, "canal", "canais")}.</p></div>
  </div>
  ${dockHTML()}
  ${opsHTML()}
  <section class="sales" aria-labelledby="vendas-t">
    <div class="filter-row">
      <h2 id="vendas-t">Vendas</h2>
      <div class="seg" role="group" aria-label="Período">${Object.entries(PERIODOS).map(([k, l]) => `<button type="button" data-acao="periodo" data-id="${k}" aria-pressed="${ui.periodo === k}">${l}</button>`).join("")}</div>
      <p class="filter-note">${esc(rc.rotulo)}</p>
    </div>
    <dl class="kpis">${kpis.map(([rot, val, delta, spark]) => `<div class="kpi"><dt>${esc(rot)}</dt><dd><span class="kpi-v">${val}</span>${delta}${spark}</dd></div>`).join("")}</dl>
    <div class="grid-main">
      <section class="panel" aria-labelledby="graf-t">
        <div class="panel-head">
          <div><h2 id="graf-t">${tituloGraf}</h2><p>${ui.periodo === "hoje" ? "Comparado com ontem, hora a hora" : `${esc(PERIODOS[ui.periodo])} completos, até ontem`}</p></div>
          ${legenda}
        </div>
        <div class="panel-body"><div class="chart-wrap">${grafico}
          <div class="chart-foot"><span class="chart-total">${ui.periodo === "hoje" ? `Hoje até agora: <strong>${brl0.format(a.fat)}</strong>.` : `Total no período: <strong>${brl0.format(a.fat)}</strong>.`}</span>
          <button type="button" class="btn quiet small" data-acao="tabela-grafico">${ui.tabelaGrafico ? "Ver gráfico" : "Ver tabela"}</button></div>
        </div></div>
      </section>
      <section class="panel" aria-labelledby="top-t">
        <div class="panel-head"><div><h2 id="top-t">Mais vendidos</h2><p>Unidades no período, somando kits e avulsos</p></div></div>
        <div class="panel-body">${topHTML(r)}</div>
      </section>
    </div>
    <section class="panel spaced" aria-labelledby="chd-t">
      <div class="panel-head"><div><h2 id="chd-t">Desempenho por canal</h2><p>Participação no faturamento, ticket médio e margem depois das taxas de cada canal</p></div></div>
      <div class="panel-body">${canaisTabelaHTML(r)}</div>
    </section>
  </section>
  <div class="grid-2 spaced">
    <section class="panel" aria-labelledby="risco-t">
      <div class="panel-head"><div><h2 id="risco-t">Precisam de atenção</h2><p>Pelo ritmo de vendas de todos os canais</p></div></div>
      <div class="panel-body">
        ${risco.length ? `<ul class="list">${risco.slice(0, 5).map(({ p, s }) => `
          <li><div><button type="button" class="link li-title" data-acao="abrir" data-id="${esc(p.sku)}">${esc(nomeCompleto(p))}</button>
          <div class="li-meta">${plural(disponivel(p), "unidade disponível", "unidades disponíveis")}${emTransito(p.sku) ? `, ${nf.format(emTransito(p.sku))} a caminho` : ""}</div></div>
          ${statusChip(s)}</li>`).join("")}</ul>
          <p class="note"><a href="#reposicao">Ver sugestões de reposição</a></p>` : `<p class="empty">Todos os produtos cobrem o prazo dos fornecedores.</p>`}
      </div>
    </section>
    <section class="panel" aria-labelledby="ativ-t">
      <div class="panel-head"><div><h2 id="ativ-t">Sincronizações recentes</h2><p>O que o Cais fez nos canais por você</p></div></div>
      <div class="panel-body">${feedHTML(6)}</div>
    </section>
  </div>`;
}

function irPara(dest) {
  const [tipo, arg] = String(dest).split(":");
  if (tipo === "produto") { abrirProduto(arg); return; }
  if (tipo === "pedidos") {
    ui.filtroPedidos = ["novo", "separacao", "parados", "enviado", "todos"].includes(arg) ? arg : "todos";
    if (ui.view === "pedidos") render(); else location.hash = "pedidos";
    return;
  }
  if (["estoque", "reposicao", "canais"].includes(tipo)) location.hash = tipo;
}

function dockHTML() {
  const d = state.dock;
  if (!d) return `<section class="dock"><p class="dock-empty">Simule uma venda para ver o estoque sincronizando entre os canais.</p></section>`;
  const p = prod(d.sku);
  const k = d.kit && KIT[d.kit];
  const o = state.pedidos.find(x => x.id === d.pedidoId);
  const disp = k ? kitDisp(k) : disponivel(p);
  const pubDe = c => (k ? kitPub(k, c) : publicado(p, c));
  const linhas = CHANNELS.map((c, i) => {
    const pub = pubDe(c.id);
    const origem = o && o.canal === c.id;
    let estado;
    if (!state.canais[c.id].ativo) estado = "Vendas pausadas neste canal";
    else if (!k && !p.canais[c.id]) estado = "Anúncio desativado para este produto";
    else if (pub === 0) estado = disp > 0 ? "Pausado: só resta o estoque de segurança" : k ? `Pausado: falta ${kitLimite(k).p.nome}` : "Pausado: sem estoque";
    else estado = origem ? `Venda recebida às ${hhmmss(d.t)}` : `Atualizado às ${hhmmss(Math.max(d.t + 1200 + i * 350, 0))}`;
    return `<li class="${pub === 0 ? "paused" : ""}" data-ch="${c.id}">
      <span class="dock-ch-name"><i class="dot ch-${c.id}" aria-hidden="true"></i>${esc(c.nome)}</span>
      <span class="dock-ch-qty">${nf.format(pub)}<span class="sr-only"> unidades anunciadas</span></span>
      <span class="dock-ch-state">${esc(estado)}</span></li>`;
  }).join("");
  const wires = CHANNELS.map((c, i) => {
    const y = (i + 0.5) * (100 / CHANNELS.length);
    const ativo = pubDe(c.id) > 0;
    return `<path d="M0 50 C 24 50, 20 ${y}, 44 ${y}" stroke="${ativo ? `var(--c-${c.id})` : "#4A6275"}" vector-effect="non-scaling-stroke"/>`;
  }).join("");
  return `
  <section class="dock" aria-labelledby="dock-t">
    <div class="dock-event">
      <h2 id="dock-t" class="dock-kicker">Última venda, sincronizada em todos os canais</h2>
      <div class="dock-order">
        ${o ? chChip(o.canal) : ""}
        <p class="dock-order-title">${o ? esc(descPedido(o)) : esc(k ? k.nome : nomeCompleto(p))}</p>
        ${k ? `<p class="dock-order-kit">${esc(k.itens.map(([sku, q]) => `${q}× ${nomeCompleto(prod(sku))}`).join(" + "))}</p>` : ""}
        <p class="dock-order-meta">${o ? `Pedido ${esc(o.numero)}, ${brl.format(o.total)}, ${esc(quando(o.t))}` : esc(quando(d.t))}</p>
      </div>
    </div>
    <div class="dock-core">
      <div class="dock-core-label">${k ? "Kits disponíveis para venda" : "Disponível para venda"}</div>
      <div class="dock-num" id="dock-num">${nf.format(disp)}<small>${k ? (disp === 1 ? "kit" : "kits") : "un"}</small></div>
      <div class="dock-delta">${d.antes !== d.depois ? `Eram ${nf.format(d.antes)} antes desta venda` : ""}${k ? `${d.antes !== d.depois ? ". " : ""}Limitado por ${esc(kitLimite(k).p.nome)}` : p.seguranca ? `${d.antes !== d.depois ? ". " : ""}${nf.format(p.seguranca)} de segurança` : ""}</div>
    </div>
    <div class="dock-right">
      <svg class="dock-wires" viewBox="0 0 44 100" preserveAspectRatio="none" aria-hidden="true">${wires}</svg>
      <ul class="dock-channels" aria-label="Unidades anunciadas por canal">${linhas}</ul>
    </div>
  </section>`;
}

function niceStep(v) {
  const raw = Math.max(v, 1) / 4;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p;
  return 10 * p;
}
const kfmt = v => v >= 1000 ? `R$ ${nf.format(v / 1000)} mil` : `R$ ${nf.format(v)}`;

function feedHTML(n) {
  const itens = state.atividade.slice(0, n);
  if (!itens.length) return `<p class="empty">Nenhuma sincronização ainda.</p>`;
  const novo = Date.now() - 4000;
  return `<ul class="list feed">${itens.map(a => `<li class="${a.t > novo ? "new" : ""}"><span class="ic ic-${a.tipo}">${ICON[a.tipo] || ICON.dot}</span><span>${esc(a.texto.replace(/\.\.(?!\.)/g, "."))}</span><span class="when">${esc(quando(a.t))}</span></li>`).join("")}</ul>`;
}

/* ---------- Estoque ---------- */
function viewEstoque() {
  const q = ui.busca.trim().toLowerCase();
  const todos = state.produtos.map(p => ({ p, s: situacao(p) }));
  const cont = { todos: todos.length, risco: todos.filter(x => x.s.rank <= 2 && x.s.rank >= 1).length, ruptura: todos.filter(x => x.s.rank === 0).length, ok: todos.filter(x => x.s.rank === 3).length };
  const lista = todos
    .filter(x => ui.filtroEstoque === "todos" || (ui.filtroEstoque === "risco" && x.s.rank >= 1 && x.s.rank <= 2) || (ui.filtroEstoque === "ruptura" && x.s.rank === 0) || (ui.filtroEstoque === "ok" && x.s.rank === 3))
    .filter(x => !q || nomeCompleto(x.p).toLowerCase().includes(q) || x.p.sku.toLowerCase().includes(q))
    .sort((a, b) => a.s.rank - b.s.rank || cobertura(a.p) - cobertura(b.p));
  const valor = state.produtos.reduce((s, p) => s + p.fisico * p.custo, 0);
  const filtros = [["todos", "Todos"], ["risco", "Em risco"], ["ruptura", "Sem estoque"], ["ok", "Saudáveis"]];
  const rows = lista.map(({ p, s }) => {
    const d = cobertura(p);
    const fill = Math.min(1, d / (p.prazo * 2));
    const fillCls = s.rank <= 1 ? "bad" : s.rank === 2 ? "warn" : "good";
    return `<tr class="clickable" data-acao="abrir" data-id="${esc(p.sku)}" tabindex="0">
      <td class="span"><div class="prod"><span class="thumb" aria-hidden="true">${esc(iniciais(p))}</span><div><span class="prod-name">${esc(nomeCompleto(p))}</span><span class="prod-sku">${esc(p.sku)}${p.importado ? ` <span class="tag">Importado</span>` : ""}</span></div></div></td>
      <td class="num" data-label="Físico">${nf.format(p.fisico)}</td>
      <td class="num hide-sm" data-label="Reservado">${nf.format(reservado(p.sku))}</td>
      <td class="num" data-label="Disponível"><span class="qty-strong">${nf.format(disponivel(p))}</span></td>
      <td data-label="Cobertura"><div class="cover"><div class="cover-bar"><div class="cover-fill ${fillCls}" data-w="${(fill * 100).toFixed(0)}"></div></div><small>${d === Infinity ? "Sem vendas" : `${plural(Math.floor(d), "dia", "dias")}, prazo de ${p.prazo}`}</small></div></td>
      <td data-label="Canais"><span class="chdots" aria-label="Anunciado em ${canaisPublicando(p).length} de ${CH_IDS.length} canais">${CH_IDS.map(c => `<i class="ch-${c}${publicado(p, c) > 0 ? "" : " off"}" title="${esc(CH[c].nome)}: ${publicado(p, c) > 0 ? `${publicado(p, c)} anunciadas` : "pausado"}"></i>`).join("")}</span></td>
      <td class="right">${statusChip(s)}</td>
    </tr>`;
  }).join("");
  return `
  <div class="page-head">
    <div><h1>Estoque</h1><p>${plural(state.produtos.length, "produto", "produtos")}, ${brl0.format(valor)} em mercadoria a preço de custo. Disponível é o físico menos o que já foi vendido e ainda não saiu.</p></div>
    <div class="btn-row"><button type="button" class="btn quiet" data-acao="importar">Importar CSV</button><button type="button" class="btn quiet" data-acao="exportar-estoque">Exportar CSV</button></div>
  </div>
  <section class="panel">
    <div class="toolbar">
      <div class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <label class="sr-only" for="busca">Buscar produto</label>
        <input id="busca" type="search" placeholder="Buscar por nome ou SKU" value="${esc(ui.busca)}" autocomplete="off"></div>
      <div class="seg" role="group" aria-label="Filtrar por situação">${filtros.map(([k, l]) => `<button type="button" data-filtro="${k}" aria-pressed="${ui.filtroEstoque === k}">${l} <span class="n">${cont[k]}</span></button>`).join("")}</div>
    </div>
    ${rows ? `<div class="table-scroll"><table class="table table-cards">
      <thead><tr><th>Produto</th><th class="num">Físico</th><th class="num hide-sm">Reservado</th><th class="num">Disponível</th><th>Cobertura</th><th>Canais</th><th>Situação</th></tr></thead>
      <tbody>${rows}</tbody></table></div>` : `<p class="empty">Nenhum produto encontrado. Confira a busca ou o filtro.</p>`}
  </section>
  ${kitsHTML(q)}`;
}
function kitsHTML(q) {
  const lista = KITS.filter(k => !q || k.nome.toLowerCase().includes(q) || k.id.toLowerCase().includes(q) || k.itens.some(([sku]) => nomeCompleto(prod(sku)).toLowerCase().includes(q) || sku.toLowerCase().includes(q)));
  if (!lista.length) return "";
  const rows = lista.map(k => {
    const lim = kitLimite(k), disp = kitDisp(k);
    const s = disp <= 0 ? situacao(lim.p).rank === 0 ? situacao(lim.p) : { cls: "st-bad", icon: ICON.bad, label: "Sem kits" } : situacao(lim.p);
    return `<tr>
      <td class="span"><div class="prod"><span class="thumb kit-thumb" aria-hidden="true">Kit</span><div><span class="prod-name">${esc(k.nome)}</span><span class="prod-sku">${esc(k.id)}</span></div></div></td>
      <td class="span" data-label="Componentes"><ul class="kit-comp">${kitComp(k).map(({ p, q }) => `<li><button type="button" class="link" data-acao="abrir" data-id="${esc(p.sku)}">${q}× ${esc(nomeCompleto(p))}</button> <span class="muted">${nf.format(disponivel(p))} disp.</span>${p === lim.p ? ` <span class="tag tag-lim">Limita o kit</span>` : ""}</li>`).join("")}</ul></td>
      <td class="num" data-label="Kits disponíveis"><span class="qty-strong">${nf.format(disp)}</span></td>
      <td data-label="Canais"><span class="chdots" aria-label="Anunciado em ${CH_IDS.filter(c => kitPub(k, c) > 0).length} de ${CH_IDS.length} canais">${CH_IDS.map(c => `<i class="ch-${c}${kitPub(k, c) > 0 ? "" : " off"}" title="${esc(CH[c].nome)}: ${kitPub(k, c) > 0 ? `${kitPub(k, c)} anunciados` : "pausado"}"></i>`).join("")}</span></td>
      <td class="right">${statusChip(s)}</td>
    </tr>`;
  }).join("");
  return `<section class="panel spaced" aria-labelledby="kits-t">
    <div class="panel-head"><div><h2 id="kits-t">Kits</h2><p>Um anúncio que consome vários produtos. O kit disponível é o mínimo entre os componentes, e cada venda reserva todos eles.</p></div></div>
    <div class="table-scroll"><table class="table table-cards">
      <thead><tr><th>Kit</th><th>Componentes</th><th class="num">Kits disponíveis</th><th>Canais</th><th>Situação</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
  </section>`;
}
const iniciais = p => (p.nome.split(/\s+/).filter(w => w.length > 2).slice(0, 2).map(w => w[0]).join("") || p.sku.slice(0, 2)).toUpperCase();

/* ---------- Drawer do produto ---------- */
function abrirProduto(sku) {
  if (!prod(sku)) return;
  ui.drawerSku = sku;
  renderDrawer();
  const d = $("#drawer");
  if (!d.open) d.showModal();
  $("#drawer [data-acao='fechar']").focus();
}
function variacoesHTML(p) {
  const irmaos = state.produtos.filter(x => x.nome === p.nome);
  const kits = kitsCom(p.sku);
  let h = "";
  if (irmaos.length > 1) h += `<h3>Variações do anúncio</h3>
    <p class="note">Um anúncio por canal, com uma variação para cada SKU. Cada variação tem estoque próprio.</p>
    <ul class="var-list">${irmaos.map(x => `<li>${x.sku === p.sku ? `<span class="var-chip on" aria-current="true">${esc(x.variacao)}<small>${nf.format(disponivel(x))} disp.</small></span>` : `<button type="button" class="var-chip" data-acao="abrir" data-id="${esc(x.sku)}">${esc(x.variacao)}<small>${nf.format(disponivel(x))} disp.</small></button>`}</li>`).join("")}</ul>`;
  if (kits.length) h += `<h3>Usado em kits</h3><ul class="list">${kits.map(k => {
    const q = k.itens.find(([s]) => s === p.sku)[1];
    const limita = kitLimite(k).p.sku === p.sku;
    return `<li><div><span class="li-title">${esc(k.nome)}</span><div class="li-meta">${q} por kit. ${plural(kitDisp(k), "kit disponível", "kits disponíveis")}</div></div>${limita ? `<span class="tag tag-lim">Limita o kit</span>` : ""}</li>`;
  }).join("")}</ul>`;
  return h;
}
function renderDrawer() {
  const p = prod(ui.drawerSku);
  if (!p) return;
  const s = situacao(p);
  const d = cobertura(p);
  const maxGiro = Math.max(...CH_IDS.map(c => p.giro[c])) || 1;
  $("#drawer-body").innerHTML = `
    <div class="drawer-head">
      <div><h2 id="drawer-title">${esc(nomeCompleto(p))}</h2><p>${esc(p.sku)}. Fornecedor: ${esc(p.fornecedor)}, entrega em ${p.prazo} dias.</p></div>
      <button type="button" class="icon-btn" data-acao="fechar" aria-label="Fechar">${ICON.close}</button>
    </div>
    <p>${statusChip(s)}</p>
    <dl class="facts">
      <div><dt>Físico</dt><dd>${nf.format(p.fisico)}</dd></div>
      <div><dt>Reservado</dt><dd>${nf.format(reservado(p.sku))}</dd></div>
      <div><dt>Disponível</dt><dd>${nf.format(disponivel(p))}</dd></div>
      <div><dt>Cobertura</dt><dd>${d === Infinity ? "—" : `${nf.format(Math.floor(d))} d`}</dd></div>
    </dl>
    ${variacoesHTML(p)}
    <h3>Anúncios por canal</h3>
    <div class="table-scroll"><table class="table">
      <thead><tr><th>Canal</th><th class="num">Anunciado</th><th class="num">Preço</th><th class="num">Lucro/un.</th><th><span class="sr-only">Ativo</span></th></tr></thead>
      <tbody>${CHANNELS.map(c => {
        const preco = precoCanal(p, c.id);
        const lucro = preco * (1 - c.taxa) - p.custo;
        const canalOff = !state.canais[c.id].ativo;
        return `<tr><td>${chChip(c.id)}</td><td class="num">${canalOff ? "Canal pausado" : nf.format(publicado(p, c.id))}</td><td class="num">${brl.format(preco)}</td>
          <td class="num">${brl.format(lucro)}<br><small class="muted">taxa ${pct.format(c.taxa)}</small></td>
          <td><label class="switch"><input type="checkbox" data-acao="anuncio" data-id="${c.id}" ${p.canais[c.id] ? "checked" : ""}><span class="track"></span><span class="sr-only">Anunciar no ${esc(c.nome)}</span></label></td></tr>`;
      }).join("")}</tbody></table></div>
    <h3>Estoque de segurança</h3>
    <div class="inline-field">
      <label class="sr-only" for="seg-qtd">Estoque de segurança</label>
      <input id="seg-qtd" class="qty-input" type="number" min="0" step="1" inputmode="numeric" value="${p.seguranca}">
      <button type="button" class="btn quiet small" data-acao="salvar-seg">Salvar</button>
    </div>
    <p class="note">Unidades que ficam fora dos anúncios. Protegem contra venda dupla enquanto os canais sincronizam.</p>
    <h3>Vendas por dia, média de 14 dias</h3>
    <ul class="list">${CHANNELS.map(c => `<li><div>${chChip(c.id)}<div class="cover-bar"><div class="cover-fill" data-w="${(p.giro[c.id] / maxGiro * 100).toFixed(0)}" data-c="${c.id}"></div></div></div><span>${nf.format(p.giro[c.id])} un.</span></li>`).join("")}</ul>
    <h3>Ações</h3>
    <div class="btn-row"><button type="button" class="btn primary" data-acao="entrada">Registrar entrada</button></div>`;
  pos($("#drawer-body"));
}

/* ---------- Pedidos ---------- */
function viewPedidos() {
  const grupos = { novo: "Para separar", separacao: "Em separação", parados: "Parados há 24 h", enviado: "Enviados", todos: "Todos" };
  const agora = Date.now();
  const passa = k => o => k === "todos" || (k === "parados" ? ABERTOS.has(o.status) && agora - o.t > DAY : o.status === k);
  const cont = k => state.pedidos.filter(passa(k)).length;
  if (!grupos[ui.filtroPedidos]) ui.filtroPedidos = "novo";
  const lista = state.pedidos.filter(passa(ui.filtroPedidos)).slice(0, 150);
  const stCls = { novo: "st-neutral", separacao: "st-warn", enviado: "st-good", cancelado: "st-bad" };
  const stLbl = { novo: "Para separar", separacao: "Em separação", enviado: "Enviado", cancelado: "Cancelado" };
  const stIco = { novo: ICON.dot, separacao: ICON.warn, enviado: ICON.good, cancelado: ICON.bad };
  const rows = lista.map(o => {
    const i = o.itens[0], p = prod(i.sku);
    let acoes = "";
    if (o.status === "novo") acoes = `<button type="button" class="btn quiet small" data-acao="separar" data-id="${o.id}">Separar</button>`;
    if (o.status === "separacao") acoes = `<button type="button" class="btn primary small" data-acao="enviar" data-id="${o.id}">Marcar como enviado</button>`;
    if (ABERTOS.has(o.status)) acoes += ` <button type="button" class="btn quiet small" data-acao="cancelar" data-id="${o.id}">Cancelar</button>`;
    return `<tr>
      <td class="span"><div>${chChip(o.canal)}</div><span class="prod-sku">${esc(o.numero)}</span></td>
      <td class="span">${o.kit ? `<span class="prod-name">${esc(descPedido(o))} <span class="tag">Kit</span></span><span class="prod-sku">${esc(o.itens.map(x => `${x.qtd}× ${prod(x.sku).nome}`).join(" + "))}</span>` : `<span class="prod-name">${i.qtd}× ${esc(nomeCompleto(p))}</span><span class="prod-sku">${esc(p.sku)}</span>`}</td>
      <td class="num" data-label="Total">${brl.format(o.total)}</td>
      <td data-label="Recebido">${esc(quando(o.t))}</td>
      <td class="right"><span class="status ${stCls[o.status]}">${stIco[o.status]}${stLbl[o.status]}</span></td>
      <td class="span right">${acoes}</td>
    </tr>`;
  }).join("");
  const novos = cont("novo");
  return `
  <div class="page-head">
    <div><h1>Pedidos</h1><p>Pedidos de todos os canais numa fila só. Ao marcar como enviado, o Cais dá baixa no estoque físico.</p></div>
    <div class="btn-row"><button type="button" class="btn quiet" data-acao="exportar-pedidos">Exportar CSV</button>${novos ? `<button type="button" class="btn primary" data-acao="separar-todos">Separar todos (${novos})</button>` : ""}</div>
  </div>
  <section class="panel">
    <div class="toolbar"><div class="seg" role="group" aria-label="Filtrar pedidos">${Object.entries(grupos).map(([k, l]) => `<button type="button" data-pfiltro="${k}" aria-pressed="${ui.filtroPedidos === k}">${l} <span class="n">${cont(k)}</span></button>`).join("")}</div></div>
    ${rows ? `<div class="table-scroll"><table class="table table-cards">
      <thead><tr><th>Pedido</th><th>Itens</th><th class="num">Total</th><th>Recebido</th><th>Situação</th><th><span class="sr-only">Ações</span></th></tr></thead>
      <tbody>${rows}</tbody></table></div>` : `<p class="empty">${ui.filtroPedidos === "novo" ? "Nenhum pedido esperando separação. Use Simular venda para gerar um." : ui.filtroPedidos === "parados" ? "Nenhum pedido parado. Tudo que entrou está andando dentro de 24 h." : "Nenhum pedido neste filtro."}</p>`}
  </section>`;
}

/* ---------- Reposição ---------- */
function viewReposicao() {
  const sugeridos = state.produtos.filter(precisaRepor).sort((a, b) => cobertura(a) - cobertura(b));
  sugeridos.forEach(p => { if (ui.qtdCompra[p.sku] === undefined) ui.qtdCompra[p.sku] = sugestaoCompra(p); });
  for (const sku of [...ui.selecao]) if (!sugeridos.some(p => p.sku === sku)) ui.selecao.delete(sku);
  const sel = sugeridos.filter(p => ui.selecao.has(p.sku) && ui.qtdCompra[p.sku] > 0);
  const totalSel = sel.reduce((s, p) => s + ui.qtdCompra[p.sku] * p.custo, 0);
  const rows = sugeridos.map(p => {
    const s = situacao(p);
    return `<tr>
      <td><input type="checkbox" class="check" id="sel-${esc(p.sku)}" data-acao="selecionar" data-id="${esc(p.sku)}" ${ui.selecao.has(p.sku) ? "checked" : ""} aria-label="Incluir ${esc(nomeCompleto(p))} no pedido"></td>
      <td class="span"><button type="button" class="link prod-name" data-acao="abrir" data-id="${esc(p.sku)}">${esc(nomeCompleto(p))}</button><span class="prod-sku">${esc(p.fornecedor)}, entrega em ${p.prazo} dias</span></td>
      <td class="num" data-label="Disponível">${nf.format(disponivel(p))}</td>
      <td class="num" data-label="A caminho">${nf.format(emTransito(p.sku))}</td>
      <td data-label="Situação">${statusChip(s)}</td>
      <td class="num" data-label="Comprar"><label class="sr-only" for="qtd-${esc(p.sku)}">Quantidade a comprar</label><input class="qty-input" id="qtd-${esc(p.sku)}" type="number" min="0" step="1" inputmode="numeric" data-acao="qtd" data-id="${esc(p.sku)}" value="${ui.qtdCompra[p.sku]}"></td>
      <td class="num" data-label="Custo">${brl0.format(ui.qtdCompra[p.sku] * p.custo)}</td>
    </tr>`;
  }).join("");
  const compras = state.compras.slice(0, 12).map(c => {
    const itens = c.itens.reduce((s, i) => s + i.qtd, 0);
    const total = c.itens.reduce((s, i) => s + i.qtd * i.custo, 0);
    const atraso = c.status === "aberto" && c.previsao < startOfDay(Date.now());
    return `<tr>
      <td class="span"><span class="prod-name">${esc(c.numero)}</span><span class="prod-sku">${esc(c.fornecedor)}</span></td>
      <td class="num" data-label="Itens">${plural(itens, "unidade", "unidades")}</td>
      <td class="num" data-label="Total">${brl0.format(total)}</td>
      <td data-label="${c.status === "aberto" ? "Previsão" : "Recebido"}">${c.status === "aberto" ? `${esc(ddmm(c.previsao))}${atraso ? " (atrasado)" : ""}` : esc(ddmm(c.recebido || c.previsao))}</td>
      <td class="right">${c.status === "aberto" ? `<span class="status st-warn">${ICON.envio}A caminho</span>` : `<span class="status st-good">${ICON.good}Recebido</span>`}</td>
      <td class="span right">${c.status === "aberto" ? `<button type="button" class="btn quiet small" data-acao="receber" data-id="${c.id}">Receber mercadoria</button>` : ""}</td>
    </tr>`;
  }).join("");
  return `
  <div class="page-head">
    <div><h1>Reposição</h1><p>Sugestões pelo ritmo de venda somado dos canais e pelo prazo de cada fornecedor. A quantidade cobre 30 dias depois da chegada, descontando o que já está a caminho.</p></div>
  </div>
  <section class="panel" aria-labelledby="sug-t">
    <div class="panel-head"><div><h2 id="sug-t">Comprar agora</h2><p>${sugeridos.length ? plural(sugeridos.length, "produto acaba", "produtos acabam") + " antes ou logo depois da próxima entrega" : ""}</p></div></div>
    ${rows ? `<div class="table-scroll"><table class="table table-cards">
      <thead><tr><th><span class="sr-only">Selecionar</span></th><th>Produto</th><th class="num">Disponível</th><th class="num">A caminho</th><th>Situação</th><th class="num">Comprar</th><th class="num">Custo</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
      <div class="po-actions"><span class="po-sum">${sel.length ? `${plural(sel.length, "produto selecionado", "produtos selecionados")}: <strong>${brl0.format(totalSel)}</strong>` : "Selecione os produtos para gerar o pedido de compra."}</span>
      <button type="button" class="btn primary" data-acao="gerar-pc" ${sel.length ? "" : "disabled"}>Gerar pedido de compra</button></div>`
      : `<p class="empty">Nada para repor agora. O estoque atual e o que está a caminho cobrem o prazo dos fornecedores.</p>`}
  </section>
  <section class="panel spaced" aria-labelledby="pc-t">
    <div class="panel-head"><div><h2 id="pc-t">Pedidos de compra</h2><p>Ao receber a mercadoria, o estoque e os anúncios são atualizados na hora.</p></div></div>
    ${compras ? `<div class="table-scroll"><table class="table table-cards"><thead><tr><th>Pedido</th><th class="num">Itens</th><th class="num">Total</th><th>Data</th><th>Situação</th><th><span class="sr-only">Ações</span></th></tr></thead><tbody>${compras}</tbody></table></div>` : `<p class="empty">Nenhum pedido de compra.</p>`}
  </section>`;
}

/* ---------- Canais ---------- */
function viewCanais() {
  const dias = serie14();
  const cards = CHANNELS.map(c => {
    const st = state.canais[c.id];
    const ativos = state.produtos.filter(p => publicado(p, c.id) > 0).length;
    const pausados = state.produtos.length - ativos;
    const fat = dias.reduce((s, d) => s + d.v[c.id], 0);
    return `<section class="panel ch-card" aria-labelledby="ch-${c.id}">
      <div class="ch-card-head">
        <span class="channel ch-${c.id}" id="ch-${c.id}"><i aria-hidden="true"></i>${esc(c.nome)}</span>
        ${st.ativo ? `<span class="status st-good">${ICON.good}Conectado</span>` : `<span class="status st-bad">${ICON.pausa}Vendas pausadas</span>`}
      </div>
      <dl class="ch-stats">
        <div><dt>Anúncios ativos</dt><dd>${ativos}</dd></div>
        <div><dt>Pausados</dt><dd>${pausados}</dd></div>
        <div><dt>Vendas em 14 dias</dt><dd>${brl0.format(fat)}</dd></div>
      </dl>
      <div class="ch-card-foot">
        <span>Taxa média de ${pct.format(c.taxa)}. Última sincronização às ${esc(hhmmss(st.sync))}.</span>
        <span class="btn-row">
          <button type="button" class="btn quiet small" data-acao="sync" data-id="${c.id}" ${st.ativo ? "" : "disabled"}>Sincronizar agora</button>
          <label class="switch"><input type="checkbox" data-acao="canal" data-id="${c.id}" ${st.ativo ? "checked" : ""}><span class="track"></span>Vender neste canal</label>
        </span>
      </div>
    </section>`;
  }).join("");
  return `
  <div class="page-head">
    <div><h1>Canais</h1><p>Cada venda em um canal atualiza os outros em segundos. Pausar um canal tira todos os anúncios dele do ar sem mexer no estoque.</p></div>
  </div>
  <div class="ch-grid">${cards}</div>
  <section class="panel soon" aria-labelledby="int-t">
    <div><h2 id="int-t">Conectar mais canais</h2><p class="muted">Conectar outro canal leva poucos minutos e não muda o estoque. Os anúncios são vinculados pelo SKU.</p></div>
    <ul class="int-list">
      ${ALL_CHANNELS.filter(c => c.extra && !state.canais[c.id]).map(c => `<li class="int-item"><span class="channel ch-${c.id}"><i aria-hidden="true"></i>${esc(c.nome)}</span><button type="button" class="btn quiet small" data-acao="conectar" data-id="${c.id}">Conectar</button></li>`).join("")}
      ${["Americanas", "Casas Bahia", "Bling (ERP)"].map(n => `<li class="int-item soon-item"><span>${esc(n)}</span><span class="muted">Em breve</span></li>`).join("")}
    </ul>
  </section>`;
}

/* ---------- pós-render: larguras, animação, gráfico ---------- */
function pos(root = $("#view")) {
  $$("[data-w]", root).forEach(el => { el.style.width = el.dataset.w + "%"; if (el.dataset.c) el.style.background = `var(--c-${el.dataset.c})`; });
  if (ui.animar && ui.view === "visao-geral") {
    ui.animar = false;
    const lis = $$(".dock-channels li", root);
    const origem = state.pedidos.find(o => state.dock && o.id === state.dock.pedidoId);
    const ordem = lis.slice().sort((a, b) => (b.dataset.ch === (origem && origem.canal)) - (a.dataset.ch === (origem && origem.canal)));
    const passo = reduceMotion() ? 0 : 260;
    ordem.forEach((li, i) => setTimeout(() => { li.classList.add("flash"); setTimeout(() => li.classList.remove("flash"), 900); }, i * passo));
  } else ui.animar = false;
  bindChart();
}

const tip = $("#tooltip");
function bindChart() {
  const chart = $("#chart");
  if (!chart || !ui.grafico) return;
  const g = ui.grafico;
  const linha = (key, nome, valor) => `<div class="tt-row">${key}<strong>${esc(valor)}</strong></div>`.replace("%N%", esc(nome));
  const conteudo = i => {
    if (g.tipo === "horas") {
      const h = i, s = g.s;
      const hoje = h <= Math.ceil(s.agoraH) ? brl0.format(s.hHoje[Math.min(h, 24)]) : "Ainda não chegou";
      return `<strong>Até ${h}h</strong>` +
        linha('<span class="lkey"><i class="lk lk-hoje" aria-hidden="true"></i>%N%</span>', "Hoje", hoje) +
        linha('<span class="lkey"><i class="lk lk-ontem" aria-hidden="true"></i>%N%</span>', "Ontem", brl0.format(s.hOntem[h]));
    }
    const d = g.dias[i];
    return `<strong>${d.k === isoDay(Date.now()) ? "Hoje" : esc(cap(new Date(d.t).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })))}</strong>` +
      CHANNELS.slice().reverse().map(c => `<div class="tt-row">${chChip(c.id)}<span>${brl0.format(d.v[c.id])}</span></div>`).join("") +
      `<div class="tt-row tt-total"><span>Total</span><span>${brl0.format(d.total)}</span></div>`;
  };
  const xh = $(".xhair", chart);
  const show = (el, x, y) => {
    const i = +el.dataset.i;
    tip.innerHTML = conteudo(i);
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let left = x + 14, top = y - r.height / 2;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
    top = Math.max(8, Math.min(top, window.innerHeight - r.height - 8));
    tip.style.left = left + "px"; tip.style.top = top + "px";
    if (xh) { const cx = +el.getAttribute("x") + +el.getAttribute("width") / 2; xh.setAttribute("x1", cx); xh.setAttribute("x2", cx); xh.setAttribute("visibility", "visible"); }
    else $$(".col", chart).forEach(c => c.classList.toggle("dim", c.dataset.i !== String(i)));
  };
  const hide = () => { tip.hidden = true; if (xh) xh.setAttribute("visibility", "hidden"); $$(".col", chart).forEach(c => c.classList.remove("dim")); };
  $$(".hit", chart).forEach(h => {
    h.addEventListener("pointermove", e => show(h, e.clientX, e.clientY));
    h.addEventListener("pointerdown", e => show(h, e.clientX, e.clientY));
  });
  chart.addEventListener("pointerleave", hide);
}
window.addEventListener("scroll", () => { tip.hidden = true; }, { passive: true });
let largura = window.innerWidth < 560, resizeT;
window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => { const n = window.innerWidth < 560; if (n !== largura) { largura = n; render(); } }, 150); });

/* =========================================================
   Eventos (delegação)
   ========================================================= */
document.addEventListener("click", e => {
  const el = e.target.closest("[data-acao], [data-filtro], [data-pfiltro], [data-close], [data-reset]");
  if (!el) return;
  if (el.hasAttribute("data-filtro")) { ui.filtroEstoque = el.dataset.filtro; render(); return; }
  if (el.hasAttribute("data-pfiltro")) { ui.filtroPedidos = el.dataset.pfiltro; render(); return; }
  if (el.hasAttribute("data-close")) { el.closest("dialog").close(); return; }
  if (el.hasAttribute("data-reset")) { $("#dlg-reset").showModal(); return; }
  const id = el.dataset.id;
  switch (el.dataset.acao) {
    case "abrir": abrirProduto(id); break;
    case "tour": tourIniciar(); break;
    case "periodo": if (PERIODOS[id]) { ui.periodo = id; render(); } break;
    case "ir": irPara(id); break;
    case "conectar": conectarAbrir(id); break;
    case "alertas": alertasAbrir($("#alert-panel").hidden); break;
    case "alerta-ir": alertaIr(id); break;
    case "importar": abrirImportacao(); break;
    case "modelo-csv": baixarModelo(); break;
    case "exportar-estoque": exportarEstoque(); break;
    case "exportar-pedidos": exportarPedidos(); break;
    case "fechar": $("#drawer").close(); break;
    case "tabela-grafico": ui.tabelaGrafico = !ui.tabelaGrafico; render(); break;
    case "separar": mudarPedido(id, "separar"); break;
    case "enviar": mudarPedido(id, "enviar"); break;
    case "cancelar": mudarPedido(id, "cancelar"); break;
    case "separar-todos": separarTodos(); break;
    case "receber": receberCompra(id); break;
    case "sync": sincronizarCanal(id); break;
    case "salvar-seg": {
      const p = prod(ui.drawerSku), v = parseInt($("#seg-qtd").value, 10);
      if (!(v >= 0 && v <= 100000)) { toast("Informe um número inteiro de 0 em diante."); return; }
      p.seguranca = v; save(); render(); toast(`Estoque de segurança de ${p.nome} ajustado para ${v} un.`);
      break;
    }
    case "entrada": {
      const p = prod(ui.drawerSku);
      $("#entrada-produto").textContent = nomeCompleto(p);
      $("#entrada-qtd").value = ""; $("#entrada-erro").textContent = "";
      $("#dlg-entrada").showModal(); $("#entrada-qtd").focus();
      break;
    }
    case "gerar-pc": {
      const itens = state.produtos.filter(p => ui.selecao.has(p.sku) && ui.qtdCompra[p.sku] > 0).map(p => ({ p, qtd: ui.qtdCompra[p.sku] }));
      if (!itens.length) return;
      const criados = gerarCompras(itens);
      ui.selecao.clear(); itens.forEach(({ p }) => { delete ui.qtdCompra[p.sku]; });
      save(); render();
      toast(criados.length === 1 ? `Pedido de compra ${criados[0].numero} enviado para ${criados[0].fornecedor}` : `${criados.length} pedidos de compra gerados, um por fornecedor`);
      break;
    }
  }
});

document.addEventListener("change", e => {
  const el = e.target;
  if (!el.dataset || !el.dataset.acao) return;
  const id = el.dataset.id;
  if (el.dataset.acao === "selecionar") { el.checked ? ui.selecao.add(id) : ui.selecao.delete(id); render(); }
  else if (el.dataset.acao === "qtd") { const v = parseInt(el.value, 10); ui.qtdCompra[id] = v >= 0 && v <= 100000 ? v : 0; render(); }
  else if (el.dataset.acao === "canal") alternarCanal(id, el.checked);
  else if (el.dataset.acao === "anuncio") {
    const p = prod(ui.drawerSku);
    p.canais[id] = el.checked;
    log(el.checked ? "sync" : "pausa", `${nomeCompleto(p)} ${el.checked ? "voltou a ser anunciado" : "deixou de ser anunciado"} no ${CH[id].nome}.`);
    save(); render(); toast(`${p.nome}: anúncio no ${CH[id].nome} ${el.checked ? "ativado" : "desativado"}`);
  }
});

document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches("tr.clickable")) { e.preventDefault(); abrirProduto(e.target.dataset.id); }
});

document.addEventListener("input", e => {
  if (e.target.id !== "busca") return;
  ui.busca = e.target.value;
  const pos = e.target.selectionStart;
  render();
  const b = $("#busca"); b.focus(); try { b.setSelectionRange(pos, pos); } catch (err) { /* type=search */ }
});

$("#sim-btn").addEventListener("click", simularVenda);

let liveTimer = null;
$("#live-btn").addEventListener("click", () => {
  const on = $("#live-btn").getAttribute("aria-pressed") !== "true";
  $("#live-btn").setAttribute("aria-pressed", String(on));
  clearInterval(liveTimer);
  if (on) { simularVenda(); liveTimer = setInterval(() => { if (!document.hidden) simularVenda(); }, 7000); toast("Vendas ao vivo ligadas: uma venda simulada a cada 7 segundos"); }
  else toast("Vendas ao vivo desligadas");
});

$("#dlg-entrada form").addEventListener("submit", e => {
  e.preventDefault();
  const v = parseInt($("#entrada-qtd").value, 10);
  if (!(v > 0 && v <= 100000)) { $("#entrada-erro").textContent = "Informe uma quantidade inteira maior que zero."; $("#entrada-qtd").focus(); return; }
  const p = prod(ui.drawerSku);
  entradaEstoque(p.sku, v, "Entrada manual");
  $("#dlg-entrada").close();
  save(); render();
  toast(`Entrada registrada: +${v} un. de ${p.nome}. Anúncios atualizados.`);
});

const dr = $("#dlg-reset");
dr.addEventListener("close", () => {
  if (dr.returnValue === "ok") {
    state = seed(); atualizarCanais(); ui.selecao.clear(); ui.qtdCompra = {}; ui.busca = "";
    if ($("#drawer").open) $("#drawer").close();
    save(); render(); toast("Dados de exemplo restaurados");
  }
  dr.returnValue = "";
});

$("#drawer").addEventListener("click", e => { if (e.target === $("#drawer")) $("#drawer").close(); });
$("#drawer").addEventListener("close", () => { ui.drawerSku = null; });

let toastT;
function toast(msg) {
  if (tourAtivo()) return; // o cartão do tour já explica o que aconteceu
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 3200);
}

/* =========================================================
   CSV: exportar relatórios e importar produtos (tudo no navegador)
   ========================================================= */
// Planilhas executam células que começam com = + - @: prefixa com apóstrofo.
const celula = v => {
  let t = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
  return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
const dec = (v, casas = 2) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: false });
function baixarCSV(nome, linhas) {
  const txt = "﻿" + linhas.map(l => l.map(celula).join(";")).join("\r\n") + "\r\n";
  const url = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = nome; a.hidden = true;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportarEstoque() {
  const linhas = [["SKU", "Produto", "Variação", "Categoria", "Fornecedor", "Físico", "Reservado", "Disponível", "Segurança", "Cobertura (dias)", "Situação", "Custo", "Preço", "Valor em estoque (custo)"]];
  state.produtos.forEach(p => {
    const d = cobertura(p);
    linhas.push([p.sku, p.nome, p.variacao, p.categoria, p.fornecedor, p.fisico, reservado(p.sku), disponivel(p), p.seguranca, d === Infinity ? "" : Math.floor(d), situacao(p).label, dec(p.custo), dec(p.preco), dec(p.fisico * p.custo)]);
  });
  baixarCSV(`cais-estoque-${isoDay(Date.now())}.csv`, linhas);
  toast(`Relatório de estoque exportado: ${plural(state.produtos.length, "produto", "produtos")}`);
}
function exportarPedidos() {
  const st = { novo: "Para separar", separacao: "Em separação", enviado: "Enviado", cancelado: "Cancelado" };
  const linhas = [["Canal", "Pedido", "Data", "Hora", "Itens", "SKUs", "Unidades", "Total", "Situação"]];
  state.pedidos.forEach(o => linhas.push([CH[o.canal].nome, o.numero, new Date(o.t).toLocaleDateString("pt-BR"), hhmm(o.t), descPedido(o), o.itens.map(i => i.sku).join(" + "), o.itens.reduce((s, i) => s + i.qtd, 0), dec(o.total), st[o.status]]));
  baixarCSV(`cais-pedidos-${isoDay(Date.now())}.csv`, linhas);
  toast(`Relatório de pedidos exportado: ${plural(state.pedidos.length, "pedido", "pedidos")}`);
}
function baixarModelo() {
  baixarCSV("cais-modelo-produtos.csv", [
    ["sku", "nome", "variacao", "categoria", "custo", "preco", "fisico", "seguranca", "prazo", "fornecedor"],
    ["FON-BT-PRT", "", "", "", "", "", "180", "5", "", ""],
    ["LAN-USB-RGB", "Lanterna recarregável", "USB-C", "Casa", "18,50", "59,90", "120", "5", "12", "Luz & Cia Atacado"]
  ]);
}

// Leitor de CSV com aspas; detecta ; , ou tab pela primeira linha.
function lerCSV(texto) {
  const primeira = texto.split(/\r?\n/, 1)[0];
  const sep = [";", "\t", ","].map(c => [c, primeira.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const linhas = []; let linha = [], campo = "", aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (aspas) {
      if (ch === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else aspas = false; }
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) { linha.push(campo); campo = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo); linhas.push(linha); linha = []; campo = "";
    } else campo += ch;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas.filter(l => l.some(c => c.trim()));
}
const chave = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z ]/g, "").trim();
const COLUNAS = {
  sku: ["sku", "codigo"], nome: ["nome", "produto"], variacao: ["variacao"], categoria: ["categoria"],
  custo: ["custo", "preco de custo"], preco: ["preco", "preco de venda"], fisico: ["fisico", "estoque", "quantidade", "estoque fisico"],
  seguranca: ["seguranca", "estoque de seguranca"], prazo: ["prazo", "prazo do fornecedor"], fornecedor: ["fornecedor"]
};
// Aceita 1.234,56 e 1234.56
function numeroBR(t) {
  let v = String(t).trim().replace(/^r\$\s*/i, "");
  if (!v) return null;
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(v)) return NaN;
  return Number(v);
}

const importacao = { novos: [], atualizados: [], erros: [] };
function analisarCSV(texto) {
  const res = { novos: [], atualizados: [], erros: [] };
  const linhas = lerCSV(texto);
  if (!linhas.length) { res.erros.push("O arquivo está vazio. Use o modelo para ver o formato."); return res; }
  const cab = linhas[0].map(chave);
  const col = {};
  for (const [k, nomes] of Object.entries(COLUNAS)) { const i = cab.findIndex(c => nomes.includes(c)); if (i >= 0) col[k] = i; }
  if (col.sku === undefined) { res.erros.push("Falta a coluna sku na primeira linha. Use o modelo para ver o formato."); return res; }
  if (linhas.length > 501) { res.erros.push("O arquivo tem mais de 500 produtos. Divida em arquivos menores."); return res; }
  const vistos = new Set();
  const total = state.produtos.length;
  linhas.slice(1).forEach((l, i) => {
    const n = i + 2;
    const v = k => (col[k] === undefined ? "" : String(l[col[k]] ?? "").trim());
    const sku = v("sku").toUpperCase();
    if (!SKU_OK.test(sku)) { res.erros.push(`Linha ${n}: SKU inválido. Use de 2 a 20 letras, números ou hífens.`); return; }
    if (vistos.has(sku)) { res.erros.push(`Linha ${n}: SKU ${sku} repetido no arquivo. Mantenha uma linha por SKU.`); return; }
    vistos.add(sku);
    const inteiro = (k, max) => { const x = numeroBR(v(k)); return x === null ? null : Number.isInteger(x) && x <= max ? x : NaN; };
    const fisico = inteiro("fisico", 1e6), seguranca = inteiro("seguranca", 1e5), prazo = inteiro("prazo", 365);
    if (Number.isNaN(fisico)) { res.erros.push(`Linha ${n}: físico inválido. Use um número inteiro, como 120.`); return; }
    if (Number.isNaN(seguranca)) { res.erros.push(`Linha ${n}: segurança inválida. Use um número inteiro, como 5.`); return; }
    const existe = prod(sku);
    if (existe) {
      if (fisico === null && seguranca === null) { res.erros.push(`Linha ${n}: ${sku} já existe. Informe físico ou segurança para atualizar.`); return; }
      res.atualizados.push({ sku, nome: nomeCompleto(existe), fisico, seguranca });
      return;
    }
    const nome = v("nome"), custo = numeroBR(v("custo")), preco = numeroBR(v("preco"));
    if (!nome) { res.erros.push(`Linha ${n}: falta o nome do produto novo ${sku}.`); return; }
    if (nome.length > 80) { res.erros.push(`Linha ${n}: nome com mais de 80 caracteres. Encurte o nome.`); return; }
    if (custo === null || Number.isNaN(custo) || custo > 1e6) { res.erros.push(`Linha ${n}: custo inválido. Use números como 18,50.`); return; }
    if (preco === null || Number.isNaN(preco) || preco <= 0 || preco > 1e6) { res.erros.push(`Linha ${n}: preço inválido. Use números como 59,90.`); return; }
    if (fisico === null) { res.erros.push(`Linha ${n}: falta o físico do produto novo ${sku}.`); return; }
    if (Number.isNaN(prazo) || prazo === 0) { res.erros.push(`Linha ${n}: prazo inválido. Use dias inteiros, de 1 a 365.`); return; }
    if (total + res.novos.length >= 500) { res.erros.push(`Linha ${n}: o limite da demo é de 500 produtos.`); return; }
    res.novos.push({
      sku, nome, variacao: v("variacao").slice(0, 60), categoria: v("categoria").slice(0, 40) || "Sem categoria",
      custo, preco, fisico, seguranca: seguranca ?? 0, prazo: prazo ?? 15, fornecedor: v("fornecedor").slice(0, 60) || "Fornecedor não informado"
    });
  });
  return res;
}
function renderImportacao() {
  const { novos, atualizados, erros } = importacao;
  const ok = novos.length + atualizados.length;
  $("#importar-btn").disabled = !ok;
  $("#importar-preview").innerHTML = !ok && !erros.length ? "" : `
    <p class="import-sum">${ok ? `<span class="status st-good">${ICON.good}${esc(plural(novos.length, "produto novo", "produtos novos"))}</span> <span class="status st-neutral">${ICON.sync}${esc(plural(atualizados.length, "atualizado", "atualizados"))}</span>` : ""}
      ${erros.length ? `<span class="status st-bad">${ICON.bad}${esc(plural(erros.length, "linha com erro", "linhas com erro"))}</span>` : ""}</p>
    ${erros.length ? `<ul class="import-err">${erros.slice(0, 6).map(e => `<li>${esc(e)}</li>`).join("")}${erros.length > 6 ? `<li>E mais ${erros.length - 6}. Corrija e envie o arquivo de novo.</li>` : ""}</ul>` : ""}
    ${ok ? `<ul class="import-ok">${[...novos.map(p => `Novo: ${p.sku}, ${p.nome}${p.variacao ? " " + p.variacao : ""}, ${p.fisico} un.`), ...atualizados.map(p => `Atualizado: ${p.sku}${p.fisico !== null ? `, físico ${p.fisico}` : ""}${p.seguranca !== null ? `, segurança ${p.seguranca}` : ""}`)].slice(0, 6).map(t => `<li>${esc(t)}</li>`).join("")}</ul>${erros.length ? `<p class="note">As linhas com erro ficam de fora. As outras podem ser importadas agora.</p>` : ""}` : ""}`;
}
async function lerArquivo(file) {
  importacao.novos = []; importacao.atualizados = []; importacao.erros = [];
  if (!file) { renderImportacao(); return; }
  if (file.size > 1e6) { importacao.erros.push("O arquivo passa de 1 MB. Divida em arquivos menores."); renderImportacao(); return; }
  const buf = await file.arrayBuffer();
  let texto;
  try { texto = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch (e) { texto = new TextDecoder("windows-1252").decode(buf); }
  Object.assign(importacao, analisarCSV(texto.replace(/^﻿/, "")));
  renderImportacao();
}
function aplicarImportacao() {
  const { novos, atualizados } = importacao;
  atualizados.forEach(a => {
    const p = prod(a.sku);
    if (a.fisico !== null) p.fisico = a.fisico;
    if (a.seguranca !== null) p.seguranca = a.seguranca;
  });
  novos.forEach(n => state.produtos.push({
    ...n, importado: true,
    giro: Object.fromEntries(ALL_IDS.map(c => [c, 0])),
    canais: Object.fromEntries(ALL_IDS.map(c => [c, true]))
  }));
  log("entrada", `Importação de CSV: ${plural(novos.length, "produto novo", "produtos novos")} e ${plural(atualizados.length, "atualizado", "atualizados")}.`);
  save(); render();
  $("#dlg-importar").close();
  toast(`Produtos importados: ${novos.length} ${novos.length === 1 ? "novo" : "novos"}, ${atualizados.length} ${atualizados.length === 1 ? "atualizado" : "atualizados"}`);
}
function abrirImportacao() {
  importacao.novos = []; importacao.atualizados = []; importacao.erros = [];
  $("#importar-arquivo").value = "";
  renderImportacao();
  $("#dlg-importar").showModal();
}
$("#importar-arquivo").addEventListener("change", e => { lerArquivo(e.target.files[0]); });
$("#dlg-importar form").addEventListener("submit", e => { e.preventDefault(); if (importacao.novos.length + importacao.atualizados.length) aplicarImportacao(); });

/* =========================================================
   Central de alertas (calculada a partir do estado, nada é salvo)
   ========================================================= */
function alertas() {
  const agora = Date.now(), hoje = startOfDay(agora);
  const lista = [];
  state.produtos.filter(p => disponivel(p) <= 0).forEach(p => lista.push({
    nivel: 0, icon: ICON.bad, cls: "st-bad", titulo: `${nomeCompleto(p)} sem estoque`,
    texto: `Anúncios pausados em todos os canais${emTransito(p.sku) ? `. ${nf.format(emTransito(p.sku))} unidades a caminho` : ". Nenhuma compra a caminho"}.`,
    acao: "Ver produto", ir: `produto:${p.sku}`
  }));
  const parados = state.pedidos.filter(o => ABERTOS.has(o.status) && agora - o.t > DAY).sort((a, b) => a.t - b.t);
  if (parados.length) {
    const h = Math.floor((agora - parados[0].t) / HOUR);
    lista.push({
      nivel: 1, icon: ICON.crit, cls: "st-bad", titulo: `${plural(parados.length, "pedido parado", "pedidos parados")} há mais de 24 h`,
      texto: `${parados.slice(0, 3).map(o => `${CH[o.canal].nome} ${o.numero}`).join(", ")}${parados.length > 3 ? " e outros" : ""}. O mais antigo entrou há ${h} h.`,
      acao: "Ver pedidos parados", ir: "pedidos:parados"
    });
  }
  state.compras.filter(c => c.status === "aberto" && c.previsao < hoje).forEach(c => {
    const d = Math.round((hoje - startOfDay(c.previsao)) / DAY);
    lista.push({
      nivel: 2, icon: ICON.warn, cls: "st-warn", titulo: `Compra ${c.numero} atrasada`,
      texto: `${c.fornecedor} devia entregar em ${ddmm(c.previsao)}, há ${plural(d, "dia", "dias")}.`,
      acao: "Ver compras", ir: "reposicao"
    });
  });
  return lista.sort((a, b) => a.nivel - b.nivel);
}
function renderAlertas() {
  const lista = alertas();
  $$('[data-badge="alertas"]').forEach(b => { b.textContent = lista.length || ""; });
  $("#alert-btn").setAttribute("aria-label", lista.length ? `Alertas: ${lista.length}` : "Alertas: nenhum");
  if ($("#alert-panel").hidden) return;
  $("#alert-body").innerHTML = `
    <div class="alert-head"><h2 id="alert-t">Alertas</h2><span class="muted">${lista.length ? plural(lista.length, "pede atenção", "pedem atenção") : ""}</span></div>
    ${lista.length ? `<ul class="alert-list">${lista.map(a => `<li>
      <span class="alert-ic ${a.cls}">${a.icon}</span>
      <div><p class="alert-title">${esc(a.titulo)}</p><p class="alert-text">${esc(a.texto)}</p>
      <button type="button" class="link" data-acao="alerta-ir" data-id="${esc(a.ir)}">${esc(a.acao)}</button></div>
    </li>`).join("")}</ul>` : `<p class="empty">Tudo em dia. Nenhum produto sem estoque, pedido parado ou compra atrasada.</p>`}`;
}
function alertasAbrir(abrir) {
  const p = $("#alert-panel");
  p.hidden = !abrir;
  $("#alert-btn").setAttribute("aria-expanded", String(abrir));
  if (abrir) { renderAlertas(); const b = $("#alert-panel [data-acao='alerta-ir']"); (b || $("#alert-panel")).focus(); }
}
function alertaIr(dest) {
  alertasAbrir(false);
  irPara(dest);
}
document.addEventListener("click", e => { if (!$("#alert-panel").hidden && !e.target.closest(".alerts")) alertasAbrir(false); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("#alert-panel").hidden) { alertasAbrir(false); $("#alert-btn").focus(); }
});

/* =========================================================
   Conectar canal (autorização fictícia, importação, canal ativo)
   ========================================================= */
const conexao = { canal: null, etapa: null, timer: null, feito: 0 };
const dlgCon = () => $("#dlg-conectar");

function conectarAbrir(id) {
  const c = CH[id];
  if (!c || !c.extra || state.canais[id]) return;
  conexao.canal = id; conexao.etapa = "autorizar"; conexao.feito = 0;
  conectarRender();
  dlgCon().showModal();
  $("#dlg-conectar [data-con='autorizar']").focus();
}
function conectarRender() {
  const c = CH[conexao.canal];
  const total = state.produtos.length;
  const corpo = $("#conectar-body");
  if (conexao.etapa === "autorizar") {
    corpo.innerHTML = `
      <h2 id="conectar-title">Conectar ${esc(c.nome)}</h2>
      <p class="muted">Você autoriza o Cais na sua conta de vendedor. Nesta demo, a autorização é simulada e nenhum dado sai do navegador.</p>
      <div class="consent">
        <p class="consent-head"><span class="channel ch-${c.id}"><i aria-hidden="true"></i>${esc(c.nome)}</span><span class="muted">Conta ${esc(LOJA)}</span></p>
        <p><strong>O Cais está pedindo permissão para:</strong></p>
        <ul class="consent-list">
          <li>${ICON.good}Ver seus anúncios e pedidos</li>
          <li>${ICON.good}Atualizar a quantidade disponível dos anúncios</li>
          <li>${ICON.bad}Mudar preços ou descrições (não pede)</li>
        </ul>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn quiet" data-close>Cancelar</button>
        <button type="button" class="btn primary" data-con="autorizar">Autorizar acesso</button>
      </div>`;
  } else if (conexao.etapa === "importar") {
    const p = Math.round(conexao.feito / total * 100);
    const ult = state.produtos[Math.max(0, conexao.feito - 1)];
    corpo.innerHTML = `
      <h2 id="conectar-title">Importando anúncios do ${esc(c.nome)}</h2>
      <p class="muted">O Cais vincula cada anúncio ao produto pelo SKU e publica a quantidade disponível.</p>
      <div class="progress" role="progressbar" aria-label="Anúncios importados" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${conexao.feito}"><div class="progress-fill" data-w="${p}"></div></div>
      <p class="progress-text"><strong>${conexao.feito} de ${total}</strong> anúncios vinculados por SKU${conexao.feito ? `. Último: ${esc(nomeCompleto(ult))}` : ""}</p>
      <div class="modal-actions"><button type="button" class="btn quiet" data-close>Cancelar</button></div>`;
    pos(corpo);
  } else {
    const pub = state.produtos.filter(p => publicado(p, c.id) > 0).length;
    const fora = total - pub;
    corpo.innerHTML = `
      <p><span class="status st-good">${ICON.good}Conectado</span></p>
      <h2 id="conectar-title">${esc(c.nome)} conectado</h2>
      <p class="muted">${plural(total, "anúncio vinculado", "anúncios vinculados")} por SKU. ${plural(pub, "anúncio publicado", "anúncios publicados")} com o estoque do Cais${fora ? `; ${plural(fora, "ficou pausado", "ficaram pausados")} por falta de estoque` : ""}. A partir de agora, uma venda no ${esc(c.nome)} atualiza os outros canais.</p>
      <div class="modal-actions"><button type="button" class="btn primary" data-con="concluir">Ver canais</button></div>`;
  }
}
function conectarImportar() {
  conexao.etapa = "importar"; conexao.feito = 0;
  conectarRender();
  const total = state.produtos.length;
  const passo = reduceMotion() ? 40 : 160;
  conexao.timer = setInterval(() => {
    conexao.feito = Math.min(total, conexao.feito + 1);
    if (conexao.feito >= total) { clearInterval(conexao.timer); conexao.timer = null; conectarConcluir(); return; }
    conectarRender();
  }, passo);
}
function conectarConcluir() {
  const c = CH[conexao.canal];
  state.canais[c.id] = { ativo: true, sync: Date.now() };
  atualizarCanais();
  log("sync", `${c.nome} conectado: ${plural(state.produtos.length, "anúncio importado", "anúncios importados")} e vinculados por SKU.`);
  conexao.etapa = "pronto";
  save(); render();
  conectarRender();
  $("#dlg-conectar [data-con='concluir']").focus();
  toast(`${c.nome} conectado. Estoque publicado no novo canal.`);
}
$("#dlg-conectar").addEventListener("click", e => {
  const b = e.target.closest("[data-con]");
  if (!b) return;
  if (b.dataset.con === "autorizar") conectarImportar();
  else if (b.dataset.con === "concluir") { dlgCon().close(); if (ui.view !== "canais") location.hash = "canais"; }
});
$("#dlg-conectar").addEventListener("close", () => {
  if (conexao.timer) { clearInterval(conexao.timer); conexao.timer = null; toast("Conexão cancelada. Nada foi alterado."); }
  conexao.canal = null; conexao.etapa = null;
});

/* =========================================================
   Tour guiado (primeira visita; dá para pular e repetir)
   ========================================================= */
const TOUR_KEY = "cais-tour";
const TOUR = [
  { view: "visao-geral", alvo: ".dock-event", titulo: "Uma venda acabou de entrar", texto: "Simulamos uma venda agora. Toda venda, de qualquer canal, aparece aqui com o pedido e o valor.", antes: () => simularVenda() },
  { view: "visao-geral", alvo: ".dock-right", titulo: "Os outros canais se atualizam sozinhos", texto: "O Cais desconta a venda do estoque único e publica a nova quantidade em todos os canais. O estoque de segurança fica fora dos anúncios." },
  { view: "estoque", alvo: "#view .panel", titulo: "Um estoque só, com cobertura em dias", texto: "Físico, reservado e disponível de cada produto, e quantos dias o estoque dura no ritmo somado dos canais. Clique num produto para ver preço e lucro por canal." },
  { view: "reposicao", alvo: "#view .panel", titulo: "Reposição antes de faltar", texto: "O Cais sugere o que comprar pelo giro e pelo prazo de cada fornecedor e gera o pedido de compra. Ao receber a mercadoria, os anúncios voltam sozinhos." },
  { view: "canais", alvo: ".ch-grid", titulo: "Cada canal sob controle", texto: "Pause as vendas de um canal inteiro sem mexer no estoque ou sincronize na hora. Use Simular venda e Vendas ao vivo para ver tudo acontecendo." }
];
const tour = { passo: -1, rolar: false, vendeu: false };
const tourAtivo = () => tour.passo >= 0;
function tourVisto() { try { return localStorage.getItem(TOUR_KEY) === "visto"; } catch (e) { return true; } }
function tourMarcar() { try { localStorage.setItem(TOUR_KEY, "visto"); } catch (e) { /* segue sem lembrar */ } }

function tourIniciar() {
  $$("dialog[open]").forEach(d => d.close());
  $("#tour").hidden = false;
  tour.vendeu = false;
  tourIr(0);
}
function tourIr(i) {
  tour.passo = i;
  const p = TOUR[i];
  $("#tour-step").textContent = `Passo ${i + 1} de ${TOUR.length}`;
  $("#tour-title").textContent = p.titulo;
  $("#tour-text").textContent = p.texto;
  $('[data-tour="voltar"]').hidden = i === 0;
  $("#tour-next").textContent = i === TOUR.length - 1 ? "Concluir" : "Próximo";
  tour.rolar = true;
  if (ui.view !== p.view) { ui.view = p.view; history.replaceState(null, "", "#" + p.view); }
  if (p.antes && !tour.vendeu) { tour.vendeu = true; p.antes(); } else render();
  $("#tour-next").focus({ preventScroll: true });
}
function tourFechar(concluido) {
  tour.passo = -1;
  $("#tour").hidden = true;
  tourMarcar();
  if (concluido) { location.hash = "visao-geral"; toast("Tour concluído. Para ver de novo, use Ver tour no topo da página."); }
  $("#view").focus({ preventScroll: true });
}
function tourPos() {
  if (!tourAtivo()) return;
  const alvo = $(TOUR[tour.passo].alvo);
  const spot = $("#tour-spot"), card = $("#tour-card");
  if (!alvo) { spot.hidden = true; return; }
  spot.hidden = false;
  const topo = $(".topbar").offsetHeight + 12;
  if (tour.rolar) {
    tour.rolar = false;
    window.scrollTo(0, Math.max(0, window.scrollY + alvo.getBoundingClientRect().top - topo));
  }
  const r = alvo.getBoundingClientRect();
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const nav = $(".bottom-nav"), baixo = nav && getComputedStyle(nav).display !== "none" ? nav.offsetHeight : 0;
  const cw = Math.min(380, vw - 32), m = 6;
  card.style.width = `${cw}px`;
  const ch = card.offsetHeight;
  const sTop = Math.max(topo - m, r.top - m);
  let sH = Math.min(r.bottom + m, vh - baixo - 8) - sTop;
  let cTop = sTop + sH + 12;
  if (cTop + ch > vh - baixo - 8) {
    // Sem espaço embaixo: encurta o destaque ou põe o cartão por cima
    const encurtado = vh - baixo - 8 - ch - 12 - sTop;
    if (encurtado >= 96) { sH = encurtado; cTop = sTop + sH + 12; }
    else cTop = Math.max(topo, sTop - ch - 12);
  }
  Object.assign(spot.style, { left: `${Math.max(4, r.left - m)}px`, top: `${sTop}px`, width: `${Math.min(vw - 8, r.width + 2 * m)}px`, height: `${Math.max(0, sH)}px` });
  Object.assign(card.style, { left: `${Math.min(Math.max(16, r.left), vw - cw - 16)}px`, top: `${Math.max(8, cTop)}px` });
}
window.addEventListener("scroll", () => { if (tourAtivo()) tourPos(); }, { passive: true });
window.addEventListener("resize", () => { if (tourAtivo()) tourPos(); });
$("#tour").addEventListener("click", e => {
  const b = e.target.closest("[data-tour]");
  if (!b) return;
  const a = b.dataset.tour;
  if (a === "pular") tourFechar(false);
  else if (a === "voltar" && tour.passo > 0) tourIr(tour.passo - 1);
  else if (a === "proximo") { if (tour.passo < TOUR.length - 1) tourIr(tour.passo + 1); else tourFechar(true); }
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && tourAtivo() && !document.querySelector("dialog[open]") && $("#alert-panel").hidden) tourFechar(false); });

// Atualiza horários relativos a cada minuto
setInterval(() => { if (!document.hidden && !document.querySelector("dialog[open]") && document.activeElement?.tagName !== "INPUT") render(); }, 60000);

route();
if (!tourVisto()) tourIniciar();
})();
