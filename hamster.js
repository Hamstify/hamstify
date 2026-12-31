'use strict';
/* Hamster-Momente: kurze, seltene Belohnungen. Verpasste Ziele werden nie kommentiert.
   wins() liest alles aus den Buchungen; gespeichert wird nur, was schon gezeigt wurde (meta-wins). */
const SUMS = [10000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000];
const WEEKS = [4, 12, 26, 52, 104, 208], PLUS = [3, 6, 12, 24, 36];
const pose = (n, c = '') => `<img src="hamster-${n}.webp" alt="" class="${c}">`;
/* Der Hamster lugt um die Kante des offenen Kästchens. Die Augäpfel im Bild sind leer, die Pupillen liegen beweglich darüber:
   je 2 Sekunden zu dir und zur Zahl. Die Pfade sind die Umrisse der Augäpfel. */
const EYES = [['a', 289, 285, 'M305 223C315 223 327 225 335 229C343 233 350 239 355 245C360 251 362 257 363 265C363 273 362 283 359 293C356 302 351 312 345 320C339 328 332 335 325 340C318 345 311 347 305 348C299 350 294 350 288 349C281 348 272 346 265 343C258 340 252 336 245 331C238 326 230 317 225 311C220 305 216 301 215 295C214 289 216 284 219 278C221 271 227 264 233 258C238 251 245 244 253 239C260 234 269 229 278 226C286 223 295 222 305 223Z'], ['b', 564, 422, 'M558 347C565 347 575 349 583 353C590 356 599 363 605 370C611 377 616 384 620 393C624 401 626 410 628 420C629 430 629 440 628 450C626 460 623 470 620 478C617 485 612 490 608 493C603 495 599 495 593 495C586 495 578 492 570 490C562 488 551 485 543 482C534 478 527 473 520 468C513 462 507 455 503 448C498 440 496 433 495 425C494 418 494 410 496 403C498 395 501 388 505 381C509 374 515 366 520 361C525 356 531 352 538 350C544 348 550 346 558 347Z']];
let peekNew = false;
const peek = () => `<svg class="peek${peekNew ? ' neu' : ''}" viewBox="0 0 896 1281" aria-hidden="true"><defs>${EYES.map(([k, , , d]) => `<clipPath id="eye${k}"><path d="${d}"/></clipPath>`).join('')}</defs><image href="hamster-lugt.webp" width="896" height="1281"/>${EYES.map(([k, x, y, d]) => `<g clip-path="url(#eye${k})"><g class="pup"><circle cx="${x}" cy="${y}" r="50" fill="#4a2511"/><circle cx="${x}" cy="${y}" r="38" fill="#0b0808"/><circle cx="${x + 16}" cy="${y - 18}" r="11" fill="#fff"/></g><path class="lid" d="${d}"/></g>`).join('')}</svg>`;
const cheer = { on: () => STORE.getItem('hamster') !== 'off', set: v => STORE.setItem('hamster', v ? 'on' : 'off') };
const monday = d => addDays(d, -((new Date(d + 'T12:00').getDay() + 6) % 7));
/* Kennzahlen über alle Monate in einem Durchgang */
function pantry() {
  const by = {}, weeks = new Set(), now = thisMonth(); let sum = 0, hand = 0;
  for (const x of DB.all('tx')) {
    if (x.date > today()) continue;
    const m = by[x.date.slice(0, 7)] ||= { save: 0, left: 0 }, sub = x.type === 'out' && DB.get(x.ref);
    m.left += x.type === 'in' ? x.amount : -x.amount;
    if (sub?.kind === 'save' && !sub.pot) { m.save += x.amount; sum += x.amount; }
    if (!x.auto) { hand++; weeks.add(monday(x.date)); }
  }
  for (const x of DB.all('evtx')) if (x.date <= today()) { hand++; weeks.add(monday(x.date)); }
  const ms = Object.keys(by), best = ms.filter(m => by[m].save > 0).sort((a, b) => by[b].save - by[a].save || a.localeCompare(b))[0];
  return { sum, hand, weeks: weeks.size, by, best, plus: ms.filter(m => m < now && by[m].left > 0).length,
    goals: ms.filter(m => goalFor(m)?.save && by[m].save >= goalFor(m).save), trips: closedEvents('').filter(e => evSum(e.id) > 0 && !e.closed.minus && !evExtra(e.id).length) };
}
/* Alles, was gerade erreicht ist. rank: Größeres geht vor, unter 3 höchstens ein Moment am Tag. */
function wins() {
  const p = pantry(), m = thisMonth(), l = [], add = (key, rank, img, title, text) => l.push({ key, rank, img, title, text });
  if (p.hand) add('first', 1, 'winkt', T('Der Anfang ist gemacht!'), T('Deine erste Buchung ist drin. So beginnt jeder gute Vorrat.'));
  WEEKS.filter(n => p.weeks >= n).forEach(n => add('w' + n, 2, 'notiz', T('Schon {0} Wochen dabei', n), T('Du behältst den Überblick. Stark!')));
  PLUS.filter(n => p.plus >= n).forEach(n => add('p' + n, 2.5, 'jubel', T('{0} Monate im Plus', n), T('Es blieb jedes Mal etwas übrig. Weiter so!')));
  const before = Object.keys(p.by).filter(k => k < m && p.by[k].save > 0);
  if (before.length > 2 && p.best === m) add('best-' + m, 3, 'jubel', T('Dein bester Sparmonat!'), T('{0} gespart, so viel wie noch nie in einem Monat.', e0(p.by[m].save)));
  SUMS.filter(n => p.sum >= n).forEach((n, i) => add('s' + n, 4 + i / 10, 'vorrat', T('{0} im Vorrat!', e0(n)), T('So viel hast du insgesamt schon gespart.')));
  p.trips.forEach(e => add('e-' + e.id, 4, 'koffer', T('Komplett aus der Urlaubskasse'), T('„{0}“ ist bezahlt, ganz ohne Loch im Monat.', esc(e.name))));
  if (p.goals.includes(m)) add('g-' + m, 5, 'jubel', T('Monatsziel geschafft!'), T('{0} sind für diesen Monat sicher verstaut.', e0(p.by[m].save)));
  return l;
}
let cheerT;
function hamster({ img, title, text, feed }) {
  if (!cheer.on()) return;
  const box = $('#hm'); clearTimeout(cheerT);
  box.innerHTML = `${feed ? '' : `<div class="rain" aria-hidden="true">${[...Array(12)].map((_, i) => `<i style="left:${4 + i * 8}%;animation-delay:${(i * 7 % 12) * 70}ms"></i>`).join('')}</div>`}<button class="hm${feed ? ' feed' : ''}" data-act="hmclose">${pose(img)}${feed ? '<span class="bite" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}<span><b>${title}</b><span>${text}</span></span></button>`;
  box.hidden = false; document.body.classList.add('cheer'); cheerT = setTimeout(hamsterBye, 5200);
}
function hamsterBye() { clearTimeout(cheerT); $('#hm').hidden = true; $('#hm').innerHTML = ''; document.body.classList.remove('cheer'); if (Tour.on) Tour.place(); }
/* Läuft nach jeder Änderung. Beim allerersten Mal gilt alles Bisherige als schon gefeiert. */
async function celebrate() {
  if (!DB.dirty || !DB.get('meta-start') || !$('#sheet').hidden || !$('#ask').hidden || !$('#intro').hidden || $('.burst')) return;
  DB.dirty = false;
  if (await tgCheck()) return; DB.dirty = false;
  const fed = tgFed(); if (MODE === 'tour') return fed && hamster(fed);
  const all = wins(), old = DB.get('meta-wins'), fresh = old ? all.filter(w => !old.got.includes(w.key)) : [];
  if (old && !fresh.length) return fed && hamster(fed);
  const top = fresh.sort((a, b) => b.rank - a.rank)[0], show = top && (top.rank >= 3 || old.day !== today());
  await DB.write({ put: [{ id: 'meta-wins', t: 'meta', got: [...new Set([...(old?.got || []), ...all.map(w => w.key)])], day: show ? today() : old?.day || null }] });
  DB.dirty = false; if (show || fed) hamster(show ? top : fed);
}
/* Erfolge: Besonderes mit Datum, rein aus den Buchungen gelesen. Eine spätere Entnahme nimmt keinen Erfolg zurück. */
function feats(p) {
  const l = [], day = {}; let sum = 0, peak = 0, plus = 0;
  for (const x of DB.all('tx')) { const s = x.type === 'out' && x.date <= today() && DB.get(x.ref); if (s?.kind === 'save' && !s.pot) day[x.date] = (day[x.date] || 0) + x.amount; }
  for (const d of Object.keys(day).sort()) {
    sum += day[d]; const n = SUMS.filter(v => v > peak && v <= sum).pop();
    if (n) l.push({ date: d, img: 'vorrat', g: 'coins', col: 'var(--accent)', name: T('{0} gespart', e0(n)) }); peak = Math.max(peak, sum);
  }
  for (const m of Object.keys(p.by).sort()) if (m < thisMonth() && p.by[m].left > 0 && PLUS.includes(++plus)) l.push({ date: shiftMonth(m, 1) + '-01', img: 'jubel', g: 'leaf', col: 'var(--c1)', name: T('{0} Monate im Plus', plus) });
  p.trips.forEach(e => l.push({ date: e.closed.date, img: 'koffer', g: 'suitcase', col: 'var(--c5)', name: T('{0} bezahlt', esc(e.name)), sub: T('Urlaubskasse'), val: e0(evSum(e.id)) }));
  DB.all('target').filter(t => t.done && !t.early).forEach(t => l.push({ date: t.done, img: 'jubel', g: 'star', col: 'var(--c2)', name: T('{0} zusammengespart', esc(tgName(t))), val: e0(t.goal) }));
  if (Object.values(p.by).filter(m => m.save > 0).length > 2) l.push({ date: p.best === thisMonth() ? today() : p.best + '-31', month: p.best, img: 'jubel', g: 'chart', col: 'var(--c2)', name: T('Bester Sparmonat'), val: e0(p.by[p.best].save) });
  const s = SUMS.find(n => n > peak), k = PLUS.find(n => n > plus), next = [
    s && { part: Math.max(0, sum) / s, g: 'coins', col: 'var(--accent)', name: peak < SUMS[0] ? T('Die ersten {0} sparen', e0(s)) : T('{0} gespart', e0(s)), rest: T('Noch {0}', e0(s - sum)) },
    k && { part: plus / k, g: 'leaf', col: 'var(--c1)', name: T('{0} Monate im Plus', k), rest: k - plus === 1 ? T('Noch 1 Monat') : T('Noch {0} Monate', k - plus) },
  ].filter(Boolean).sort((a, b) => b.part - a.part)[0];
  return { l: l.sort((a, b) => b.date.localeCompare(a.date)), next };
}
/* Beim Öffnen der neueste Erfolg, genau ein nächster und höchstens sechs ältere */
function featSheet(all) {
  const { l, next } = feats(pantry()), [top, ...old] = l, show = all === true || old.length < 8 ? old : old.slice(0, 6), years = {};
  const when = (x, y) => x.month ? mDate(x.month).toLocaleDateString(LOC, { month: 'long', ...y }) : new Date(x.date + 'T12:00').toLocaleDateString(LOC, { day: 'numeric', month: 'long', ...y });
  show.forEach(x => (years[x.date.slice(0, 4)] ||= []).push(x));
  sheet(T('Erfolge'), `<section class="card hero feat">${pose(top?.img || 'winkt')}${top ? `<div class="sub">${T('Zuletzt geschafft')}</div><div class="big">${top.name}</div><div class="sub">${top.val ? top.val + ' · ' : ''}${when(top, { year: 'numeric' })}</div>` : `<div class="big">${T('Hier sammelt dein Hamster Erfolge')}</div><div class="sub">${T('Sie entstehen von selbst aus deinen Buchungen.')}</div>`}</section>
    ${next ? `<section class="card row">${tile(next.g, next.col)}<span class="grow"><span class="sub">${T('Als Nächstes')}</span><br><b>${next.name}</b></span><span class="sub num">${next.rest}</span></section>` : ''}
    ${Object.keys(years).sort().reverse().map(y => `<span class="lab">${y}</span><section class="card list">${years[y].map(x => `<div class="li">${tile(x.g, x.col)}<span class="grow">${x.name}<div class="sub">${x.sub ? x.sub + ' · ' : ''}${when(x)}</div></span>${x.val ? `<b class="num">${x.val}</b>` : ''}</div>`).join('')}</section>`).join('')}
    ${show.length < old.length ? `<button class="link featmore" data-act="featall">${T('{0} weitere anzeigen', old.length - show.length)}</button>` : ''}`);
}
function featAll() { const y = $('.panel').scrollTop; featSheet(true); $('.panel').style.animation = 'none'; $('.panel').scrollTop = y; }
