'use strict';
/* Datenschicht: alles liegt in IndexedDB auf dem Gerät. Beträge immer in Cent. */
const DB = {
  items: new Map(), db: null,
  open() {
    return new Promise((ok, no) => {
      const r = indexedDB.open(DBNAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' });
      r.onerror = () => no(r.error);
      r.onsuccess = () => {
        DB.db = r.result;
        const g = DB.db.transaction('items').objectStore('items').getAll();
        g.onerror = () => no(g.error);
        g.onsuccess = () => { g.result.forEach(i => DB.items.set(i.id, i)); ok(); };
      };
    });
  },
  /* Schreibt alles in einer Transaktion; der Speicherstand im RAM folgt erst nach Erfolg. */
  write({ put = [], del = [], clear = false }) {
    return new Promise((ok, no) => {
      const t = DB.db.transaction('items', 'readwrite'), s = t.objectStore('items');
      if (clear) s.clear();
      del.forEach(id => s.delete(id));
      put.forEach(i => s.put(i));
      t.onabort = t.onerror = () => no(t.error || new Error('Speichern abgebrochen'));
      t.oncomplete = () => {
        if (clear) DB.items.clear();
        del.forEach(id => DB.items.delete(id));
        put.forEach(i => DB.items.set(i.id, i));
        DB.dirty = true; ok();
      };
    });
  },
  all(t) { return [...DB.items.values()].filter(i => i.t === t); },
  get(id) { return DB.items.get(id); },
};
const uid = () => crypto.randomUUID();
const pad = n => String(n).padStart(2, '0');
const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => isoDay(new Date());
const thisMonth = () => today().slice(0, 7);
const shiftMonth = (m, n) => { const [y, k] = m.split('-').map(Number); return isoDay(new Date(y, k - 1 + n, 1)).slice(0, 7); };
const dayIn = (m, day) => { const [y, k] = m.split('-').map(Number); return `${m}-${pad(Math.min(day, new Date(y, k, 0).getDate()))}`; };

/* Startkategorien: [Name, [[Unterkategorie, Art], …]] – Art: fix, var, save */
const DEFAULT_CATS = [
  ['Wohnen', [['Miete (warm)', 'fix'], ['Strom & Heizung', 'fix'], ['Rundfunkbeitrag', 'fix'], ['Internet', 'fix'], ['Einrichtung', 'var']]],
  ['Lebenshaltung', [['Lebensmittel', 'var'], ['Drogerie', 'var'], ['Friseur', 'var'], ['Gesundheit', 'var']]],
  ['Mobilität', [['Kfz-Steuer', 'fix'], ['Kfz-Versicherung', 'fix'], ['Tanken', 'var'], ['Bahn & Taxi', 'var'], ['Auto Sonstiges', 'var']]],
  ['Versicherungen', [['Privathaftpflicht', 'fix'], ['Krankenversicherung', 'fix'], ['Zahnzusatz', 'fix'], ['Weitere Versicherung', 'fix']]],
  ['Freizeit', [['Essen gehen', 'var'], ['Kino & Events', 'var'], ['Urlaub', 'var']]],
  ['Finanzen', [['Depot & ETF', 'save'], ['Urlaubskasse', 'save'], ['Kontogebühren', 'fix'], ['Kreditrate', 'fix'], ['Tagesgeld', 'save'], ['Notgroschen', 'save'], ['Altersvorsorge', 'save']]],
  ['Verträge & Abos', [['Handy', 'fix'], ['Fitnessstudio', 'fix'], ['Streaming', 'fix'], ['Weitere Abos', 'fix']]],
  ['Sonstiges', [['Kleidung & Shopping', 'var'], ['Geschenke', 'var'], ['Verschiedenes', 'var']]],
];
const DEFAULT_EVCATS = ['Unterkunft', 'Essen & Trinken', 'Anreise & Transport', 'Eintritt & Tickets', 'Aktivitäten', 'Einkäufe', 'Weiteres'];
const DEFAULT_SRC = ['Gehalt', 'Einkünfte aus Selbstständigkeit', 'Sonstige'], DEFAULT_PAY = ['Karte', 'Bar', 'PayPal', 'Überweisung'];
const DEMO_WORDS = ['Wocheneinkauf', 'Supermarkt', 'Markt', 'Ticket', 'Taxi', 'Pizza', 'Mittagessen', 'Abend mit Freunden', 'Kino', 'Konzert', 'Geburtstag', 'Italien', 'Ferienwohnung', 'Zug', 'Restaurants', 'Museum', 'Ostsee', 'Hotel', 'Bahn', 'Bootstour', 'Wochenendtrip', 'Zugtickets', 'Abendessen', 'Umzug', 'Möbel', 'Transporter'];
const evcatItems = () => DEFAULT_EVCATS.map((name, i) => ({ id: 'evc-' + i, t: 'evcat', name: T(name), color: i + 1, order: i }));
function defaultItems() {
  const out = [];
  DEFAULT_CATS.forEach(([name, subs], i) => {
    const c = { id: 'cat-' + i, t: 'cat', name: T(name), color: i + 1, order: i };
    out.push(c);
    subs.forEach(([n, kind], j) => out.push({ id: `sub-${i}-${j}`, t: 'sub', cat: kind === 'save' ? 'cat-save' : c.id, name: T(n), kind, order: j, sug: true }));
  });
  out.push({ id: 'cat-save', t: 'cat', name: T('Sparen'), color: 0, order: 99, save: true });
  DEFAULT_SRC.forEach((name, i) => out.push({ id: 'src-' + i, t: 'src', name: T(name), order: i, ...(i === 2 ? { other: true } : {}) }));
  DEFAULT_PAY.forEach((name, i) => out.push({ id: 'pay-' + i, t: 'pay', name: T(name), order: i, misc: i > 1 }));
  return out;
}
/* Gleicht die mitgelieferten Namen an die gewählte Sprache an. Selbst vergebene Namen bleiben unverändert. */
async function syncLang() {
  const from = DB.get('meta-lang')?.lang || 'de'; if (from === LANG && DB.get('meta-lang')) return;
  const names = ['Sparen', ...DEFAULT_CATS.flatMap(([c, l]) => [c, ...l.map(s => s[0])]), ...DEFAULT_EVCATS, ...DEFAULT_SRC, ...DEFAULT_PAY], back = new Map([...DEMO_WORDS, ...names].map(k => [trIn(from, k), k])), to = n => back.has(n) ? T(back.get(n)) : n;
  const put = [{ id: 'meta-lang', t: 'meta', lang: LANG }];
  for (const i of DB.items.values()) {
    const own = ['cat', 'sub', 'src', 'pay', 'evcat'].includes(i.t) && (/^(cat|sub|src|pay|evc)-[\d-]+$/.test(i.id) || i.pot || i.other || i.save), n = { ...i };
    if (own || i.demo && i.t === 'event') n.name = to(i.name);
    if (i.demo && i.note) n.note = to(i.note);
    if (i.demo && i.tags) n.tags = i.tags.map(to);
    if (n.name !== i.name || n.note !== i.note || String(n.tags) !== String(i.tags)) put.push(n);
  }
  await DB.write({ put });
}
const isDefault = s => /^sub-\d+-\d+$/.test(s.id);
/* sug: true = Vorschlag, false = bewusst übernommen, fehlt = Altbestand */
function unusedSubs(items) {
  const refs = new Set(items.filter(i => i.t === 'tx' || i.t === 'fix').map(i => i.ref));
  return items.filter(s => s.t === 'sub' && s.sug === undefined && isDefault(s) && !s.pot && !s.arch && s.name.toLowerCase() !== 'urlaubskasse' && !refs.has(s.id)).map(s => ({ ...s, sug: true }));
}
/* Bis v19 lag Sparen als Unterkategorie zwischen den Ausgaben. Ab v20 hat es einen eigenen Bereich, dorthin ziehen alle alten Einträge um. */
function splitSave(items, tr) {
  const subs = items.filter(i => i.t === 'sub'), save = subs.filter(s => s.kind === 'save'), old = k => ['de', 'en'].map(l => trIn(l, k));
  const put = [{ id: 'cat-save', t: 'cat', name: tr('Sparen'), color: 0, order: 99, save: true }, ...save.map(s => ({ ...s, cat: 'cat-save', ...(s.id === 'sub-5-0' && old('ETF-Sparplan').includes(s.name) ? { name: tr('Depot & ETF') } : {}) }))];
  DEFAULT_CATS[5][1].forEach(([n, kind], j) => { const id = 'sub-5-' + j; if (j > 3 && !items.some(i => i.id === id) && !save.some(s => s.name.toLowerCase() === tr(n).toLowerCase())) put.push({ id, t: 'sub', cat: 'cat-save', name: tr(n), kind, order: j, sug: true }); });
  for (const c of items.filter(i => i.t === 'cat')) {
    const mine = subs.filter(s => s.cat === c.id);
    if (c.id === 'cat-5' && old('Finanzen & Sparen').includes(c.name)) put.push({ ...c, name: tr('Finanzen') });
    else if (mine.length && mine.every(s => s.kind === 'save')) put.push({ ...c, arch: true });
  }
  return put;
}
/* Ergänzt, was ältere Datenstände noch nicht haben: Event-Kategorien und das Kennzeichen der Urlaubskasse. */
function missingItems(items) {
  const put = [], of = t => items.filter(i => i.t === t);
  if (!of('evcat').length) put.push(...evcatItems());
  /* Einnahmen: neue Namen, „Sonstige“ mit Freitext, monatliche Einnahmen tragen sich ab jetzt selbst ein */
  const self = of('src').find(s => s.id === 'src-1' && s.name === 'Gewerbe'); if (self) put.push({ ...self, name: T('Einkünfte aus Selbstständigkeit') });
  if (!of('src').some(s => s.other)) {
    const s = of('src').find(s => s.id === 'src-2') || of('src').find(s => /^sonstige/i.test(s.name));
    put.push(s ? { ...s, other: true, arch: false, name: s.name === 'Sonstige Einnahmen' ? T('Sonstige') : s.name } : { id: uid(), t: 'src', name: T('Sonstige'), order: 99, other: true });
  }
  /* Zahlungsarten: Karte und Bar stehen fest, alles andere liegt unter „Sonstige“ */
  of('pay').filter(i => i.misc === undefined).forEach(i => put.push({ ...i, misc: !['pay-0', 'pay-1'].includes(i.id) }));
  /* Nie benutzte Unterkategorien aus der Grundausstattung sind nur noch Vorschläge */
  put.push(...unusedSubs(items));
  of('fix').filter(f => !f.auto).forEach(f => put.push({ ...f, auto: true, from: f.from > thisMonth() ? f.from : thisMonth() }));
  const from = of('meta').find(i => i.id === 'meta-lang')?.lang || (items.some(i => i.id === 'meta-start') ? 'de' : LANG), tr = k => trIn(from, k);
  if (!of('sub').some(s => s.pot)) {
    const s = of('sub').find(s => s.kind === 'save' && ['urlaubskasse', tr('Urlaubskasse').toLowerCase()].includes(s.name.toLowerCase()));
    put.push(s ? { ...s, pot: true, arch: false, sug: false } : { id: uid(), t: 'sub', cat: 'cat-save', name: tr('Urlaubskasse'), kind: 'save', order: 1, pot: true });
  }
  if (!of('cat').some(c => c.save)) put.push(...splitSave([...new Map([...items, ...put].map(i => [i.id, i])).values()], tr));
  return put;
}

/* Erfundene Beispieldaten ab Januar des Vorjahres bis heute, bei jedem Start gleich. */
function demoItems() {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const id = (c, n) => `sub-${c}-${DEFAULT_CATS[c][1].findIndex(s => s[0] === n)}`;
  const out = [], now = today(), start = `${+now.slice(0, 4) - 1}-01`;
  const fixes = [
    ['out', id(0, 'Miete (warm)'), 68000, 1], ['out', id(0, 'Strom & Heizung'), 7500, 3], ['out', id(0, 'Internet'), 3000, 5],
    ['out', id(3, 'Privathaftpflicht'), 600, 2], ['out', id(5, 'Depot & ETF'), 25000, 2], ['out', id(5, 'Urlaubskasse'), 15000, 2],
    ['out', id(6, 'Handy'), 2000, 8], ['out', id(6, 'Fitnessstudio'), 3000, 1], ['out', id(6, 'Streaming'), 1300, 12],
    ['in', 'src-0', 260000, 1],
    ['out', id(0, 'Rundfunkbeitrag'), 5508, 15, { iv: 3, anchor: start }],
    ['out', id(2, 'Kfz-Versicherung'), 54000, 4, { iv: 12, anchor: shiftMonth(thisMonth(), -10), spread: true, sf: start }],
  ].map(([type, ref, amount, day, more], i) => ({ id: 'demo-fix-' + i, t: 'fix', type, ref, amount, day, pay: type === 'out' ? 'pay-3' : null, from: start, auto: true, demo: true, ...more }));
  Object.assign(fixes[6], { term: addMonths(addDays(now, 12), 1), notice: 'm1', renew: 12 }); Object.assign(fixes[7], { term: addDays(now, 170), notice: 'm1', renew: 1 });
  out.push(...fixes);
  const vars = [
    [id(1, 'Lebensmittel'), 7, 2500, 5500, 'need', ['Wocheneinkauf', 'Supermarkt', 'Markt', '']],
    [id(1, 'Drogerie'), 1, 1000, 2500, 'need', ['']], [id(1, 'Friseur'), .7, 2500, 3200, 'need', ['']],
    [id(2, 'Bahn & Taxi'), 2, 900, 3500, 'need', ['Ticket', 'Taxi']],
    [id(4, 'Essen gehen'), 4, 1200, 4500, 'want', ['Pizza', 'Mittagessen', 'Abend mit Freunden']],
    [id(4, 'Kino & Events'), 1, 1200, 5500, 'want', ['Kino', 'Konzert']],
    [id(7, 'Kleidung & Shopping'), 1.3, 2500, 12000, 'want', ['']], [id(7, 'Geschenke'), .6, 1500, 5000, 'need', ['Geburtstag']],
    [id(0, 'Einrichtung'), .4, 2000, 9000, 'want', ['']],
  ];
  let n = 0;
  for (let m = start; m <= now.slice(0, 7); m = shiftMonth(m, 1)) {
    const add = o => { if (o.date <= now) out.push({ id: 'demo-tx-' + n++, t: 'tx', note: '', pay: 'pay-0', need: null, demo: true, ...o }); };
    fixes.filter(f => fixDue(f, m)).forEach(f => { add({ type: f.type, ref: f.ref, amount: f.amount, date: dayIn(m, f.day), pay: f.pay, fix: f.id, fixm: m, auto: true }); });
    vars.forEach(([ref, cnt, lo, hi, need, notes]) => {
      const k = Math.floor(cnt) + (rnd() < cnt % 1 ? 1 : 0);
      for (let i = 0; i < k; i++) add({ type: 'out', ref, amount: Math.round((lo + rnd() * (hi - lo)) / 10) * 10, need, note: T(notes[Math.floor(rnd() * notes.length)]), pay: 'pay-' + Math.floor(rnd() * 3), date: dayIn(m, 1 + Math.floor(rnd() * 28)) });
    });
    if (m.endsWith('-06') || m.endsWith('-11')) add({ type: 'out', ref: id(5, 'Tagesgeld'), amount: m.endsWith('-06') ? 60000 : 20000, pay: null, date: dayIn(m, 20) });
    if (rnd() < .4) add({ type: 'in', ref: 'src-1', amount: Math.round(rnd() * 60000) - 10000, pay: null, date: dayIn(m, 15) });
  }
  const mv = shiftMonth(now.slice(0, 7), -4);
  [[id(0, 'Einrichtung'), 24900, 6, 'Möbel'], [id(7, 'Verschiedenes'), 8900, 9, 'Transporter'], [id(0, 'Einrichtung'), 11900, 14, 'Möbel']].forEach(([ref, amount, d, note]) => out.push({ id: 'demo-tx-' + n++, t: 'tx', type: 'out', ref, amount, date: dayIn(mv, d), note: T(note), pay: 'pay-0', need: 'need', tags: [T('Umzug')], demo: true }));
  out.push({ id: 'pot', t: 'pot', start: 30000, demo: true });
  const rel = k => { const d = new Date(); d.setDate(d.getDate() + k); return isoDay(d); }, y = +now.slice(0, 4);
  const trip = (k, name, from, to, budget, closed, pays) => {
    out.push({ id: 'demo-ev-' + k, t: 'event', name: T(name), from, to, budget, closed: closed ? { date: to, covered: pays.reduce((a, p) => a + p[1], 0) } : null, demo: true });
    pays.forEach(([c, amount, date, note], i) => out.push({ id: `demo-ev-${k}-${i}`, t: 'evtx', ev: 'demo-ev-' + k, ref: 'evc-' + c, amount, date, note: T(note), pay: 'pay-0', demo: true }));
  };
  trip(1, 'Italien', `${y - 1}-07-12`, `${y - 1}-07-20`, 120000, true, [[0, 52000, `${y - 1}-07-12`, 'Ferienwohnung'], [2, 21000, `${y - 1}-07-12`, 'Zug'], [1, 23500, `${y - 1}-07-16`, 'Restaurants'], [3, 4800, `${y - 1}-07-17`, 'Museum']]);
  if (now > `${y}-06-14`) trip(2, 'Ostsee', `${y}-06-08`, `${y}-06-14`, 80000, true, [[0, 38000, `${y}-06-08`, 'Hotel'], [1, 17400, `${y}-06-11`, ''], [2, 6200, `${y}-06-08`, 'Bahn'], [4, 5500, `${y}-06-12`, 'Bootstour']]);
  trip(3, 'Wochenendtrip', rel(-1), rel(3), 40000, false, [[2, 5900, rel(-1), 'Zugtickets'], [1, 3240, rel(-1), 'Abendessen']]);
  out.push({ id: 'goal-' + start, t: 'goal', month: start, income: 260000, save: 25000, cats: { 'cat-1': 35000, 'cat-4': 15000, 'cat-7': 10000 }, demo: true });
  return out;
}

/* Testmodus: Beispieldaten plus alles, was sonst erst mit der Zeit entsteht. Ohne Kennzeichen, damit sich die App wie im Alltag verhält. */
function testItems() {
  const now = today(), m0 = thisMonth(), out = demoItems(), goal = (k, name, icon, g, i) => out.push({ id: 'test-sub-' + k, t: 'sub', cat: 'cat-save', name: T(name), kind: 'save', icon, order: 20 + i, sug: false }, { id: 'test-ziel-' + k, t: 'target', ref: 'test-sub-' + k, ...g });
  const put = (id, ref, amount, date, more) => date <= now && out.push({ id, t: 'tx', type: 'out', ref, amount, date, note: '', pay: null, need: null, at: 1, ...more });
  const from = dayIn(shiftMonth(m0, -5), 1);
  goal('rad', 'Neues Fahrrad', 'star', { goal: 120000, months: 9, from, start: 10000 }, 1);
  out.push({ id: 'test-fix-rad', t: 'fix', type: 'out', ref: 'test-sub-rad', amount: 12000, day: 1, pay: null, from: from.slice(0, 7), auto: true });
  for (let m = from.slice(0, 7); m <= m0; m = shiftMonth(m, 1)) put('test-rad-' + m, 'test-sub-rad', 12000, dayIn(m, 1), { fix: 'test-fix-rad', fixm: m, auto: true });
  goal('ohr', 'Kopfhörer', 'music', { goal: 20000, months: 12, from: dayIn(shiftMonth(m0, -2), 1), start: 5000 }, 2);
  put('test-ohr-1', 'test-sub-ohr', 8000, dayIn(shiftMonth(m0, -2), 10)); put('test-ohr-2', 'test-sub-ohr', 6000, dayIn(shiftMonth(m0, -1), 10));
  goal('cam', 'Kamera', 'gift', { goal: 30000, months: 6, from: dayIn(shiftMonth(m0, -8), 1), start: 0, done: dayIn(shiftMonth(m0, -4), 5) }, 3);
  put('test-cam-1', 'test-sub-cam', 15000, dayIn(shiftMonth(m0, -7), 5)); put('test-cam-2', 'test-sub-cam', 15000, dayIn(shiftMonth(m0, -4), 5));
  const trip = (k, name, a, b, budget) => out.push({ id: 'test-ev-' + k, t: 'event', name: T(name), from: addDays(now, a), to: addDays(now, b), budget, closed: null });
  trip('stadt', 'Städtereise', -12, -9, 30000); trip('ski', 'Skiurlaub', 40, 46, 90000);
  [[0, 14900, -12, 'Hotel'], [1, 6350, -11, 'Restaurants'], [3, 2400, -10, 'Museum']].forEach(([c, amount, d, note], i) => out.push({ id: 'test-evtx-' + i, t: 'evtx', ev: 'test-ev-stadt', ref: 'evc-' + c, amount, date: addDays(now, d), note: T(note), pay: 'pay-0' }));
  put('test-heute', 'sub-1-0', 2340, now, { note: T('Supermarkt'), pay: 'pay-0', need: 'need' });
  out.push({ id: 'meta-home', t: 'meta', v: 21, off: [] });
  return out.map(({ demo, ...i }) => i);
}

/* Auswertung eines Zeitraums: 'JJJJ', 'JJJJ-MM', 'JJJJ-MM-TT' oder [von, bis] */
function stats(p) {
  const s = { in: 0, out: 0, fix: 0, var: 0, save: 0, pot: 0, want: 0, need: 0, cat: {}, sub: {}, src: {}, n: 0 };
  const hit = Array.isArray(p) ? d => d >= p[0] && d <= p[1] : d => d.startsWith(p);
  for (const x of DB.items.values()) {
    if (x.t !== 'tx' || !hit(x.date)) continue;
    s.n++;
    if (x.type === 'in') { s.in += x.amount; s.src[x.ref] = (s.src[x.ref] || 0) + x.amount; continue; }
    const sub = DB.get(x.ref); if (!sub) continue;
    /* Sparen ist keine Ausgabe. Die Urlaubskasse zählt getrennt, weil das Geld später ausgegeben wird. */
    const put = sub.kind === 'save'; if (!put) s.out += x.amount;
    s[sub.pot ? 'pot' : sub.kind] += x.amount;
    if (x.need && !put) s[x.need] += x.amount;
    s.sub[x.ref] = (s.sub[x.ref] || 0) + x.amount;
    s.cat[sub.cat] = (s.cat[sub.cat] || 0) + x.amount;
  }
  s.put = s.save + s.pot;
  s.left = s.in - s.out - s.put;   // Überschuss
  return s;
}
const saveCat = () => DB.all('cat').find(c => c.save), isSave = ref => DB.get(ref)?.kind === 'save';
const expCats = () => DB.all('cat').filter(c => !c.save);
/* Buchungsart aus Sicht des Nutzers; gespeichert ist Sparen wie eine Ausgabe mit einer Spar-Unterkategorie */
const typ = x => x.type === 'out' && isSave(x.ref) ? 'save' : x.type;
/* Anteil des Gesparten an den Einnahmen in ganzen Prozent */
const rate = s => s.in > 0 && s.save > 0 ? Math.round(s.save / s.in * 100) : null;
/* ---------- Urlaubskasse und Events ----------
   Einzahlungen sind normale Buchungen auf die Unterkategorie mit pot:true.
   Event-Zahlungen (evtx) zählen nicht im Haushaltsbuch. Beim Abschluss geht die Summe aus der Kasse;
   nur was die Kasse nicht deckt, wird zu einer normalen Ausgabe (tx mit ev). */
const potSub = () => DB.all('sub').find(s => s.pot);
const potFix = () => { const p = potSub(); return p && DB.all('fix').find(f => f.ref === p.id); };
const potIn = p => { const s = potSub(); return DB.all('tx').reduce((a, x) => a + (s && x.ref === s.id && x.date.startsWith(p) ? x.amount : 0), 0); };
const potBalance = () => (DB.get('pot')?.start || 0) + potIn('') - DB.all('event').reduce((a, e) => a + (e.closed ? e.closed.covered : 0), 0);
const evPays = id => DB.all('evtx').filter(x => x.ev === id);
const evSum = id => evPays(id).reduce((a, x) => a + x.amount, 0);
const openEvents = () => DB.all('event').filter(e => !e.closed).sort((a, b) => a.from.localeCompare(b.from));
const closedEvents = p => DB.all('event').filter(e => e.closed && e.closed.date.startsWith(p)).sort((a, b) => b.closed.date.localeCompare(a.closed.date));
const currentEvent = () => openEvents().find(e => e.from <= today() && e.to >= today());
const evExtra = id => DB.all('tx').filter(x => x.ev === id);
function closePlan(e) {
  const sum = evSum(e.id), covered = sum <= 0 ? sum : Math.min(sum, Math.max(0, potBalance()));
  return { sum, covered, extra: sum - covered, date: e.to < today() ? e.to : today() };
}
/* Voraussichtlicher Kassenstand zu Beginn eines künftigen Events */
function potForecast(e) {
  const f = potFix(), now = thisMonth(); if (!f || e.from <= today()) return null;
  let n = openFixes(now).some(x => x.id === f.id) ? 1 : 0;
  for (let m = shiftMonth(now, 1); dayIn(m, f.day) <= e.from; m = shiftMonth(m, 1)) n++;
  return potBalance() + n * f.amount;
}
/* Ziele gelten ab ihrem Monat, bis ein späterer Monat eigene Ziele hat. */
const goalFor = m => DB.all('goal').filter(g => g.month <= m).sort((a, b) => b.month.localeCompare(a.month))[0];
const limitOf = (cat, m) => goalFor(m)?.cats[cat];
function goalRows(m) {
  const g = goalFor(m); if (!g) return [];
  const s = stats(m), running = m >= thisMonth(), rows = [];
  const min = (name, goal, ist) => {
    const d = ist - goal;
    rows.push({ name, goal, ist, min: true, diff: d, st: d > 0 ? 'star' : d === 0 ? 'ok' : running ? 'run' : ist >= goal * .9 ? 'near' : 'bad' });
  };
  if (g.income) min(T('Einnahmen'), g.income, s.in);
  if (g.save) min(T('Sparen'), g.save, s.save);
  expCats().sort((a, b) => a.order - b.order).forEach(c => {
    const goal = g.cats[c.id]; if (goal == null) return;
    const ist = s.cat[c.id] || 0;
    rows.push({ cat: c, name: c.name, goal, ist, diff: goal - ist, st: ist <= goal ? (running ? 'on' : 'ok') : ist <= goal * 1.1 ? 'near' : 'bad' });
  });
  return rows;
}
/* Montag bis Sonntag der laufenden Woche */
function thisWeek() { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); const a = isoDay(d); d.setDate(d.getDate() + 6); return [a, isoDay(d)]; }
/* ---------- Verträge: Rhythmus, Kündigung, Rücklage ----------
   iv = Abstand in Monaten (fehlt = jeden Monat), anchor = ein Monat, in dem gezahlt wird,
   term = Vertragsende, notice = Kündigungsfrist, renew = Verlängerung in Monaten (0 = endet dann),
   spread = Betrag auf die Monate verteilt einplanen, sf = ab diesem Monat. */
