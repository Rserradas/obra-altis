// Relatório para o cliente: um apartamento, com capa, o ponto de situação, as fotografias por vistoria e as zonas comuns.
// Para entregar ao comprador, com a imagem da ALTIS Residences. Mostra só o que interessa ao cliente:
// a percentagem mais alta de cada trabalho (sem percentagem total: só há os trabalhos de acabamento) (fiscal ou empreiteiro, sem dizer de quem) e a data prevista,
// sem atrasos, equipas, pendentes nem comentários da fiscalização.
import { diffDays } from "../engine.js";
import { $, esc, fd, ui } from "./base.js";
import { blocoLabel, nomeAtiv } from "./calculo.js";
import { S, store } from "./estado.js";
import { andarDe } from "./folha.js";
import { gruposEsp, itemDe } from "./grupos.js";
import { LOGO_ALTIS } from "./logo.js";
import { render } from "./nucleo.js";
import { diaLocal } from "./vistorias.js";

const MESES_L = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const dataLonga = (iso) => { const [y, m, d] = iso.split("-"); return `${+d} de ${MESES_L[+m - 1]} de ${y}`; };
const mesAno = (iso) => { const [y, m] = iso.split("-"); return `${MESES_L[+m - 1]} de ${y}`; };
const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const LOCAL = "Palmarejo Grande · Cidade da Praia";

/** Percentagem para o cliente: a mais alta entre a do empreiteiro e a do fiscal; concluída é 100. */
export const pctCliente = (a, r) => (r && r.estado === "concluida" ? 100 : Math.max(0, Math.min(100, Math.round(Math.max(Number(a.pctEmp) || 0, Number(a.pctFiscal) || 0)))));

/** Resumo de uma fração para o cliente: avanço pesado pela duração, o que falta, o que está feito e a conclusão prevista. */
export function resumoCliente(u) {
  const xs = u.acts.map((a) => ({ a, r: S.res.get(a.id) })).filter((x) => x.r && (x.r.prevIni || x.r.inicio));
  let pd = 0, pp = 0, fim = null;
  for (const { a, r } of xs) {
    const d = Math.max(1, diffDays(r.prevIni || r.inicio, r.prevFim || r.fim) + 1) || 1;
    pd += d; pp += d * pctCliente(a, r);
    if (r.estado !== "concluida") { const f = r.provFim || r.fim; if (f && (!fim || f > fim)) fim = f; }
  }
  const falta = xs.filter((x) => x.r.estado !== "concluida"), feitos = xs.filter((x) => x.r.estado === "concluida");
  return { xs, falta, feitos, n: xs.length, emCurso: falta.filter((x) => x.r.estado === "em_curso").length, pct: pd ? Math.round(pp / pd) : 0, fim };
}
function porGrupo(xs) {
  const gi = new Map();
  gruposEsp().forEach((g, i) => (g.itens || []).forEach((it) => { if (!gi.has(it)) gi.set(it, { nome: g.nome, i }); }));
  const m = new Map();
  for (const x of xs) {
    const g = gi.get(itemDe(x.a)) || { nome: "Outros trabalhos", i: 9999 };
    if (!m.has(g.nome)) m.set(g.nome, { ...g, xs: [] });
    m.get(g.nome).xs.push(x);
  }
  return [...m.values()].sort((a, b) => a.i - b.i).map((g) => ({ ...g, xs: g.xs.sort((p, q) => String(p.r.provFim || "").localeCompare(String(q.r.provFim || "")) || nomeAtiv(p.a).localeCompare(nomeAtiv(q.a), "pt")) }));
}
/** Zonas comuns que interessam a este apartamento: as do seu bloco e as gerais (piscina, exteriores). */
export const zonasDe = (u) => S.unidades.filter((z) => z.id !== u.id && !z.teste && ((z.tipo === "Zona comum" && z.bloco === u.bloco) || z.tipo === "Geral"));
const nomeZona = (z) => (z.tipo === "Zona comum" ? `Zonas comuns do ${blocoLabel(z.bloco)}` : z.nome);
const apartamentosCli = () => S.unidades.filter((u) => !u.teste && (u.tipo === "Apartamento" || u.tipo === "Loja")).sort((a, b) => a.id.localeCompare(b.id));
const tituloU = (u) => `${u.tipo === "Loja" ? "Loja" : "Apartamento"} ${u.id}`;
/** "no 5.º andar do Bloco B", "no rés-do-chão do Bloco A" */
const ondeU = (u) => { const p = Number(u.piso); if (u.piso == null || !Number.isFinite(p) || p >= 99) return `no ${blocoLabel(u.bloco)}`; return `${p === 0 ? "no rés-do-chão" : p < 0 ? `na cave ${-p}` : `no ${p}.º andar`} do ${blocoLabel(u.bloco)}`; };

