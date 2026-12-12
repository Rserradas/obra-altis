// Relatório para o cliente: um apartamento, com capa, o ponto de situação, as fotografias por vistoria e as zonas comuns.
// Para entregar ao comprador, com a imagem da ALTIS Residences. Mostra só o que interessa ao cliente:
// a percentagem mais alta de cada trabalho (sem percentagem total: só há os trabalhos de acabamento) (fiscal ou empreiteiro, sem dizer de quem) e a data prevista,
// sem atrasos, equipas, pendentes nem comentários da fiscalização.
import { addDays, diffDays } from "../engine.js";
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
/** Dias de folga somados às datas de conclusão do relatório do cliente (só neste relatório):
 *  um valor para o apartamento e outro para as zonas comuns e gerais (piscina, exteriores). */
export const FOLGA_PADRAO = 60, FOLGA_ZC_PADRAO = 120;
const FOLGA_KEY = "obra-relcli-folga", FOLGA_ZC_KEY = "obra-relcli-folga-zc";
const lerFolga = (key, padrao) => { try { const v = localStorage.getItem(key); return v != null && v !== "" && Number.isFinite(+v) ? Math.max(0, Math.min(365, Math.round(+v))) : padrao; } catch (e) { return padrao; } };
export const folgaGuardada = () => lerFolga(FOLGA_KEY, FOLGA_PADRAO);
export const folgaZcGuardada = () => lerFolga(FOLGA_ZC_KEY, FOLGA_ZC_PADRAO);
const guardaFolga = (key, n) => { try { localStorage.setItem(key, String(n)); } catch (e) { /* sem armazenamento */ } };
const comFolga = (iso, n) => (iso && n ? addDays(iso, n) : iso);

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
  l.href = "https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&display=swap";
  document.head.appendChild(l);
}
/** Imagens da brochura ALTIS Residences (renders), na pasta img/. */
const IMG = { capa: "img/rc-edificio.jpg", zonas: "img/rc-piscina.jpg", fim: "img/rc-entrada.jpg" };
const CONTACTOS = { tel: "992 00 92", email: "sales@altis-residences.com", site: "www.altis-residences.com" };