const IVS = [1, 2, 3, 6, 12], NOTICE = ['w2', 'w4', 'w6', 'm1', 'm2', 'm3', 'm6'];
const monthsTo = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
const addMonths = (d, n) => dayIn(shiftMonth(d.slice(0, 7), n), +d.slice(8));
const addDays = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return isoDay(x); };
const ended = (f, d) => !!f.term && !f.renew && d > f.term;
const fixDue = (f, m) => m >= f.from && monthsTo(f.anchor || f.from, m) % (f.iv || 1) === 0 && !ended(f, dayIn(m, f.day));
const beforeEnd = (d, n) => !n ? d : n[0] === 'w' ? addDays(d, -7 * n.slice(1)) : addMonths(d, -n.slice(1));
/* Nächstes Vertragsende und letzter Tag für die Kündigung; rolling = nach der Laufzeit monatlich kündbar */
function termOf(f) {
  if (!f.term) return null;
  let end = f.term, n = 0; if (f.renew) while (beforeEnd(end, f.notice) < today() && n < 1200) end = addMonths(f.term, f.renew * ++n);
  return { end, by: f.renew ? beforeEnd(end, f.notice) : null, rolling: f.renew === 1 && n > 0, over: ended(f, today()) };
}
const doneFix = (f, m) => DB.all('tx').some(x => x.fix === f.id && (x.fixm || x.date.slice(0, 7)) === m) || !!DB.get(`skip-${m}-${f.id}`);
/* Nächste Zahlung ab heute, die noch nicht gebucht ist */
function nextDue(f) {
  const now = thisMonth(); let m = f.from > now ? f.from : now;
  for (let i = 0; i < 26; i++, m = shiftMonth(m, 1)) if (fixDue(f, m) && dayIn(m, f.day) >= today() && !doneFix(f, m)) return dayIn(m, f.day);
  return null;
}
/* Monatlicher Anteil einer verteilten Zahlung. Kommt die erste Zahlung bald, verteilt sie sich auf die Monate bis dahin. */
function shareOf(f, m) {
  if (!f.spread || !(f.iv > 1) || m < f.sf) return 0;
  let due = m; for (let i = 0; i <= 24 && !(due >= f.from && monthsTo(f.anchor || f.from, due) % f.iv === 0); i++) due = shiftMonth(due, 1);
  if (ended(f, dayIn(due, f.day))) return 0;
  const first = shiftMonth(due, 1 - f.iv), a = first > f.sf ? first : f.sf;
  return Math.round(f.amount / (monthsTo(a, due) + 1));
}
const perMonth = f => f.amount / (f.iv || 1);
const contracts = () => DB.all('fix').filter(f => !retired(DB.get(f.ref)));
/* Rücklage im Monat m: later = für spätere Zahlungen, back = was für die jetzige Zahlung schon zurückliegt */
function reserve(m) {
  let later = 0, back = 0;
  for (const f of contracts()) {
    const share = f.type === 'out' && shareOf(f, m); if (!share) continue;
    if (!fixDue(f, m)) { later += share; continue; }
    if (DB.get(`skip-${m}-${f.id}`)) continue;
    const paid = DB.all('tx').filter(x => x.fix === f.id && (x.fixm || x.date.slice(0, 7)) === m).reduce((a, x) => a + x.amount, 0);
    back += (paid || f.amount) - share;
  }
  return { later, back };
}
/* Was im Monat m noch kommt, nach Datum. Der laufende Monat enthält auch erkannte Ausgaben mit festem Betrag. */
function upcoming(m) {
  const now = thisMonth(); if (m < now) return [];
  const l = fixesFor(m).map(f => ({ id: f.id, type: f.type, ref: f.ref, what: f.what, note: f.note, amount: f.amount, date: dayIn(m, f.day) }));
  if (m === now) learned(m).filter(f => f.amount != null).forEach(f => l.push({ id: f.id, type: 'out', ref: f.ref, amount: f.amount, date: dayIn(m, f.day), guess: true }));
  return l.filter(x => x.date > today()).sort((a, b) => a.date.localeCompare(b.date));
}
/* Kündigungen, an die in den nächsten 30 Tagen zu denken ist */
const toCancel = (days = 30) => contracts().map(f => ({ f, ...termOf(f) })).filter(x => x.by && !x.rolling && x.f.kept !== x.by && x.by <= addDays(today(), days)).sort((a, b) => a.by.localeCompare(b.by));
/* Vorlagen, die im Monat noch fehlen. Von Hand erfasste Buchungen derselben Unterkategorie zählen mit. */
const openFixes = m => m > thisMonth() ? [] : fixesFor(m);
function fixesFor(m) {
  const now = DB.all('tx').filter(x => x.date.startsWith(m) && !x.ev), done = new Set(DB.all('tx').filter(x => x.fix && (x.fixm || x.date.slice(0, 7)) === m).map(x => x.fix)), hand = now.filter(x => !x.fix && x.amount > 0), same = (a, b) => (a || '').toLowerCase() === (b || '').toLowerCase();
  const open = DB.all('fix').filter(f => fixDue(f, m) && !done.has(f.id) && !retired(DB.get(f.ref)));
  for (const { ref, amount: a, what } of hand) {
    const i = open.map((f, i) => [f, i]).filter(([f]) => f.ref === ref && same(f.what, what) && (!f.auto || Math.abs(f.amount - a) <= Math.abs(f.amount) * .25)).sort((x, y) => Math.abs(x[0].amount - a) - Math.abs(y[0].amount - a))[0]?.[1];
    if (i != null) open.splice(i, 1);
  }
  return open.filter(f => !DB.get(`skip-${m}-${f.id}`)).sort((a, b) => a.day - b.day);
}
/* Wiederkehrende Buchungen, deren Tag erreicht ist. Die feste Kennung verhindert doppelte Buchungen. */
function dueAuto() {
  const out = [], now = thisMonth(), auto = DB.all('fix').filter(f => f.auto); if (!auto.length) return out;
  for (let m = auto.reduce((a, f) => f.from < a ? f.from : a, now); m <= now; m = shiftMonth(m, 1))
    for (const f of openFixes(m)) if (f.auto && dayIn(m, f.day) <= today())
      out.push({ id: `auto-${f.id}-${m}`, t: 'tx', type: f.type, ref: f.ref, amount: f.amount, date: dayIn(m, f.day), note: f.note || '', pay: f.pay || null, need: f.type === 'out' ? f.need ?? habit(f.ref).need : null, fix: f.id, fixm: m, auto: true, at: Date.now(), ...(f.what ? { what: f.what } : {}), ...(f.demo ? { demo: true } : {}) });
  return out;
}
const retired = r => !r || !!r.arch || !!DB.get(r.cat)?.arch;
/* Nach einem geschafften Sparziel wird nicht weiter ans Einzahlen erinnert. */
const overGoal = ref => { const l = DB.all('target').filter(t => t.ref === ref); return l.length > 0 && l.every(t => t.done); };
/* Wer eine Vorlage löscht, will sie nicht gleich wieder vorgeschlagen bekommen: Ältere Buchungen zählen dann nicht mehr als Muster. */
const mute = ref => ({ id: 'mute-' + ref, t: 'skip', month: thisMonth() });
/* Liest aus früheren Buchungen, welche Ausgaben im laufenden Monat m wieder anstehen.
   Nur Unterkategorien ohne Buchung in m und ohne eigene Vorlage. every = Abstand in Monaten,
   amount = null, wenn die Beträge schwanken oder mehrmals im Monat gebucht wird (dann gibt avg die übliche Monatssumme an). */