function fontes() {
  if (document.getElementById("rcFont")) return;
  const l = document.createElement("link");
  l.id = "rcFont"; l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700&display=swap";
  document.head.appendChild(l);
}
/** Fachada desenhada (só linhas), para a capa. */
const FACHADA = `<svg class="rc-fach" viewBox="0 0 400 520" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4">
  <path d="M40 520V70h320v450M20 70h360M60 40h280v30"/>
  ${Array.from({ length: 7 }, (_, i) => { const y = 110 + i * 58; return `<path d="M40 ${y + 40}h320"/><path d="M62 ${y}h66v40H62zM167 ${y}h66v40h-66zM272 ${y}h66v40h-66z"/><path d="M52 ${y + 40}v8h96v-8M157 ${y + 40}v8h96v-8M262 ${y + 40}v8h96v-8" stroke-opacity=".6"/>`; }).join("")}
  <path d="M170 520v-46h60v46" /></svg>`;

const CSS = `
/* VOICE: relatório de cliente de um empreendimento de luxo: calmo, arejado, sem jargão de obra.
   IDEA: um dossier impresso da ALTIS Residences, folha A4 a folha A4.
   PICTURE: capa azul-noite com o logótipo e uma fachada desenhada a traço; depois o avanço em grande.
   COLOUR and TYPE: azul-noite #212832 do logótipo, branco e um areia #b39a6e em filetes; Montserrat nos títulos, Source Sans no texto.
   LAYOUT: folhas brancas sobre o fundo da app; no papel, uma secção por página e a capa sem margens. */
.rc-ops { display: flex; flex-direction: column; gap: 12px; margin-bottom: 18px; }
.rc-ops-l { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; }
.rc-dias { display: flex; flex-wrap: wrap; gap: 6px; }
.rc-dia { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); cursor: pointer; font-size: .9rem; }
.rc-dia.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, var(--surface)); font-weight: 600; }
.rc-dia input { margin: 0; }
.rc { --rc-n: #212832; --rc-ink: #1f2630; --rc-mut: #69707a; --rc-lin: #e4e1db; --rc-sand: #b39a6e; --rc-bg2: #f6f4f0;
  display: flex; flex-direction: column; align-items: center; gap: 22px; color: var(--rc-ink); font-family: "Source Sans 3", "Source Sans Pro", system-ui, sans-serif; }
.rc-pg { background: #fff; width: 100%; max-width: 800px; min-height: 1060px; padding: 44px 52px 48px; box-shadow: 0 2px 18px rgba(20, 28, 40, .12); position: relative; }
.rc h1, .rc h2, .rc h3, .rc-big b, .rc-kpi b { font-family: Montserrat, Archivo, system-ui, sans-serif; color: var(--rc-n); }
.rc-capa { background: var(--rc-n); color: #fff; display: grid; grid-template-rows: auto 1fr auto auto; padding: 64px 60px 52px; overflow: hidden; }
.rc-capa .rc-logo { width: 230px; color: #fff; }
.rc-capa .rc-logo svg { width: 100%; height: auto; display: block; }
.rc-fach { position: absolute; right: -40px; bottom: -10px; width: 360px; color: #fff; opacity: .13; }
.rc-capa-t { align-self: center; position: relative; }
.rc-k { font-family: Montserrat, Archivo, sans-serif; font-weight: 500; font-size: 13px; letter-spacing: .22em; text-transform: uppercase; color: var(--rc-sand); margin: 0 0 18px; }
.rc-capa h1 { color: #fff; font-weight: 300; font-size: 52px; line-height: 1.05; margin: 0; letter-spacing: .01em; }
.rc-capa h1 b { font-weight: 600; display: block; }
.rc-capa-s { font-size: 18px; color: rgba(255, 255, 255, .78); margin: 18px 0 0; }
.rc-capa-p { position: relative; border-top: 1px solid rgba(179, 154, 110, .6); padding-top: 18px; display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; font-size: 15px; color: rgba(255, 255, 255, .8); }
.rc-capa-p b { color: #fff; font-weight: 600; }
.rc-capa-f { position: relative; margin-top: 10px; font-size: 13px; color: rgba(255, 255, 255, .55); letter-spacing: .04em; }
.rc-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding-bottom: 14px; margin-bottom: 30px; border-bottom: 1px solid var(--rc-lin); font-size: 13px; color: var(--rc-mut); }
.rc-top .rc-logo { width: 96px; color: var(--rc-n); }
.rc-top .rc-logo svg { width: 100%; height: auto; display: block; }
.rc h2 { font-size: 28px; font-weight: 500; line-height: 1.1; margin: 0 0 6px; }
.rc h3 { font-size: 17px; font-weight: 600; margin: 26px 0 10px; }
.rc-lead { color: var(--rc-mut); margin: 0 0 22px; font-size: 16px; max-width: 60ch; }
.rc-hero { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 22px; align-items: stretch; margin: 8px 0 30px; }
.rc-big { background: var(--rc-n); color: #fff; border-radius: 4px; padding: 24px 26px; display: flex; flex-direction: column; justify-content: space-between; gap: 14px; }
.rc-big b { color: #fff; font-size: 76px; font-weight: 300; line-height: 1; }
.rc-big b.rc-big-d { font-size: 46px; line-height: 1.05; text-wrap: balance; }
.rc-big span:first-child { font-family: Montserrat, Archivo, sans-serif; font-size: 13px; letter-spacing: .18em; text-transform: uppercase; color: var(--rc-sand); }
.rc-big span { color: rgba(255, 255, 255, .82); font-size: 16px; }
.rc-bar { height: 8px; background: rgba(255, 255, 255, .18); border-radius: 4px; overflow: hidden; }
.rc-bar i { display: block; height: 100%; background: var(--rc-sand); }
.rc-kpis { display: grid; gap: 10px; }
.rc-kpi { border: 1px solid var(--rc-lin); border-radius: 4px; padding: 12px 16px; display: flex; flex-direction: column; gap: 2px; }
.rc-kpi span { font-size: 13px; color: var(--rc-mut); }
.rc-kpi b { font-size: 22px; font-weight: 500; line-height: 1.15; }
.rc-kpi small { font-size: 13px; color: var(--rc-mut); }
.rc-t { width: 100%; border-collapse: collapse; font-size: 14.5px; }
.rc-t th { text-align: left; font-weight: 600; font-size: 12.5px; color: var(--rc-mut); padding: 0 8px 8px 0; border-bottom: 1.5px solid var(--rc-n); }
.rc-t th:last-child, .rc-t td:last-child { text-align: right; padding-right: 0; white-space: nowrap; }
.rc-t td { padding: 8px 8px 8px 0; border-bottom: 1px solid var(--rc-lin); vertical-align: middle; }
.rc-t tr.rc-g td { text-align: left !important; padding-top: 18px; font-family: Montserrat, Archivo, sans-serif; font-weight: 600; font-size: 13px; color: var(--rc-n); border-bottom-color: var(--rc-sand); }
.rc-t tr { break-inside: avoid; }
.rc-av { display: flex; align-items: center; gap: 10px; min-width: 150px; }
.rc-av .rc-bar { flex: 1; height: 6px; background: var(--rc-bg2); }
.rc-av .rc-bar i { background: var(--rc-n); }
.rc-av b { font-variant-numeric: tabular-nums; min-width: 3.2em; text-align: right; font-weight: 600; }
.rc-feitos { margin: 0; color: var(--rc-mut); font-size: 14.5px; line-height: 1.7; }
.rc-nota { margin-top: 26px; font-size: 13px; color: var(--rc-mut); border-top: 1px solid var(--rc-lin); padding-top: 12px; }
.rc-vist { break-inside: auto; }
.rc-vist h3 { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; border-bottom: 1px solid var(--rc-sand); padding-bottom: 6px; }
.rc-vist h3 small { font-family: "Source Sans 3", sans-serif; font-weight: 400; font-size: 13px; color: var(--rc-mut); }
.rc-fotos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.rc-fotos.z { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.rc-fotos figure { margin: 0; break-inside: avoid; }
.rc-fotos img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; border-radius: 2px; background: var(--rc-bg2); }
.rc-fotos figcaption { font-size: 13px; color: var(--rc-mut); margin-top: 5px; line-height: 1.3; }
.rc-zona { border-top: 1.5px solid var(--rc-n); padding-top: 16px; margin-top: 28px; break-inside: auto; }
.rc-zona:first-of-type { margin-top: 8px; }
.rc-zh { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; margin-bottom: 12px; }
.rc-zh h3 { margin: 0; font-size: 21px; font-weight: 500; }
.rc-zh-n { display: flex; gap: 22px; text-align: right; }
.rc-zh-n div { display: flex; flex-direction: column; }
.rc-zh-n b { font-family: Montserrat, Archivo, sans-serif; font-size: 24px; font-weight: 500; color: var(--rc-n); line-height: 1.1; }
.rc-zh-n span { font-size: 12.5px; color: var(--rc-mut); }
.rc-vazio { color: var(--rc-mut); font-style: italic; }
.rc-t tbody.rc-tb, .rc-junto { break-inside: avoid; }
.rc h3, .rc-zh, .rc-t thead { break-after: avoid; }
@media (max-width: 700px) {
  .rc-pg { padding: 26px 18px 30px; min-height: 0; }
  .rc-capa { padding: 34px 24px 28px; min-height: 560px; }
  .rc-capa h1 { font-size: 36px; }
  .rc-hero { grid-template-columns: minmax(0, 1fr); }
  .rc-big b { font-size: 60px; }
  .rc-big b.rc-big-d { font-size: 36px; }
  .rc-fotos.z { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .rc-av { min-width: 96px; }
  .rc-t { font-size: 14px; }
}
@page capa { size: A4; margin: 14mm 12mm 16mm; @bottom-right { content: none; } }
@media print {
  .rc { display: block; gap: 0; }
  .rc-pg { box-shadow: none; max-width: none; min-height: 0; padding: 0; break-before: page; }
  .rc-pg:first-child { break-before: auto; }
  /* a capa usa as mesmas margens das outras folhas (o Chrome mede a largura pela primeira) e estende-se até ao corte */
  .rc-capa { page: capa; margin: -14mm -12mm -16mm; width: 210mm; height: 296.5mm; padding: 26mm 22mm 20mm; break-after: page; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .rc-capa + .rc-pg { break-before: auto; }
  .rc-big, .rc-bar, .rc-bar i { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .rc-fach { width: 120mm; }
}`;

