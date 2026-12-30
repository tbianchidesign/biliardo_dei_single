// Tutte le regole del torneo stanno qui. Nessun punteggio è salvato: si ricalcola dalle partite.
const PUNTI_VITTORIA = 2;
const PUNTI_SCONFITTA = 1; // punti persi, mai sotto zero
const GIOCATORI = ['tromb', 'eli', 'bucci'];
const NOMI = { tromb: 'Tromb', eli: 'Eli', bucci: 'Bucci' };
const COPPIE = [['tromb', 'bucci'], ['tromb', 'eli'], ['eli', 'bucci']];

// Per giornata, e dentro la giornata nell'ordine in cui sono nel foglio.
function ordina(partite) {
  return partite.map((p, i) => [p, i])
    .sort((a, b) => a[0].data < b[0].data ? -1 : a[0].data > b[0].data ? 1 : a[1] - b[1])
    .map(x => x[0]);
}

function calcola(elenco) {
  const partite = ordina(elenco);
  const G = {};
  for (const k of GIOCATORI) G[k] = { k, punti: 0, vinte: 0, perse: 0, linea: [0], esiti: [], streak: 0, inCorso: 0, record: 0, goat: 0, migliore: null };
  const coppie = COPPIE.map(([a, b]) => ({ a, b, vinteA: 0, vinteB: 0, n: 0 }));
  const giorni = [];
  let primo = null, sorpassi = 0;

  for (const p of partite) {
    const v = G[p.vince], s = G[p.perde];
    const persi = Math.min(s.punti, PUNTI_SCONFITTA);
    v.punti += PUNTI_VITTORIA; s.punti -= persi;
    v.vinte++; s.perse++;
    v.esiti.push('V'); s.esiti.push('S');
    v.inCorso++; s.inCorso = 0;
    v.streak = Math.max(v.streak, v.inCorso);
    v.record = Math.max(v.record, v.punti);
    for (const k of GIOCATORI) G[k].linea.push(G[k].punti);

    const c = coppie.find(c => (c.a === p.vince && c.b === p.perde) || (c.b === p.vince && c.a === p.perde));
    c.n++; c.a === p.vince ? c.vinteA++ : c.vinteB++;

    let g = giorni[giorni.length - 1];
    if (!g || g.data !== p.data) giorni.push(g = { data: p.data, partite: [], punti: { tromb: 0, eli: 0, bucci: 0 }, presenti: new Set() });
    g.partite.push(p);
    g.punti[p.vince] += PUNTI_VITTORIA; g.punti[p.perde] -= persi;
    g.presenti.add(p.vince).add(p.perde);

    const max = Math.max(...GIOCATORI.map(k => G[k].punti));
    const inTesta = GIOCATORI.filter(k => G[k].punti === max);
    if (inTesta.length === 1) {
      if (primo && primo !== inTesta[0]) sorpassi++;
      primo = inTesta[0];
    }
  }

  for (const g of giorni) {
    const max = Math.max(...[...g.presenti].map(k => g.punti[k]));
    for (const k of g.presenti) {
      if (g.punti[k] === max) G[k].goat++;
      if (G[k].migliore === null || g.punti[k] > G[k].migliore) G[k].migliore = g.punti[k];
    }
  }

  // Classifica: punti, poi percentuale di vittorie. Se sono uguali entrambi, stesso posto.
  const quota = k => { const g = G[k], n = g.vinte + g.perse; return n ? g.vinte / n : 0; };
  const classifica = [...GIOCATORI].sort((a, b) => G[b].punti - G[a].punti || quota(b) - quota(a));
  classifica.forEach((k, i) => {
    const prima = classifica[i - 1];
    G[k].posto = prima && G[prima].punti === G[k].punti && quota(prima) === quota(k) ? G[prima].posto : i + 1;
  });

  for (const k of GIOCATORI) {
    const contro = coppie.filter(c => c.a === k || c.b === k).map(c => ({
      chi: c.a === k ? c.b : c.a, vinte: c.a === k ? c.vinteA : c.vinteB, perse: c.a === k ? c.vinteB : c.vinteA, n: c.n
    })).sort((x, y) => y.n - x.n);
    G[k].contro = contro;
    const persi = contro.filter(c => c.perse), peggio = Math.max(...persi.map(c => c.perse / c.n));
    G[k].tosto = persi.filter(c => c.perse / c.n === peggio).map(c => c.chi);
  }

  const streak = Math.max(...GIOCATORI.map(k => G[k].streak));
  return { partite, giocatori: G, classifica, coppie, giorni, sorpassi, streak: { n: streak, chi: GIOCATORI.filter(k => G[k].streak === streak) } };
}

if (typeof module !== 'undefined') module.exports = { calcola, ordina };