function learned(m, all) {
  if (m !== thisMonth()) return [];
  const by = {}, busy = new Set(DB.all('fix').map(f => f.ref));
  DB.all('tx').forEach(x => {
    if (x.type !== 'out' || x.ev) return;
    const k = x.date.slice(0, 7); if (k === m && !all) busy.add(x.ref);
    if (k < m && x.amount > 0 && !(k <= DB.get('mute-' + x.ref)?.month)) ((by[x.ref] ||= {})[k] ||= []).push(x);
  });
  const out = [];
  for (const ref in by) {
    const sub = DB.get(ref), had = by[ref], id = 'auto-' + ref;
    if (retired(sub) || overGoal(ref) || busy.has(ref) || !all && DB.get(`skip-${m}-${id}`)) continue;
    const at = n => !!had[shiftMonth(m, -n)], gap = (a, b) => { for (let i = a + 1; i < b; i++) if (at(i)) return false; return true; };
    let every = 0;
    if ([1, 2, 3, 4].filter(at).length >= 3 || sub.kind !== 'var' && at(1) && at(2)) every = 1;
    else every = [2, 3, 6].find(n => at(n) && at(2 * n) && gap(0, n) && gap(n, 2 * n)) || (sub.kind === 'fix' && at(12) && gap(0, 12) ? 12 : 0);
    if (!every) continue;
    const ms = Object.keys(had).sort().slice(-3), sums = ms.map(k => had[k].reduce((a, x) => a + x.amount, 0)), last = had[ms.at(-1)].at(-1);
    const same = ms.every(k => had[k].length === 1) && Math.max(...sums) - Math.min(...sums) <= Math.max(...sums) * .1;
    out.push({ id, ref, type: 'out', every, day: +last.date.slice(8), pay: last.pay, amount: same ? last.amount : null, avg: Math.round(sums.reduce((a, b) => a + b, 0) / sums.length), last: ms.at(-1), ...(last.demo ? { demo: true } : {}) });
  }
  return out;
}
/* Alles für „Noch einzutragen“: feste Beträge nach Tag, danach die schwankenden nach Höhe */
const openAll = m => [...openFixes(m), ...learned(m)].sort((a, b) => (a.amount == null) - (b.amount == null) || (a.amount == null ? b.avg - a.avg : a.day - b.day));
/* „Noch frei“ im laufenden Monat: Einnahmen minus Ausgaben, minus alles mit festem Betrag, das noch ansteht,
   minus das, was bis zum Monatsziel noch fehlt. Einnahmen: gebucht plus noch erwartete Vorlagen, sonst das Einnahmenziel. */