function topo(u, hoje) {
  return `<header class="rc-top"><span class="rc-logo">${LOGO_ALTIS}</span><span>${esc(tituloU(u))} · ${esc(dataLonga(hoje))}</span></header>`;
}
const avHTML = (p) => `<span class="rc-av"><span class="rc-bar"><i style="width:${p}%"></i></span><b>${p}%</b></span>`;
function tabelaFalta(xs, curta) {
  if (!xs.length) return `<p class="rc-vazio">Não há trabalhos por concluir.</p>`;
  const linhas = (lista) => lista.map(({ a, r }) => `<tr><td>${esc(nomeAtiv(a))}</td><td>${avHTML(pctCliente(a, r))}</td><td>${r.provFim || r.fim ? esc(fd(r.provFim || r.fim, true)) : "a definir"}</td></tr>`).join("");
  const corpo = curta ? linhas(xs.slice().sort((p, q) => String(p.r.provFim || "").localeCompare(String(q.r.provFim || ""))))
    : null;
  const grupos = curta ? `<tbody>${corpo}</tbody>` : porGrupo(xs).map((g) => `<tbody class="${g.xs.length <= 12 ? "rc-tb" : ""}"><tr class="rc-g"><td colspan="3">${esc(g.nome)}</td></tr>${linhas(g.xs)}</tbody>`).join("");
  return `<table class="rc-t"><thead><tr><th>Trabalho</th><th>Avanço</th><th>Conclusão prevista</th></tr></thead>${grupos}</table>`;
}
const figura = (f) => { const a = S.acts[f.ativ]; return `<figure><img src="${esc(f.data)}" alt="${esc(a ? nomeAtiv(a) : "Fotografia da obra")}" loading="lazy"><figcaption>${esc(a ? nomeAtiv(a) : "")}</figcaption></figure>`; };

