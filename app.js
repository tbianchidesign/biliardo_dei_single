(() => {
const app = document.getElementById('app');
const IT = 'it-IT';
const MAIUSC = k => NOMI[k].toUpperCase();
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plur = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;
const segno = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0';
const unisci = a => a.length === 3 ? 'Tutti' : a.map(k => NOMI[k]).join(' e ');

// ---------- date ----------
const due = n => String(n).padStart(2, '0');
const oggi = () => { const d = new Date(); return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`; };
const dataCorta = s => `${s.slice(8)}/${s.slice(5, 7)}/${s.slice(2, 4)}`;
const dataLunga = s => {
  const d = new Date(s + 'T12:00'), vecchia = Date.now() - d > 200 * 864e5;
  const t = d.toLocaleDateString(IT, { weekday: 'long', day: 'numeric', month: 'long', ...(vecchia && { year: 'numeric' }) });
  return t[0].toUpperCase() + t.slice(1);
};

// ---------- dati ----------
const CHIAVE = 'biliardo-partite', PROVA = !SCRIPT_URL;
const valida = p => p && GIOCATORI.includes(p.vince) && GIOCATORI.includes(p.perde) && p.vince !== p.perde && /^\d{4}-\d\d-\d\d$/.test(p.data) && p.id;
let partite = null, giro = 0;
try { const c = JSON.parse(localStorage.getItem(CHIAVE)); if (Array.isArray(c)) partite = c.filter(valida); } catch {}
if (PROVA && !partite) partite = [];

function ricevi(nuove) {
  nuove = nuove.filter(valida);
  const cambiate = JSON.stringify(nuove) !== JSON.stringify(partite);
  partite = nuove;
  try { localStorage.setItem(CHIAVE, JSON.stringify(partite)); } catch {}
  return cambiate;
}
async function chiama(corpo) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
  try {
    // text/plain: così il browser non fa la richiesta preliminare, che Apps Script non gestisce
    const r = await fetch(SCRIPT_URL, corpo
      ? { method: 'POST', body: JSON.stringify(corpo), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: stop.signal }
      : { cache: 'no-store', signal: stop.signal });
    const j = await r.json();
    if (!j.ok) throw new Error(j.errore);
    return j.partite;
  } finally { clearTimeout(t); }
}
function inProva(q) {
  const p = { id: q.id, data: q.data, vince: q.vince, perde: q.perde };
  if (q.azione === 'elimina') return partite.filter(x => x.id !== q.id);
  return q.azione === 'aggiungi' ? [...partite, p] : partite.map(x => x.id === q.id ? p : x);
}
async function aggiorna() {
  if (PROVA || schermo) { if (schermo?.tipo !== 'carico') return; }
  const mio = ++giro;
  try {
    const nuove = await chiama();
    if (mio !== giro) return; // nel frattempo è partito un salvataggio
    const cambiate = ricevi(nuove);
    if (schermo?.tipo === 'carico') { schermo = null; disegna(); }
    else if (cambiate && !schermo && !bozza && document.activeElement?.id !== 'data') disegna();
  } catch {
    if (mio === giro && !partite) { schermo = { tipo: 'errore-carico' }; disegna(); }
  }
}
async function salva(q, ritorno) {
  giro++;
  schermo = { tipo: 'salvo' }; disegna();
  try {
    ricevi(PROVA ? inProva(q) : await chiama(q));
    schermo = { tipo: 'salvato' }; disegna();
    vincitore = null; bozza = null;
    setTimeout(() => { schermo = null; vai(ritorno); }, 1000);
  } catch {
    schermo = { tipo: 'errore', q, ritorno }; disegna();
  }
}
const nuovoId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);

// ---------- stato ----------
let vincitore = null;   // Home, secondo step
let giorno = null;      // data scelta a mano; null = oggi
let bozza = null;       // partita in modifica
let schermo = null;     // messaggio a tutto schermo
if (!partite) schermo = { tipo: 'carico' };

// ---------- pezzi ----------
const menu = qui => `<nav class="menu">${[['stats', 'STATS'], ['home', 'HOME'], ['storia', 'STORIA']].map(([v, t]) => `<button data-vai="${v}" class="${v === qui ? 'scelto' : ''}"${v === qui ? ' aria-current="page"' : ''}>${t}</button>`).join('')}</nav>`;
const testa = (qui, sotto = '') => `<header>${menu(qui)}${sotto}</header>`;
const titolo = '<h1>Biliardo dei single</h1>';
const bilie = (azione, { spento, scelto } = {}) => `<div class="bilie">${GIOCATORI.map(k => `<button class="giocatore ${k}" data-${azione}="${k}"${k === spento ? ' disabled' : ''}${scelto !== undefined ? ` aria-pressed="${k === scelto}"` : ''}><span class="bilia"></span><span class="nome${k === scelto ? ' scelto' : ''}">${MAIUSC(k)}</span></button>`).join('')}</div>`;
const campoData = v => `<span class="data">Data: ${dataCorta(v)} <span class="link">modifica</span><input type="date" id="data" value="${v}" max="2099-12-31" aria-label="Data della partita"></span>`;
const frase = p => `${MAIUSC(p.vince)} batte ${MAIUSC(p.perde)}`;
const riga = (a, b) => `<div class="riga"><span>${a}</span><span>${b}</span></div>`;
const tre = v => `<div class="tre">${v.map(([n, t]) => `<div><span class="numero">${n}</span><span>${t}</span></div>`).join('')}</div>`;
const colonne = (v, min) => `grid-template-columns:${v.map(n => `minmax(${min}px,${n}fr)`).join(' ')}`;
const duello = (a, b, x, y) => `<div class="duello">${riga(NOMI[a], NOMI[b])}<div class="barre" style="${colonne(x + y ? [x, y] : [1, 1], 36)}"><span class="barra ${a}">${x}</span><span class="barra ${b}">${y}</span></div></div>`;
const messaggio = (testo, azioni = '') => `<div class="messaggio" role="status"><div><p>${testo}</p>${azioni && `<div class="azioni">${azioni}</div>`}</div></div>`;
const link = (t, d) => `<button class="link" ${d}>${t}</button>`;
const vuoto = 'Non è stata giocata\nnessuna partita';

function podio(T) {
  const zero = !T.partite.length, [uno, dueP, tre] = T.classifica, ALT = { 1: 177, 2: 118, 3: 59 };
  return `<div class="podio">${[dueP, uno, tre].map(k => { const n = T.giocatori[k].posto; return `<div class="posto ${k}"><div class="gradino numero" style="height:${zero ? 177 : ALT[n]}px">${zero ? '-' : n}</div><span>${MAIUSC(k)}</span></div>`; }).join('')}</div>`;
}

function grafico(T) {
  const L = Math.max(280, Math.min(innerWidth, 430) - 40), n = T.partite.length, max = Math.max(...GIOCATORI.map(k => T.giocatori[k].record));
  let passo = 1; for (const b of [1, 2, 5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250, 500, 1000, 5000]) { passo = b; if (b * 2 >= max) break; }
  const X = i => 40 + i / n * (L - 130), Y = v => 174 - v / (passo * 2) * 160;
  let s = '';
  for (const v of [passo * 2, passo, 0]) s += `<line x1="32" x2="${L - 90}" y1="${Y(v)}" y2="${Y(v)}" stroke="#fff" opacity="${v ? .2 : .5}"/><text x="18" y="${Y(v) + 5.5}" text-anchor="end">${v}</text>`;
  const dietro = [...T.classifica].reverse();
  for (const k of dietro) {
    const p = T.giocatori[k].linea.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    s += `<g fill="none" stroke-linejoin="round" stroke-linecap="round"><polyline points="${p}" stroke="#fff" stroke-width="7"/><polyline points="${p}" stroke="var(--${k})" stroke-width="5"/></g><circle cx="${X(n)}" cy="${Y(T.giocatori[k].punti)}" r="8" fill="var(--${k})" stroke="#fff"/>`;
  }
  // nomi alla fine delle linee, distanziati se i punti sono vicini
  const e = T.classifica.map(k => ({ k, y: Y(T.giocatori[k].punti) }));
  for (let i = 1; i < 3; i++) e[i].y = Math.max(e[i].y, e[i - 1].y + 20);
  const troppo = e[2].y - 180; if (troppo > 0) { e[2].y -= troppo; for (let i = 1; i >= 0; i--) e[i].y = Math.min(e[i].y, e[i + 1].y - 20); }
  for (const { k, y } of e) s += `<text x="${L - 68}" y="${y + 5.5}">${NOMI[k]}</text>`;
  return `<div class="grafico"><svg viewBox="0 0 ${L} 190" role="img" aria-label="Punti di ogni giocatore partita dopo partita">${s}</svg><div class="legenda base"><span>Inizio</span><span>${plur(n, 'partita', 'partite')}</span></div></div>`;
}

// ---------- pagine ----------
function paginaHome(T) {
  const ultima = T.partite[T.partite.length - 1];
  return testa('home', titolo) +
    `<section class="inserimento"><div class="domanda riga base">${vincitore
      ? `<span>${NOMI[vincitore]} ha vinto contro?</span>${link('Annulla', 'data-annulla')}`
      : `<span>Chi ha vinto?</span>${campoData(giorno || oggi())}`}</div>${bilie('bilia', { spento: vincitore })}</section>
    <section><h2>Classifica</h2>${podio(T)}</section>` +
    (ultima ? `<section><h2>Ultima partita</h2><div class="elenco"><div class="riga"><span>${frase(ultima)}</span>${link('Elimina', `data-vai="elimina_home_${esc(ultima.id)}"`)}</div></div></section>` : '') +
    (PROVA ? '<p class="prova base">Sito in prova: le partite restano solo su questo dispositivo.</p>' : '');
}

function selettore(qui) {
  return `<nav class="selettore base">${['generali', ...GIOCATORI].map(k => `<button data-vai="${k === 'generali' ? 'stats' : 'stats_' + k}" class="${k === qui ? 'scelto' : ''}"${k === qui ? ' aria-current="page"' : ''}>${NOMI[k] || 'Generali'}</button>`).join('')}</nav>`;
}

function paginaStats(T) {
  const G = T.giocatori, vs = c => `${NOMI[c.a]} vs ${NOMI[c.b]}`;
  const nMax = Math.max(...T.coppie.map(c => c.n)), nMin = Math.min(...T.coppie.map(c => c.n));
  const scontro = (t, n) => `<div><p class="base" style="margin-bottom:6px">${t}</p>${riga(T.coppie.filter(c => c.n === n).map(vs).join('<br>'), plur(n, 'partita', 'partite'))}</div>`;
  return testa('stats', selettore('generali')) +
    `<section><h2>Punti</h2>${tre(GIOCATORI.map(k => [G[k].punti, MAIUSC(k)]))}</section>
    <section><h2>Andamento</h2>${grafico(T)}</section>
    <section><h2>1 contro 1</h2><div class="elenco largo">${T.coppie.map(c => duello(c.a, c.b, c.vinteA, c.vinteB)).join('')}</div></section>
    <section><h2>Scontri</h2><div class="elenco largo">${nMax === nMin
      ? riga('Tutti pari', plur(nMax, 'partita', 'partite') + ' a coppia')
      : scontro('Più frequente', nMax) + scontro('Meno frequente', nMin)}</div></section>
    <section><h2>Goat della giornata</h2><div class="elenco">${GIOCATORI.map(k => riga(NOMI[k], plur(G[k].goat, 'giornata', 'giornate'))).join('')}</div></section>
    <section><h2>Numeri</h2><div class="elenco">${riga('Partite giocate', T.partite.length)}${riga('Serate di biliardo', T.giorni.length)}${riga('Streak più lunga', `${unisci(T.streak.chi)}, ${plur(T.streak.n, 'vittoria', 'vittorie')}`)}${riga('Sorpassi in testa', T.sorpassi)}</div></section>`;
}

function paginaPersonale(T, k) {
  const g = T.giocatori[k], n = g.vinte + g.perse, pv = n ? Math.round(g.vinte / n * 100) : 0;
  const barre = !n ? '<span class="barra vinta">-</span>'
    : (g.vinte ? `<span class="barra vinta">${pv}%</span>` : '') + (g.perse ? `<span class="barra persa">${100 - pv}%</span>` : '');
  const parti = [g.vinte, g.perse].filter(Boolean);
  return testa('stats', selettore(k)) +
    `<section><h2>${NOMI[k]}</h2>${tre([[g.punti, g.punti === 1 ? 'PUNTO' : 'PUNTI'], [g.posto + '°', 'POSTO'], [n, n === 1 ? 'PARTITA' : 'PARTITE']])}</section>
    <section><h2>Win rate</h2><div class="elenco"><div class="duello">${riga(plur(g.vinte, 'vinta', 'vinte'), plur(g.perse, 'persa', 'perse'))}<div class="barre" style="${colonne(parti.length ? parti : [1], 62)}">${barre}</div></div></div></section>
    ${n ? `<section><h2>Ultime 5</h2><div class="ultime">${g.esiti.slice(-5).reverse().map(e => `<span class="${e === 'V' ? 'vinta' : 'persa'}" aria-label="${e === 'V' ? 'Vinta' : 'Persa'}">${e}</span>`).join('')}</div></section>` : ''}
    <section><h2>Avversari</h2><div class="elenco largo">${g.contro.map(c => duello(k, c.chi, c.vinte, c.perse)).join('')}</div></section>
    <section><h2>Numeri</h2><div class="elenco">${riga('Avversario più tosto', g.tosto.length ? unisci(g.tosto) : '-')}${riga('Goat della giornata', plur(g.goat, 'volta', 'volte'))}${riga('Miglior giornata', g.migliore === null ? '-' : `${segno(g.migliore)} ${Math.abs(g.migliore) === 1 ? 'punto' : 'punti'}`)}${riga('Record all time', plur(g.record, 'punto', 'punti'))}${riga('Streak più lunga', plur(g.streak, 'vittoria', 'vittorie'))}</div></section>`;
}

function paginaStoria(T) {
  return testa('storia') + [...T.giorni].reverse().map(g => `<section><h2>${dataLunga(g.data)}</h2>${tre(GIOCATORI.map(k => [segno(g.punti[k]), MAIUSC(k)]))}<div class="elenco">${[...g.partite].reverse().map(p => `<div class="riga"><span>${frase(p)}</span>${link('Modifica', `data-vai="modifica_${esc(p.id)}" aria-label="Modifica ${frase(p)}"`)}</div>`).join('')}</div></section>`).join('');
}

function paginaModifica() {
  return testa('storia') + `<section class="modifica"><h2>Modifica partita</h2>
    <div class="inserimento" style="display:grid"><div class="domanda riga base"><span>Chi ha vinto?</span>${campoData(bozza.data)}</div>${bilie('vince', { scelto: bozza.vince })}</div>
    <div class="inserimento" style="display:grid"><div class="domanda base">Chi ha perso?</div>${bilie('perde', { scelto: bozza.perde, spento: bozza.vince })}</div></section>
    <div class="domanda riga">${link('Elimina', `data-vai="elimina_storia_${esc(bozza.id)}"`)}${link('Salva', 'data-salva')}</div>`;
}

const MESSAGGI = {
  carico: () => messaggio('Caricamento...'),
  salvo: () => messaggio('Salvataggio in corso...'),
  salvato: () => messaggio('Salvataggio riuscito'),
  errore: () => messaggio('Salvataggio non riuscito', link('Riprova', 'data-riprova')),
  'errore-carico': () => messaggio('Caricamento non riuscito', link('Riprova', 'data-ricarica'))
};

// ---------- navigazione ----------
// Gli indirizzi sono: #home #stats #stats_tromb #storia #modifica_ID #elimina_home_ID
const dove = () => location.hash.slice(1) || 'home';
function vai(v) { if (dove() === v) { disegna(); scrollTo(0, 0); } else location.hash = v; }

let ultimaPagina = '';
function disegna() {
  let v = dove(), html;
  if (schermo) html = testa('home', titolo) + MESSAGGI[schermo.tipo]();
  else {
    const T = calcola(partite), [pag, a, ...resto] = v.split('_');
    const trova = id => partite.find(p => p.id === id);
    if (pag !== 'modifica' && pag !== 'elimina') bozza = null;
    if (pag !== 'home') vincitore = null;
    if (pag === 'stats') html = !T.partite.length ? testa('stats') + messaggio(vuoto) : GIOCATORI.includes(a) ? paginaPersonale(T, a) : paginaStats(T);
    else if (pag === 'storia') html = T.partite.length ? paginaStoria(T) : testa('storia') + messaggio(vuoto);
    else if (pag === 'modifica' && trova([a, ...resto].join('_'))) {
      const p = trova([a, ...resto].join('_'));
      if (bozza?.id !== p.id) bozza = { ...p };
      html = paginaModifica();
    } else if (pag === 'elimina' && trova(resto.join('_'))) {
      const id = resto.join('_');
      html = testa(a === 'home' ? 'home' : 'storia') + messaggio(`Sicuro di non fare una cagata?\n\nEliminare\n${frase(trova(id))}?`, link('Annulla', `data-vai="${a === 'home' ? 'home' : 'modifica_' + esc(id)}"`) + link('Elimina', `data-elimina="${esc(id)}" data-ritorno="${a === 'home' ? 'home' : 'storia'}"`));
    } else { v = 'home'; html = paginaHome(T); }
  }
  app.innerHTML = html;
  const pagina = schermo ? 'messaggio' : v;
  if (pagina !== ultimaPagina) scrollTo(0, 0);
  ultimaPagina = pagina;
}

app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.vai !== undefined) { if (schermo && schermo.tipo !== 'errore') return; schermo = null; if (d.vai === 'home') vincitore = null; vai(d.vai); }
  else if (d.annulla !== undefined) { vincitore = null; disegna(); }
  else if (d.bilia) {
    if (!vincitore) { vincitore = d.bilia; disegna(); }
    else salva({ azione: 'aggiungi', id: nuovoId(), data: giorno || oggi(), vince: vincitore, perde: d.bilia }, 'home');
  }
  else if (d.vince) { if (d.vince === bozza.perde) bozza.perde = bozza.vince; bozza.vince = d.vince; disegna(); }
  else if (d.perde) { bozza.perde = d.perde; disegna(); }
  else if (d.salva !== undefined) {
    const p = partite.find(p => p.id === bozza.id);
    if (p && ['data', 'vince', 'perde'].every(k => p[k] === bozza[k])) return vai('storia');
    salva({ azione: 'modifica', ...bozza }, 'storia');
  }
  else if (d.elimina) salva({ azione: 'elimina', id: d.elimina }, d.ritorno);
  else if (d.riprova !== undefined) salva(schermo.q, schermo.ritorno);
  else if (d.ricarica !== undefined) { schermo = { tipo: 'carico' }; disegna(); aggiorna(); }
});
// Data: il campo nativo del telefono è sopra la parola "modifica"
app.addEventListener('click', e => { if (e.target.id === 'data') try { e.target.showPicker(); } catch {} });
app.addEventListener('change', e => {
  if (e.target.id !== 'data') return;
  const v = e.target.value;
  if (bozza) { if (v) bozza.data = v; } else giorno = v && v !== oggi() ? v : null;
  disegna();
});

addEventListener('hashchange', () => { if (!schermo || schermo.tipo === 'errore') { schermo = null; disegna(); } });
let largo = innerWidth;
addEventListener('resize', () => { if (innerWidth !== largo) { largo = innerWidth; if (!schermo) disegna(); } });
// Se la pagina resta aperta oltre la mezzanotte, la data torna da sola a quella di oggi.
let giornata = oggi();
function nuovoGiorno() {
  if (giornata === oggi()) return;
  giornata = oggi(); giorno = null;
  if (!schermo && !bozza && dove() === 'home') disegna();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { nuovoGiorno(); aggiorna(); } });
setInterval(() => { nuovoGiorno(); if (!document.hidden && !vincitore) aggiorna(); }, 30000);

disegna();
aggiorna();
})();