function freeMoney() {
  const m = thisMonth(), s = stats(m), open = openAll(m).filter(f => f.amount != null), g = goalFor(m) || {}, sum = l => l.reduce((a, f) => a + f.amount, 0);
  const booked = s.in + sum(open.filter(f => f.type === 'in')), income = booked || g.income || 0; if (income <= 0) return null;
  const outs = open.filter(f => f.type === 'out'), due = sum(outs), put = s.save + sum(outs.filter(f => isSave(f.ref) && !DB.get(f.ref).pot));
  const goal = Math.max(0, (g.save || 0) - put), [y, k] = m.split('-').map(Number), days = new Date(y, k, 0).getDate() - new Date().getDate() + 1, { later, back } = reserve(m);
  return { income, guess: !booked, out: s.out, put: s.put, due, goal, days, later, back, free: income - s.out - s.put - due - goal - later + back };
}
/* Für faire Vergleiche: derselbe Abschnitt eines Zeitraums, bis zum heutigen Tag im Monat bzw. im Jahr */
function upTo(p) {
  const t = today(), d = +t.slice(8), end = dayIn(thisMonth(), 31) === t;
  return p.length === 7 ? [p + '-01', dayIn(p, end ? 31 : d)] : [p + '-01-01', dayIn(p + t.slice(4, 7), end ? 31 : d)];
}
/* Zuletzt genutzte Zahlungsart und Einordnung einer Unterkategorie */
function habit(ref) {
  const x = DB.all('tx').filter(x => x.type === 'out' && x.ref === ref && !x.ev && x.amount > 0).sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0))[0];
  return { pay: x?.pay && !DB.get(x.pay)?.arch ? x.pay : null, need: x?.need || null };
}
/* Schlagwörter stehen als Text an der Buchung; Reihenfolge: zuletzt benutzt zuerst */
function allTags() {
  const last = {}; DB.all('tx').forEach(x => x.tags?.forEach(t => { if (!(last[t] > x.date)) last[t] = x.date; }));
  return Object.keys(last).sort((a, b) => last[b].localeCompare(last[a]) || a.localeCompare(b, LANG));
}
/* Von Hand erfasste Ausgaben, die sich in den letzten 90 Tagen wiederholen, mit dem zuletzt gezahlten Betrag */
function quick() {
  const from = addDays(today(), -90), by = {};
  DB.all('tx').filter(x => x.type === 'out' && !x.fix && !x.ev && x.amount > 0 && x.date >= from && x.date <= today() && !retired(DB.get(x.ref)))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.at || 0) - (b.at || 0)).forEach(x => { const o = by[x.ref + '|' + (x.note || '').toLowerCase()] ||= { n: 0 }; o.n++; o.x = x; });
  return Object.values(by).filter(o => o.n > 1).sort((a, b) => b.n - a.n || b.x.date.localeCompare(a.x.date)).slice(0, 6).map(o => o.x);
}
/* "1.234,56", "-12,5" oder "12.50" → Cent; null bei ungültiger Eingabe. Welches Dezimalzeichen die Tastatur
   anbietet, bestimmt die Region des iPhones und nicht die Sprache der App, deshalb gelten Punkt und Komma. */
