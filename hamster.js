'use strict';
/* Hamster-Momente: kurze, seltene Belohnungen. Verpasste Ziele werden nie kommentiert.
   wins() liest alles aus den Buchungen; gespeichert wird nur, was schon gezeigt wurde (meta-wins). */
const SUMS = [10000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000];
const WEEKS = [4, 12, 26, 52, 104, 208], PLUS = [3, 6, 12, 24, 36];
const pose = (n, c = '') => `<img src="hamster-${n}.webp" alt="" class="${c}">`;
const cheer = { on: () => localStorage.getItem('hamster') !== 'off', set: v => localStorage.setItem('hamster', v ? 'on' : 'off') };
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
    goals: ms.filter(m => goalFor(m)?.save && by[m].save >= goalFor(m).save), trips: closedEvents('').filter(e => evSum(e.id) > 0 && !evExtra(e.id).length) };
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
function hamsterBye() { clearTimeout(cheerT); $('#hm').hidden = true; $('#hm').innerHTML = ''; document.body.classList.remove('cheer'); }
/* Läuft nach jeder Änderung. Beim allerersten Mal gilt alles Bisherige als schon gefeiert. */
async function celebrate() {
  if (!DB.dirty || !DB.get('meta-start') || !$('#sheet').hidden || !$('#ask').hidden || !$('#intro').hidden || $('.burst')) return;
  DB.dirty = false;
  if (await tgCheck()) return; DB.dirty = false;
  const fed = tgFed(), all = wins(), old = DB.get('meta-wins'), fresh = old ? all.filter(w => !old.got.includes(w.key)) : [];
  if (old && !fresh.length) return fed && hamster(fed);
  const top = fresh.sort((a, b) => b.rank - a.rank)[0], show = top && (top.rank >= 3 || old.day !== today());
  await DB.write({ put: [{ id: 'meta-wins', t: 'meta', got: [...new Set([...(old?.got || []), ...all.map(w => w.key)])], day: show ? today() : old?.day || null }] });
  DB.dirty = false; if (show || fed) hamster(show ? top : fed);
}
/* Vorratskammer: was schon geschafft ist, in Zahlen */
function pantrySheet() {
  const p = pantry(), next = SUMS.find(n => n > p.sum), prev = [...SUMS].reverse().find(n => n <= p.sum) || 0, got = SUMS.filter(n => n <= p.sum);
  const box = (g, col, v, l) => `<div class="rv">${tile(g, col)}<b>${v}</b><div class="sub">${l}</div></div>`;
  sheet(T('Vorratskammer'), `<div class="pantry">${pose('vorrat')}<div class="sub">${T('Insgesamt gespart')}</div><div class="big">${m0(p.sum)}</div>${next ? `<div class="bar wide"><i class="ok" style="width:${Math.min(100, Math.max(0, (p.sum - prev) / (next - prev) * 100))}%"></i></div><div class="sub">${T('Noch {0} bis {1}', e0(next - p.sum), e0(next))}</div>` : ''}</div>
    ${got.length ? `<div class="coins">${got.map(n => `<span class="coin">${F0.format(n / 100)}</span>`).join('')}</div>` : ''}
    <div class="rvs">${box('star', 'var(--c2)', p.goals.length, T('Mal das Monatsziel geschafft'))}${box('leaf', 'var(--c1)', p.plus, T('Monate im Plus'))}${box('doc', 'var(--c7)', p.weeks, T('Wochen dabei'))}${p.best ? box('chart', 'var(--accent)', e0(p.by[p.best].save), T('Bester Sparmonat: {0}', mName(p.best))) : box('suitcase', 'var(--c5)', p.trips.length, T('Reisen aus der Kasse bezahlt'))}</div>
    ${tgDone()}<label class="set"><span class="grow"><b>${T('Hamster-Momente')}</b><div class="sub">${T('Der Hamster freut sich kurz mit, wenn du etwas geschafft hast.')}</div></span>${tog('cheeron', cheer.on())}</label>`);
}
/* Der Hamster auf der Kopfkarte schaut je nach Lage anders, aber nie vorwurfsvoll. */
function mood(m, f) { const s = stats(m), g = goalFor(m)?.save; return g && s.save >= g ? 'vorrat' : m < thisMonth() ? s.left > 0 ? 'jubel' : 'notiz' : f?.free < 0 ? 'notiz' : 'winkt'; }