/** O documento todo (capa, apartamento, fotografias, zonas comuns). fotos: { dia: { ap: [...], zonas: { id: [...] } } } */
export function relatorioClienteHTML(u, { dias, max, zonas, fotos }) {
  const hoje = S.hoje, R = resumoCliente(u), an = andarDe(u);
  const lim = (xs) => (max ? xs.slice(0, max) : xs);
  const capa = `<section class="rc-pg rc-capa">${FACHADA}
    <div class="rc-logo">${LOGO_ALTIS}</div>
    <div class="rc-capa-t"><p class="rc-k">Relatório de acompanhamento da obra</p><h1>${u.tipo === "Loja" ? "Loja" : "Apartamento"}<b>${esc(u.id)}</b></h1><p class="rc-capa-s">${esc(an.l)}</p></div>
    <div class="rc-capa-p"><span>Ponto de situação a <b>${esc(dataLonga(hoje))}</b></span>${R.fim ? `<span>Conclusão prevista <b>${esc(mesAno(R.fim))}</b></span>` : ""}</div>
    <div class="rc-capa-f">ALTIS Residences · ${LOCAL}</div></section>`;
  const sit = `<section class="rc-pg">${topo(u, hoje)}
    <h2>O seu ${u.tipo === "Loja" ? "espaço" : "apartamento"}</h2>
    <p class="rc-lead">Ponto de situação dos trabalhos de acabamento no seu ${u.tipo === "Loja" ? "espaço" : "apartamento"}, ${esc(ondeU(u))}.</p>
    <div class="rc-hero">
      <div class="rc-big"><span>Conclusão prevista</span><b class="rc-big-d">${R.fim ? esc(mesAno(R.fim)) : "Concluído"}</b>${R.fim ? `<span>${esc(dataLonga(R.fim))}</span>` : ""}</div>
      <div class="rc-kpis">
        <div class="rc-kpi"><span>Trabalhos de acabamento por concluir</span><b>${R.falta.length}</b>${R.emCurso ? `<small>${pl(R.emCurso, "já em curso", "já em curso")}</small>` : ""}</div>
        <div class="rc-kpi"><span>Trabalhos de acabamento concluídos</span><b>${R.feitos.length}</b></div>
      </div>
    </div>
    <h3>Trabalhos por concluir</h3>${tabelaFalta(R.falta, false)}
    ${R.feitos.length ? `<h3>Já concluídos</h3><p class="rc-feitos">${R.feitos.map(({ a }) => esc(nomeAtiv(a))).join(" · ")}</p>` : ""}
    <p class="rc-nota">As datas indicadas são previsões à data deste relatório e podem ajustar-se com o avanço da obra. O avanço de cada trabalho é o último registado em obra.</p></section>`;
  const diasAp = dias.filter((d) => fotos[d] && fotos[d].ap.length);
  const fotosAp = `<section class="rc-pg">${topo(u, hoje)}
    <h2>Fotografias do ${u.tipo === "Loja" ? "espaço" : "apartamento"}</h2>
    <p class="rc-lead">Registos fotográficos feitos nas vistorias à obra, da mais recente para a mais antiga.</p>
    ${diasAp.length ? diasAp.map((d) => { const fs = fotos[d].ap; return `<div class="rc-vist ${Math.min(fs.length, max || fs.length) <= 4 ? "rc-junto" : ""}"><h3>Vistoria de ${esc(dataLonga(d))}<small>${pl(Math.min(fs.length, max || fs.length), "fotografia", "fotografias")}</small></h3><div class="rc-fotos">${lim(fs).map(figura).join("")}</div></div>`; }).join("")
      : `<p class="rc-vazio">Não há fotografias ${dias.length ? "nas vistorias escolhidas" : "escolhidas"}.</p>`}</section>`;
  const zs = zonas ? zonasDe(u) : [];
  const zonasHTML = zs.length ? `<section class="rc-pg">${topo(u, hoje)}
    <h2>Zonas comuns e exteriores</h2>
    <p class="rc-lead">As partes do edifício que também vai usar: ${esc(zs.map(nomeZona).join(", ").replace(/, ([^,]*)$/, " e $1"))}.</p>
    ${zs.map((z) => {
      const Z = resumoCliente(z);
      const fz = dias.flatMap((d) => (fotos[d] && fotos[d].zonas[z.id]) || []).slice(0, 6);
      return `<div class="rc-zona ${Z.falta.length <= 12 ? "rc-junto" : ""}"><div class="rc-zh"><h3>${esc(nomeZona(z))}</h3><div class="rc-zh-n"><div><b>${Z.fim ? esc(fd(Z.fim, true)) : "Concluído"}</b><span>conclusão prevista</span></div></div></div>
        ${fz.length ? `<div class="rc-fotos z" style="margin-bottom:14px">${fz.map(figura).join("")}</div>` : ""}${tabelaFalta(Z.falta, true)}</div>`;
    }).join("")}
    <p class="rc-nota">As datas indicadas são previsões à data deste relatório e podem ajustar-se com o avanço da obra.</p></section>` : "";
  return `<div class="rc">${capa}${sit}${fotosAp}${zonasHTML}</div>`;
}