const CSS = `
/* VOICE: relatório de cliente de um empreendimento de luxo: calmo, arejado, sem jargão de obra.
   IDEA: um caderno da ALTIS Residences, na linha da brochura: folha A4 a folha A4.
   PICTURE: capa com o render do edifício por cima e o azul-noite por baixo; a piscina a abrir as zonas comuns.
   COLOUR and TYPE: azul-noite #212830 e acobreado #d1883f da brochura, sobre branco; Montserrat (a letra da brochura), títulos em maiúsculas espaçadas.
   LAYOUT: folhas brancas sobre o fundo da app; no papel, uma secção por página, capa e contracapa a cheio. */
.rc-ops { display: flex; flex-direction: column; gap: 12px; margin-bottom: 18px; }
.rc-ops-l { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; }
.rc-dias { display: flex; flex-wrap: wrap; gap: 6px; }
.rc-dia { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); cursor: pointer; font-size: .9rem; }
.rc-dia.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, var(--surface)); font-weight: 600; }
.rc-dia input { margin: 0; }
.rc { --rc-n: #212830; --rc-ink: #1f2630; --rc-mut: #646b74; --rc-lin: #e3e1de; --rc-cu: #d1883f; --rc-bg2: #f3f2f0;
  display: flex; flex-direction: column; align-items: center; gap: 22px; color: var(--rc-ink); font-family: Montserrat, "Source Sans 3", system-ui, sans-serif; }
.rc-pg { background: #fff; width: 100%; max-width: 800px; min-height: 1060px; padding: 0 0 44px; box-shadow: 0 2px 18px rgba(20, 28, 40, .12); position: relative; overflow: hidden; }
.rc-in { padding: 0 48px; }
.rc-logo svg { width: 100%; height: auto; display: block; }
.rc-cap { font-weight: 600; letter-spacing: .16em; text-transform: uppercase; }
/* capa */
.rc-capa { background: var(--rc-n); color: #fff; display: grid; grid-template-rows: minmax(0, 54%) 1fr; padding: 0; }
.rc-capa-img { position: relative; overflow: hidden; }
.rc-capa-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
.rc-capa-img::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 4px; background: var(--rc-cu); }
.rc-capa-b { padding: 36px 48px 34px; display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto 1fr auto; gap: 18px 24px; }
.rc-capa-b .rc-logo { width: 170px; color: #fff; grid-column: 2; grid-row: 1; justify-self: end; }
.rc-capa-t { grid-column: 1; grid-row: 1 / 3; }
.rc-k { font-size: 12px; color: var(--rc-cu); margin: 0 0 14px; }
.rc-capa h1 { color: #fff; font-weight: 300; font-size: 44px; line-height: 1.08; margin: 0; }
.rc-capa h1 b { font-weight: 600; display: block; letter-spacing: .04em; }
.rc-capa-s { font-size: 15px; font-style: italic; color: rgba(255, 255, 255, .78); margin: 12px 0 0; }
.rc-capa-p { grid-column: 1 / -1; grid-row: 3; border-top: 1px solid rgba(209, 136, 63, .7); padding-top: 14px; display: flex; justify-content: space-between; gap: 8px 16px; flex-wrap: wrap; font-size: 13px; color: rgba(255, 255, 255, .78); }
.rc-capa-p b { color: #fff; font-weight: 600; }
/* faixa de título de cada secção */
.rc-sec { background: var(--rc-n); color: #fff; padding: 26px 48px 22px; margin-bottom: 30px; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 20px; align-items: end; border-bottom: 3px solid var(--rc-cu); }
.rc-sec h2 { color: #fff; margin: 0; font-size: 21px; line-height: 1.2; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; }
.rc-sec p { margin: 0; grid-column: 1; font-size: 13.5px; font-style: italic; color: rgba(255, 255, 255, .75); }
.rc-sec .rc-logo { width: 82px; color: #fff; grid-column: 2; grid-row: 1 / 3; align-self: center; }
.rc-banda { margin: -30px 0 28px; height: 250px; overflow: hidden; }
.rc-banda img { width: 100%; height: 100%; object-fit: cover; display: block; }
.rc h3 { font-size: 13px; font-weight: 600; letter-spacing: .14em; text-transform: uppercase; color: var(--rc-n); margin: 28px 0 12px; }
.rc-lead { color: var(--rc-mut); margin: 0 0 22px; font-size: 14.5px; max-width: 62ch; line-height: 1.55; }
.rc-hero { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 18px; align-items: stretch; margin: 4px 0 26px; }
.rc-big { background: var(--rc-bg2); border-left: 4px solid var(--rc-cu); padding: 22px 24px; display: flex; flex-direction: column; justify-content: center; gap: 8px; }
.rc-big .rc-k { margin: 0; }
.rc-big b { color: var(--rc-n); font-size: 40px; font-weight: 300; line-height: 1.05; text-wrap: balance; }
.rc-big span.rc-d { color: var(--rc-mut); font-size: 14px; }
.rc-kpis { display: grid; gap: 10px; }
.rc-kpi { border: 1px solid var(--rc-lin); padding: 12px 16px; display: flex; flex-direction: column; gap: 2px; }
.rc-kpi span { font-size: 12.5px; color: var(--rc-mut); }
.rc-kpi b { font-size: 24px; font-weight: 500; line-height: 1.15; color: var(--rc-n); }
.rc-kpi small { font-size: 12.5px; color: var(--rc-mut); }
.rc-t { width: 100%; border-collapse: collapse; font-size: 13.5px; }
.rc-t th { text-align: left; font-weight: 600; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: var(--rc-mut); padding: 0 8px 8px 0; border-bottom: 1.5px solid var(--rc-n); }
.rc-t th:last-child, .rc-t td:last-child { text-align: right; padding-right: 0; white-space: nowrap; }
.rc-t td { padding: 8px 8px 8px 0; border-bottom: 1px solid var(--rc-lin); vertical-align: middle; }
.rc-t tr.rc-g td { text-align: left !important; padding-top: 18px; font-weight: 600; font-size: 12.5px; color: var(--rc-n); border-bottom-color: var(--rc-cu); }
.rc-t tr { break-inside: avoid; }
.rc-av { display: flex; align-items: center; gap: 10px; min-width: 150px; }
.rc-bar { height: 5px; background: var(--rc-bg2); border-radius: 3px; overflow: hidden; flex: 1; }
.rc-bar i { display: block; height: 100%; background: var(--rc-cu); }
.rc-av b { font-variant-numeric: tabular-nums; min-width: 3.2em; text-align: right; font-weight: 600; }
.rc-feitos { margin: 0; color: var(--rc-mut); font-size: 13.5px; line-height: 1.75; }
.rc-nota { margin-top: 26px; font-size: 12px; color: var(--rc-mut); border-top: 1px solid var(--rc-lin); padding-top: 12px; font-style: italic; }
.rc-vist h3 { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; border-bottom: 1px solid var(--rc-cu); padding-bottom: 6px; }
.rc-vist h3 small { font-weight: 400; font-size: 12px; letter-spacing: 0; text-transform: none; color: var(--rc-mut); }
.rc-fotos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.rc-fotos.z { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.rc-fotos figure { margin: 0; break-inside: avoid; }
.rc-fotos img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; background: var(--rc-bg2); }
.rc-fotos figcaption { font-size: 12px; color: var(--rc-mut); margin-top: 5px; line-height: 1.3; }
.rc-zona { border-top: 1.5px solid var(--rc-n); padding-top: 16px; margin-top: 28px; }
.rc-zona:first-of-type { margin-top: 4px; }
.rc-zh { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; margin-bottom: 12px; }
.rc-zh h3 { margin: 0; }
.rc-zh-n { display: flex; flex-direction: column; text-align: right; }
.rc-zh-n b { font-size: 20px; font-weight: 500; color: var(--rc-n); line-height: 1.1; }
.rc-zh-n span { font-size: 12px; color: var(--rc-mut); }
.rc-vazio { color: var(--rc-mut); font-style: italic; }
/* contracapa */
.rc-fim { background: var(--rc-n); color: #fff; display: grid; grid-template-rows: minmax(0, 46%) 1fr; padding: 0; }
.rc-fim-b { padding: 40px 48px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 14px; }
.rc-fim-b .rc-logo { width: 190px; color: #fff; }
.rc-fim-b h2 { color: #fff; margin: 8px 0 0; font-size: 26px; font-weight: 600; letter-spacing: .22em; }
.rc-fim-b .rc-tag { margin: 0; font-style: italic; color: var(--rc-cu); font-size: 14px; letter-spacing: .06em; }
.rc-fim-c { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 22px; font-size: 13px; color: rgba(255, 255, 255, .85); border-top: 1px solid rgba(209, 136, 63, .7); padding-top: 14px; margin-top: 6px; }
.rc-fim-n { font-size: 10.5px; color: rgba(255, 255, 255, .5); max-width: 60ch; margin: 8px 0 0; line-height: 1.5; }
.rc-t tbody.rc-tb, .rc-junto { break-inside: avoid; }
.rc h3, .rc-zh, .rc-t thead, .rc-sec, .rc-banda { break-after: avoid; }
@media (max-width: 700px) {
  .rc-pg { min-height: 0; padding-bottom: 28px; }
  .rc-in { padding: 0 18px; }
  .rc-capa, .rc-fim { min-height: 640px; }
  .rc-capa-b { padding: 24px 20px; grid-template-columns: minmax(0, 1fr); }
  .rc-capa-b .rc-logo { grid-column: 1; grid-row: auto; justify-self: start; width: 130px; }
  .rc-capa-t { grid-column: 1; grid-row: auto; }
  .rc-capa h1 { font-size: 32px; }
  .rc-sec { padding: 20px 18px 16px; }
  .rc-sec h2 { font-size: 17px; }
  .rc-banda { height: 170px; }
  .rc-hero { grid-template-columns: minmax(0, 1fr); }
  .rc-big b { font-size: 32px; }
  .rc-fotos.z { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .rc-av { min-width: 90px; }
  .rc-fim-b { padding: 28px 20px; }
}
@page capa { size: A4; margin: 14mm 12mm 16mm; @bottom-right { content: none; } }
@media print {
  .rc { display: block; gap: 0; }
  .rc-pg { box-shadow: none; max-width: none; min-height: 0; padding: 0; break-before: page; overflow: visible; }
  .rc-pg:first-child { break-before: auto; }
  .rc-in { padding: 0; }
  .rc-sec { margin: 0 0 26px; padding: 7mm 6mm 6mm; }
  .rc-banda { margin: -26px 0 22px; height: 62mm; }
  /* capa e contracapa: as mesmas margens das outras folhas (o Chrome mede a largura pela primeira e corta o que sai da margem), a ocupar a folha toda */
  .rc-capa, .rc-fim { page: capa; margin: 0; width: auto; height: 266mm; break-after: page; overflow: hidden; }
  .rc-capa + .rc-pg { break-before: auto; }
  .rc-capa-b { padding: 12mm 16mm 12mm; }
  .rc-pg, .rc-sec, .rc-big, .rc-bar, .rc-bar i, .rc-capa-img::after { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

const secao = (titulo, sub) => `<header class="rc-sec"><h2>${esc(titulo)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}<span class="rc-logo">${LOGO_ALTIS}</span></header>`;
const avHTML = (p) => `<span class="rc-av"><span class="rc-bar"><i style="width:${p}%"></i></span><b>${p}%</b></span>`;
function tabelaFalta(xs, curta, folga = 0) {
  if (!xs.length) return `<p class="rc-vazio">Não há trabalhos por concluir.</p>`;
  const linhas = (lista) => lista.map(({ a, r }) => `<tr><td>${esc(nomeAtiv(a))}</td><td>${avHTML(pctCliente(a, r))}</td><td>${r.provFim || r.fim ? esc(fd(comFolga(r.provFim || r.fim, folga), true)) : "a definir"}</td></tr>`).join("");
  const grupos = curta ? `<tbody>${linhas(xs.slice().sort((p, q) => String(p.r.provFim || "").localeCompare(String(q.r.provFim || ""))))}</tbody>`
    : porGrupo(xs).map((g) => `<tbody class="${g.xs.length <= 12 ? "rc-tb" : ""}"><tr class="rc-g"><td colspan="3">${esc(g.nome)}</td></tr>${linhas(g.xs)}</tbody>`).join("");
  return `<table class="rc-t"><thead><tr><th>Trabalho</th><th>Avanço</th><th>Conclusão prevista</th></tr></thead>${grupos}</table>`;
}
const figura = (f) => { const a = S.acts[f.ativ]; return `<figure><img src="${esc(f.data)}" alt="${esc(a ? nomeAtiv(a) : "Fotografia da obra")}"><figcaption>${esc(a ? nomeAtiv(a) : "")}</figcaption></figure>`; };

/** O documento todo (capa, apartamento, fotografias, zonas comuns, contracapa). fotos: { dia: { ap: [...], zonas: { id: [...] } } } */
export function relatorioClienteHTML(u, { dias, max, zonas, fotos, folga = FOLGA_PADRAO, folgaZc = FOLGA_ZC_PADRAO }) {
  const fAp = Math.max(0, Math.round(Number(folga) || 0)), fZc = Math.max(0, Math.round(Number(folgaZc) || 0));
  const hoje = S.hoje, R = resumoCliente(u), an = andarDe(u);
  if (R.fim) R.fim = comFolga(R.fim, fAp);
  const lim = (xs) => (max ? xs.slice(0, max) : xs);
  const casa = u.tipo === "Loja" ? "espaço" : "apartamento";
  const capa = `<section class="rc-pg rc-capa">
    <div class="rc-capa-img"><img src="${IMG.capa}" alt="ALTIS Residences, o edifício"></div>
    <div class="rc-capa-b">
      <div class="rc-capa-t"><p class="rc-k rc-cap">Relatório de acompanhamento da obra</p><h1>${u.tipo === "Loja" ? "Loja" : "Apartamento"}<b>${esc(u.id)}</b></h1><p class="rc-capa-s">${esc(an.l)}</p></div>
      <div class="rc-logo">${LOGO_ALTIS}</div>
      <div class="rc-capa-p"><span>Ponto de situação a <b>${esc(dataLonga(hoje))}</b></span>${R.fim ? `<span>Conclusão prevista <b>${esc(mesAno(R.fim))}</b></span>` : ""}<span>${LOCAL}</span></div>
    </div></section>`;
  const sit = `<section class="rc-pg">${secao(`O seu ${casa}`, `Trabalhos de acabamento · ${tituloU(u)}`)}<div class="rc-in">
    <p class="rc-lead">Ponto de situação dos trabalhos de acabamento no seu ${casa}, ${esc(ondeU(u))}, a ${esc(dataLonga(hoje))}.</p>
    <div class="rc-hero">
      <div class="rc-big"><span class="rc-k rc-cap">Conclusão prevista</span><b>${R.fim ? esc(mesAno(R.fim)) : "Concluído"}</b>${R.fim ? `<span class="rc-d">${esc(dataLonga(R.fim))}</span>` : ""}</div>
      <div class="rc-kpis">
        <div class="rc-kpi"><span>Trabalhos de acabamento por concluir</span><b>${R.falta.length}</b>${R.emCurso ? `<small>${pl(R.emCurso, "já em curso", "já em curso")}</small>` : ""}</div>
        <div class="rc-kpi"><span>Trabalhos de acabamento concluídos</span><b>${R.feitos.length}</b></div>
      </div>
    </div>
    <h3>Trabalhos por concluir</h3>${tabelaFalta(R.falta, false, fAp)}
    ${R.feitos.length ? `<h3>Já concluídos</h3><p class="rc-feitos">${R.feitos.map(({ a }) => esc(nomeAtiv(a))).join(" · ")}</p>` : ""}
    <p class="rc-nota">As datas indicadas são previsões à data deste relatório e podem ajustar-se com o avanço da obra. O avanço de cada trabalho é o último registado em obra.</p></div></section>`;
  const diasAp = dias.filter((d) => fotos[d] && fotos[d].ap.length);
  const fotosAp = `<section class="rc-pg">${secao(`Fotografias do ${casa}`, "Registos das vistorias à obra, da mais recente para a mais antiga")}<div class="rc-in">
    ${diasAp.length ? diasAp.map((d) => { const fs = fotos[d].ap, n = Math.min(fs.length, max || fs.length); return `<div class="rc-vist ${n <= 4 ? "rc-junto" : ""}"><h3>Vistoria de ${esc(dataLonga(d))}<small>${pl(n, "fotografia", "fotografias")}</small></h3><div class="rc-fotos">${lim(fs).map(figura).join("")}</div></div>`; }).join("")
      : `<p class="rc-vazio">Não há fotografias ${dias.length ? "nas vistorias escolhidas" : "escolhidas"}.</p>`}</div></section>`;
  const zs = zonas ? zonasDe(u) : [];
  const zonasHTML = zs.length ? `<section class="rc-pg">${secao("Zonas comuns e exteriores", "As partes do edifício que também vai usar")}
    <div class="rc-banda"><img src="${IMG.zonas}" alt="ALTIS Residences, a piscina e os espaços verdes"></div><div class="rc-in">
    <p class="rc-lead">${esc(zs.map(nomeZona).join(", ").replace(/, ([^,]*)$/, " e $1"))}: o que falta concluir e quando.</p>
    ${zs.map((z) => {
      const Z = resumoCliente(z); if (Z.fim) Z.fim = comFolga(Z.fim, fZc);
      const fz = dias.flatMap((d) => (fotos[d] && fotos[d].zonas[z.id]) || []).slice(0, 6);
      return `<div class="rc-zona ${Z.falta.length <= 12 ? "rc-junto" : ""}"><div class="rc-zh"><h3>${esc(nomeZona(z))}</h3><div class="rc-zh-n"><b>${Z.fim ? esc(fd(Z.fim, true)) : "Concluído"}</b><span>conclusão prevista</span></div></div>
        ${fz.length ? `<div class="rc-fotos z" style="margin-bottom:14px">${fz.map(figura).join("")}</div>` : ""}${tabelaFalta(Z.falta, true, fZc)}</div>`;
    }).join("")}
    <p class="rc-nota">As datas indicadas são previsões à data deste relatório e podem ajustar-se com o avanço da obra.</p></div></section>` : "";
  const fim = `<section class="rc-pg rc-fim">
    <div class="rc-capa-img"><img src="${IMG.fim}" alt="ALTIS Residences, a entrada"></div>
    <div class="rc-fim-b"><div class="rc-logo">${LOGO_ALTIS}</div><h2>Obrigado</h2><p class="rc-tag">Um conceito de luxo e harmonia</p>
      <div class="rc-fim-c"><span>${CONTACTOS.tel}</span><span>${CONTACTOS.email}</span><span>${CONTACTOS.site}</span></div>
      <p class="rc-fim-n">As imagens do edifício são meramente ilustrativas. As fotografias das vistorias mostram a obra no dia indicado.</p></div></section>`;
  return `<div class="rc">${capa}${sit}${fotosAp}${zonasHTML}${fim}</div>`;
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

export function abrirRelCliente(uid) { ui.relCli = { u: uid, dias: null, max: 12, zonas: true, folga: folgaGuardada(), folgaZc: folgaZcGuardada() }; location.hash = "#relcli"; }

export function relClienteView() {
  const st = ui.relCli || (ui.relCli = { u: "", dias: null, max: 12, zonas: true, folga: folgaGuardada(), folgaZc: folgaZcGuardada() });
  if (st.folga == null) st.folga = folgaGuardada();
  if (st.folgaZc == null) st.folgaZc = folgaZcGuardada();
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
        <label class="f">Dias a somar ao apartamento<input class="inp" id="rcFolga" type="number" inputmode="numeric" min="0" max="365" step="1" value="${st.folga}" style="width:7em"></label>
        ${zonasDe(u).length ? `<label class="f">Dias a somar às zonas comuns e gerais<input class="inp" id="rcFolgaZc" type="number" inputmode="numeric" min="0" max="365" step="1" value="${st.folgaZc}" style="width:7em"></label>` : ""}
        ${zonasDe(u).length ? `<label class="check"><input type="checkbox" id="rcZc" ${st.zonas ? "checked" : ""}><span>Incluir as zonas comuns (${esc(zonasDe(u).map(nomeZona).join(", "))})</span></label>` : ""}</div>
      <div><b>Vistorias com fotografias</b> <span class="note" id="rcDiasN"></span><div class="rc-dias" id="rcDias"><span class="note">A carregar as fotografias...</span></div></div>
      <p class="note">O cliente vê o avanço de cada trabalho (o mais alto entre o empreiteiro e o fiscal) e as datas previstas com dias somados: mais <b id="rcFolgaN">${st.folga}</b> dias no apartamento (cada trabalho e a conclusão do apartamento)${zonasDe(u).length ? ` e mais <b id="rcFolgaZcN">${st.folgaZc}</b> dias nas zonas comuns e gerais` : ""}. Os dias a somar não aparecem no relatório e ficam lembrados neste dispositivo; por defeito são ${FOLGA_PADRAO} e ${FOLGA_ZC_PADRAO}. Atrasos, equipas, pendentes e comentários da fiscalização não aparecem.</p>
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
      const campoFolga = (id, campo, key, idN) => {
        const fg = $(id); if (!fg) return;
        fg.oninput = () => { const v = fg.value.trim(), n = Math.round(+v); if (v === "" || !Number.isFinite(n) || n < 0 || n > 365) return; st[campo] = n; guardaFolga(key, n); const b = $(idN); if (b) b.textContent = n; desenha(); };
        fg.onchange = () => { const n = Math.round(+fg.value); if (fg.value.trim() === "" || !Number.isFinite(n) || n < 0) fg.value = st[campo]; else if (n > 365) { fg.value = 365; fg.oninput(); } };
      };
      campoFolga("#rcFolga", "folga", FOLGA_KEY, "#rcFolgaN");
      campoFolga("#rcFolgaZc", "folgaZc", FOLGA_ZC_KEY, "#rcFolgaZcN");
      let fotos = {}, todos = [];
      try { fotos = await carregarFotos(u); } catch (e) { fotos = {}; }
      if (!$("#rcDoc") || ui.relCli !== st || st.u !== u.id) return; // mudou de ecrã entretanto
      todos = Object.keys(fotos).sort().reverse();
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
        const doc = $("#rcDoc"); if (!doc || !st.dias) return; // ainda a carregar as fotografias
        doc.innerHTML = relatorioClienteHTML(u, { dias: todos.filter((d) => st.dias.has(d)), max: st.max, zonas: st.zonas, fotos, folga: st.folga, folgaZc: st.folgaZc });
      }
      desenhaDias(); desenha();
    },
  };
}