function parseMoney(v) {
  v = String(v).replace(/[\s€]/g, '').replace(/^[−–]/, '-');
  const neg = v[0] === '-'; if (neg) v = v.slice(1);
  const i = Math.max(v.lastIndexOf(','), v.lastIndexOf('.')), last = v[i];
  if (i >= 0) v = last !== DEC && v.length - i === 4 ? v.split(last).join('').replace(',', '.') : v.split(last === ',' ? '.' : ',').join('').replace(last, '.');
  return /^\d{1,9}(\.\d{0,2})?$/.test(v) ? Math.round(parseFloat(v) * 100) * (neg ? -1 : 1) : null;
}
const posMoney = v => { const a = parseMoney(v); return a < 0 ? null : a; };
/* Prüft eine Backup-Datei, bevor sie irgendetwas ersetzt. */
function checkBackup(j) {
  if (!j || j.app !== 'haushaltsbuch' || !Array.isArray(j.items)) return false;
  const byId = new Map(j.items.map(i => [i && i.id, i]));
  const str = v => typeof v === 'string', int = v => Number.isSafeInteger(v);
  const day = v => /^\d{4}-\d\d-\d\d$/.test(v), mon = v => /^\d{4}-\d\d$/.test(v);
  const ref = i => byId.get(i.ref)?.t === (i.type === 'in' ? 'src' : 'sub') && ['in', 'out'].includes(i.type);
  const rules = {
    cat: i => str(i.name) && int(i.color) && int(i.order), src: i => str(i.name), pay: i => str(i.name),
    sub: i => str(i.name) && ['fix', 'var', 'save'].includes(i.kind) && byId.get(i.cat)?.t === 'cat',
    tx: i => day(i.date) && int(i.amount) && ref(i) && (!i.tags || Array.isArray(i.tags) && i.tags.every(str)),
    fix: i => int(i.amount) && int(i.day) && mon(i.from) && ref(i) && (i.iv == null || IVS.includes(i.iv)) && (!i.anchor || mon(i.anchor)) && (!i.sf || mon(i.sf)) && (!i.term || day(i.term)) && (!i.notice || NOTICE.includes(i.notice)) && (!i.renew || [1, 12].includes(i.renew)),
    goal: i => /^\d{4}-\d\d$/.test(i.month) && i.cats && typeof i.cats === 'object',
    target: i => byId.get(i.ref)?.t === 'sub' && int(i.goal) && i.goal > 0 && int(i.months) && i.months > 0 && i.months <= 120 && day(i.from) && (i.start == null || int(i.start)) && (!i.done || day(i.done)),
    evcat: i => str(i.name) && int(i.color), pot: i => int(i.start),
    event: i => str(i.name) && day(i.from) && day(i.to) && (i.budget == null || int(i.budget)) && (!i.closed || day(i.closed.date) && int(i.closed.covered)),
    evtx: i => day(i.date) && int(i.amount) && byId.get(i.ev)?.t === 'event' && byId.get(i.ref)?.t === 'evcat',
    skip: () => true, meta: () => true,
  };
  return j.items.every(i => i && str(i.id) && Object.hasOwn(rules, i.t) && rules[i.t](i));
}