/** Fotografias do apartamento e das zonas, por dia de vistoria (mais recente primeiro). */
async function carregarFotos(u) {
  const out = {};
  const junta = (lista, onde, id) => {
    for (const f of lista) {
      if (!f || !f.data || !f.em) continue;
      const d = diaLocal(f.em);
      out[d] = out[d] || { ap: [], zonas: {} };
      if (onde === "ap") out[d].ap.push(f); else (out[d].zonas[id] = out[d].zonas[id] || []).push(f);
    }
  };
  junta(await store.getFotos(u.id), "ap");
  for (const z of zonasDe(u)) { try { junta(await store.getFotos(z.id), "z", z.id); } catch (e) { /* zona sem fotografias */ } }
  for (const d of Object.values(out)) { d.ap.sort((a, b) => a.em.localeCompare(b.em)); for (const k in d.zonas) d.zonas[k].sort((a, b) => b.em.localeCompare(a.em)); }
  return out;
}

export function abrirRelCliente(uid) { ui.relCli = { u: uid, dias: null, max: 12, zonas: true }; location.hash = "#relcli"; }

export function relClienteView() {
  const st = ui.relCli || (ui.relCli = { u: "", dias: null, max: 12, zonas: true });
  const lista = apartamentosCli();
  const u = S.uMap[st.u];
  const sel = `<label class="f">Apartamento<select class="inp" id="rcU"><option value="">Escolha</option>${lista.map((x) => `<option value="${esc(x.id)}" ${x.id === st.u ? "selected" : ""}>${esc(x.id)}${x.tipo === "Loja" ? " (loja)" : ""}</option>`).join("")}</select></label>`;
  if (!u) return { html: `<div class="card-h"><h1>Relatório para o cliente</h1></div><p>Escolha o apartamento. O relatório tem capa, o ponto de situação com o que falta fazer e as datas previstas, as fotografias das vistorias e as zonas comuns.</p><div class="filters">${sel}</div>`, bind: () => { $("#rcU").onchange = (e) => { st.u = e.target.value; st.dias = null; render(); }; } };
  const html = `<style>${CSS}</style>
    <div class="no-print rc-ops">
      <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><a class="btn sm" href="#u-${esc(u.id)}">‹ ${esc(u.id)}</a><button class="btn pri" id="rcPrint">Imprimir ou guardar em PDF</button></div>
      <div class="card-h"><h1>Relatório para o cliente</h1></div>
      <div class="rc-ops-l">${sel}
        <label class="f">Fotografias por vistoria<select class="inp" id="rcMax">${[[4, "Até 4"], [8, "Até 8"], [12, "Até 12"], [0, "Todas"]].map(([v, l]) => `<option value="${v}" ${st.max === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        ${zonasDe(u).length ? `<label class="check"><input type="checkbox" id="rcZc" ${st.zonas ? "checked" : ""}><span>Incluir as zonas comuns (${esc(zonasDe(u).map(nomeZona).join(", "))})</span></label>` : ""}</div>
      <div><b>Vistorias com fotografias</b> <span class="note" id="rcDiasN"></span><div class="rc-dias" id="rcDias"><span class="note">A carregar as fotografias...</span></div></div>
      <p class="note">O cliente vê o avanço de cada trabalho (o mais alto entre o empreiteiro e o fiscal) e as datas previstas. Atrasos, equipas, pendentes e comentários da fiscalização não aparecem.</p>
    </div>
    <div id="rcDoc"><div class="note">A preparar o relatório...</div></div>`;
  return {
    html, bind: async () => {
      fontes();
      document.title = `ALTIS Residences, relatório ${u.id}, ${S.hoje}`;
      $("#rcPrint").onclick = () => window.print();
      $("#rcU").onchange = (e) => { st.u = e.target.value; st.dias = null; render(); };
      $("#rcMax").onchange = (e) => { st.max = +e.target.value; desenha(); };
      const zc = $("#rcZc"); if (zc) zc.onchange = () => { st.zonas = zc.checked; desenha(); };
      let fotos = {};
      try { fotos = await carregarFotos(u); } catch (e) { fotos = {}; }
      if (!$("#rcDoc") || ui.relCli !== st || st.u !== u.id) return; // mudou de ecrã entretanto
      const todos = Object.keys(fotos).sort().reverse();
      if (!st.dias) st.dias = new Set(todos.slice(0, 3)); // por defeito, as 3 vistorias mais recentes
      function desenhaDias() {
        const box = $("#rcDias");
        const conta = (d) => { const f = fotos[d], nz = Object.values(f.zonas).reduce((s, x) => s + x.length, 0); return [f.ap.length ? `${f.ap.length} do apartamento` : "", nz ? `${nz} das zonas comuns` : ""].filter(Boolean).join(", "); };
        box.innerHTML = todos.length ? todos.map((d) => `<label class="rc-dia ${st.dias.has(d) ? "on" : ""}" title="${esc(conta(d))}"><input type="checkbox" data-rcd="${d}" ${st.dias.has(d) ? "checked" : ""}><span>${esc(fd(d, true))}</span><small class="note">${esc(conta(d))}</small></label>`).join("") + (todos.length > 1 ? `<button class="btn sm ghost" id="rcTodas">${todos.every((d) => st.dias.has(d)) ? "Nenhuma" : "Todas"}</button>` : "")
          : `<span class="note">Ainda não há fotografias deste apartamento nem das zonas comuns.</span>`;
        $("#rcDiasN").textContent = todos.length ? `${st.dias.size} de ${todos.length} escolhidas` : "";
        box.querySelectorAll("[data-rcd]").forEach((c) => (c.onchange = () => { c.checked ? st.dias.add(c.dataset.rcd) : st.dias.delete(c.dataset.rcd); desenhaDias(); desenha(); }));
        const t = $("#rcTodas"); if (t) t.onclick = () => { st.dias = todos.every((d) => st.dias.has(d)) ? new Set() : new Set(todos); desenhaDias(); desenha(); };
      }
      function desenha() {
        const doc = $("#rcDoc"); if (!doc) return;
        doc.innerHTML = relatorioClienteHTML(u, { dias: todos.filter((d) => st.dias.has(d)), max: st.max, zonas: st.zonas, fotos });
      }
      desenhaDias(); desenha();
    },
  };
}
