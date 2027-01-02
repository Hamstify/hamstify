'use strict';
/* Schnelle Eingabe für neue Ausgaben: Betrag tippen, Kachel antippen, gespeichert.
   Ein eigener Ziffernblock ersetzt die iPhone-Tastatur, damit Betrag, Kacheln und Datum immer zugleich sichtbar sind.
   Darüber stehen Ausgaben, die sich wiederholen: ohne Betrag solche mit festem Preis, mit Betrag solche mit gleicher Notiz. */
const TILES = ['sub-1-0', 'sub-4-0', 'sub-1-1', 'sub-2-2', 'sub-2-3', 'sub-7-0', 'sub-4-1', 'sub-7-1', 'sub-1-3', 'sub-7-2'];
const handOut = () => DB.all('tx').filter(x => x.type === 'out' && !x.fix && !x.ev && x.amount > 0 && x.date <= today() && !isSave(x.ref) && !retired(DB.get(x.ref)));
/* Neues zählt mehr als Altes: nach 45 Tagen die Hälfte */
const fresh = d => .5 ** (Math.max(0, (Date.parse(today()) - Date.parse(d)) / 864e5) / 45);
/* Die sieben meistgenutzten Unterkategorien. Sie stehen in fester Reihenfolge, damit die Hand sie blind findet. */
function tileRefs() {
  const n = {}; handOut().forEach(x => n[x.ref] = (n[x.ref] || 0) + fresh(x.date));
  const top = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 7);
  for (const id of TILES) if (top.length < 7 && !top.includes(id) && DB.get(id) && !retired(DB.get(id))) top.push(id);
  const at = id => { const s = DB.get(id); return (DB.get(s.cat).order ?? 0) * 1000 + (s.order ?? 0); };
  return top.sort((a, b) => at(a) - at(b));
}
/* Wiederholtes: gleiche Unterkategorie und Notiz. a = eingetippter Betrag oder null */
function repeats(a) {
  const by = {}, h = new Date().getHours(), from = addDays(today(), -120);
  for (const x of handOut()) {
    if (x.date < from || a && !x.note) continue;
    const o = by[x.ref + '|' + (x.note || '').toLowerCase() + (a ? '' : '|' + x.amount)] ||= { n: 0, w: 0, lo: x.amount, hi: x.amount };
    o.n++; o.w += fresh(x.date) * (x.at && Math.abs(new Date(x.at).getHours() - h) < 3 ? 1.5 : 1); o.lo = Math.min(o.lo, x.amount); o.hi = Math.max(o.hi, x.amount);
    if (!o.x || x.date > o.x.date || x.date === o.x.date && (x.at || 0) > (o.x.at || 0)) o.x = x;
  }
  /* Ein Betrag weit außerhalb des Üblichen rückt nach hinten */
  const far = o => a ? Math.max(1, o.lo / a, a / o.hi) ** 2 : 1;
  return Object.values(by).filter(o => a || o.n > 1).sort((p, q) => q.w / far(q) - p.w / far(p)).slice(0, 5).map(o => o.x);
}
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', DEC, '0', 'back'];
function paintFast() {
  const f = form;
  sheet(T('Neue Buchung'), `<div class="fast"><div id="fev"></div><div id="ftype">${f.ev ? '' : seg('ftype', 'out', TYPES)}</div>
    <div class="amount">${SIGN}<input id="amt" readonly tabindex="-1" placeholder="0" aria-label="${T('Betrag in Euro')}" value="${esc(f.raw ?? inp(f.amount))}"><span>€</span></div><p class="sub neghint" id="fhint" hidden></p><div class="err" role="alert"></div>
    <div id="frow"></div><div id="ftiles"></div>
    <div class="fline">${daysRow()}<button class="ib" data-act="fnoteon" aria-label="${T('Notiz')}" aria-expanded="false">${glyph('pen')}</button></div><div id="fnbox" ${f.note ? '' : 'hidden'}><input class="field" id="fnote" maxlength="80" autocomplete="off" placeholder="${T('Notiz')}" value="${esc(f.note)}"></div>
    <div class="keys">${KEYS.map(k => `<button data-act="fkey" data-v="${k}"${k === 'back' ? ` aria-label="${T('Letzte Ziffer löschen')}"` : ''}>${k === 'back' ? glyph('erase') : k}</button>`).join('')}</div>
    <button class="link mid" data-act="ffull">${T('Mehr Angaben')}</button></div>`, f.back, 'savetx');
  drawFast(); fitAmt(); markDay();
}
const fTile = (a, v, g, col, l, on) => `<button class="ft${on ? ' on' : ''}" data-act="${a}" data-v="${esc(v)}" style="--k:${col}" aria-pressed="${!!on}">${g ? glyph(g) : ''}<span>${esc(l)}</span></button>`;
const subTile = id => { const s = DB.get(id); return fTile('fref', id, iconOf(s), colOf(DB.get(s.cat)), s.name, id === form.ref); };
function drawFast() {
  const f = form, evs = openEvents();
  $('#fev').innerHTML = evs.length ? `<div class="chips">${chip('fev', '', T('Haushaltsbuch'), !f.ev)}${evs.map(e => chip('fev', e.id, e.name, e.id === f.ev, 'var(--accent)', 'suitcase')).join('')}</div>` : '';
  $('#ftype').hidden = !!f.ev;
  const back = fTile('fopen', '', 'back', 'var(--ink2)', T('Zurück'));
  $('#ftiles').innerHTML = f.ev ? live('evcat').map(c => fTile('fref', c.id, iconOf(c), colOf(c), c.name, c.id === f.ref)).join('')
    : f.cat && f.open ? back + subsOf(f.cat).filter(s => !s.arch).sort((a, b) => !!a.sug - !!b.sug).map(s => subTile(s.id)).join('') + fTile('fown', '', 'add', 'var(--ink2)', T('Eigene'))
    : f.open ? back + expCats().filter(c => !c.arch).sort(byOrder).map(c => fTile('fopen', c.id, iconOf(c), colOf(c), c.name)).join('')
    : tileRefs().map(subTile).join('') + fTile('fopen', 'all', 'grid', 'var(--ink2)', T('Andere'));
  drawRow();
}
/* Eine Zeile mit fester Höhe: Vorschläge oder, wenn die Kachel vor dem Betrag gewählt wurde, der Speichern-Knopf */
function drawRow() {
  const f = form, a = parseMoney($('#amt').value), box = $('#frow'); if (!box) return;
  const l = f.ref || f.ev || f.open || a < 0 ? [] : repeats(a);
  box.innerHTML = f.ref ? `<button class="btn" data-act="savetx" ${a ? '' : 'disabled'}>${a ? T('Speichern') : T('Jetzt den Betrag eingeben')}</button>`
    : l.length ? `<div class="qks">${l.map(x => `<button class="qk" data-act="fagain" data-v="${esc(x.id)}" style="--k:${colOf(catOf(x))}">${glyph(iconOf(DB.get(x.ref)))}<span class="cut">${esc(x.note || refName(x))}</span>${a ? '' : `<b class="num">${m2(x.amount)}</b>`}</button>`).join('')}</div>`
    : `<p class="sub">${a ? T('Tippe auf eine Kachel, dann ist es gespeichert.') : T('Betrag eingeben und Kachel antippen.')}</p>`;
}
/* Mit Betrag speichert der Tipp auf die Kachel. Feste Kosten fragen vorher, wie oft sie kommen. */
function pickFast() {
  const s = DB.get(form.ref);
  if (!form.ev && s.kind === 'fix') return switchForm({ fast: false });
  if (parseMoney($('#amt').value)) return saveTx();
  drawFast();
}
/* Der Betrag hat höchstens sieben Stellen vor und zwei nach dem Komma. */
function pressKey(k) {
  const a = $('#amt'), neg = a.value.startsWith('-') ? '-' : ''; let v = a.value.slice(neg.length);
  if (k === 'back') v = v.slice(0, -1);
  else if (k === DEC) { if (v.includes(DEC)) return; v = (v || '0') + DEC; }
  else if (v.includes(DEC) ? v.split(DEC)[1].length > 1 : v.length > 6) return;
  else v = v === '0' ? k : v + k;
  a.value = neg + v; fitAmt(); $('#sheet .err').textContent = ''; drawRow();
}
function fastKey(e) {
  if (!$('#ask').hidden || e.target.matches('input:not(#amt)') || e.metaKey || e.ctrlKey) return false;
  const k = /^\d$/.test(e.key) ? e.key : e.key === ',' || e.key === '.' ? DEC : e.key === 'Backspace' ? 'back' : null; if (!k) return false;
  e.preventDefault(); pressKey(k); return true;
}
/* Bestätigt kurz und lässt sofort zurücknehmen oder ergänzen. Ein knappes Limit steht gleich dabei. */
function savedToast(x, undo, where) {
  const sub = DB.get(x.ref), lim = x.t === 'tx' && limitOf(sub.cat, x.date.slice(0, 7)), left = lim != null && lim !== false ? lim - (stats(x.date.slice(0, 7)).cat[sub.cat] || 0) : null;
  const txt = `${T('Gespeichert')}: ${x.note || sub.name} ${e2(x.amount)}` + (where ? ' · ' + where : '') + (left != null && left < lim * .2 ? ` · ${DB.get(sub.cat).name}: ${limText(left)}` : '');
  toast(txt, null, [[T('Ändern'), () => { $('#toast').className = ''; if (DB.get(x.id)) openForm(DB.get(x.id)); }], [T('Rückgängig'), takeBack(undo)]]);
}
const fastAct = {
  fkey: pressKey,
  /* all = alle Kategorien, sonst eine Kategorie; leer = eine Ebene zurück */
  fopen: v => { const up = !v && !form.cat; form.open = !up; form.cat = v && v !== 'all' ? v : null; form.ref = null; drawFast(); },
  fown: () => switchForm({ fast: false, newSub: '' }),
  ffull: () => switchForm({ fast: false, allCat: !form.ref }),
  fnoteon: (v, el) => { const b = $('#fnbox'); b.hidden = !b.hidden; el.setAttribute('aria-expanded', !b.hidden); if (!b.hidden) $('#fnote').focus(); },
  /* Übernimmt Kategorie, Notiz und Einordnung der letzten gleichen Ausgabe; der Betrag nur, wenn noch keiner dasteht */
  fagain: v => { const x = DB.get(v); form.ref = x.ref; form.cat = DB.get(x.ref).cat; form.need = x.need; if (!$('#fnote').value.trim()) $('#fnote').value = x.note || ''; if (!parseMoney($('#amt').value)) $('#amt').value = inp(x.amount); return saveTx(); },
};
