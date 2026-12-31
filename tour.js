'use strict';
/* Einführung beim ersten Öffnen: ein paar Bilder zum Wischen, danach auf Wunsch eine Übung zum Mitmachen.
   Die Übung läuft im eigenen Modus „tour“ mit eigener Datenbank. Sie wird am Ende geleert und berührt nie echte Daten. */

/* ---------- Bilder zum Wischen ---------- */
const obRow = (l, info, val, d) => `<div class="li"><span class="grow"><span class="between"><b>${l}</b><b class="num">${e0(val)}</b></span><span class="between"><span class="sub">${info}</span><span class="dl num good">${d}</span></span></span></div>`;
const SLIDES = [
  () => [pose('winkt'), T('Willkommen bei Hamstify'), T('Dein Haushaltsbuch, das dir auf einen Blick zeigt, wie du dastehst.')],
  () => [`<section class="card hero"><div class="ham">${pose('winkt')}</div><div class="top">${T('Noch frei bis Monatsende')}</div><div class="row"><div class="big">${e0(64000)}</div></div><div class="sub hint">${T('Etwa {0} pro Tag, noch {1} Tage', e0(4000), 16)}</div></section>`, T('Wisse, was noch frei ist'), T('Trag Einnahmen und Ausgaben ein. Hamstify zieht feste Kosten und Sparziele ab, übrig bleibt eine klare Zahl.')],
  () => [`<section class="card stand"><p class="lead">${T('{0} mehr übrig als im {1}', `<b class="num good">${e0(18000)}</b>`, mDate('2026-05').toLocaleDateString(LOC, { month: 'long' }))}</p>${obRow(T('Ausgaben'), T('{0} von {1} Limits eingehalten', 3, 3), 112000, '▼ ' + e0(12000))}${obRow(T('Gespart'), T('Ziel erreicht'), 25000, '▲ ' + e0(6000))}</section>`, T('Sieh, ob du besser dastehst'), T('Jeder Monat wird mit dem davor und mit deinen Zielen verglichen.')],
  () => [`<div class="obg"><img src="hamster-ziel1.webp" alt=""><img src="hamster-ziel3.webp" alt=""><img src="hamster-ziel5.webp" alt=""></div>`, T('Sparen, das Spaß macht'), T('Setz dir ein Ziel und füttere den Hamster, bis er prall voller Gold ist.')],
  () => [`<div class="obl">${glyph('shield')}</div>`, T('Alles bleibt bei dir'), T('Keine Anmeldung, keine Werbung, keine Bankverbindung. Deine Daten liegen nur auf diesem Gerät.')],
];
let obAt = 0;
const vWelcome = () => `<div class="ob"><div class="obtop"><button class="link" id="obskip" data-act="obgo" data-v="${SLIDES.length - 1}">${T('Überspringen')}</button></div><div class="obs" tabindex="0" aria-label="${T('Einführung')}">${SLIDES.map(f => { const [pic, h, p] = f(); return `<section class="ob1"><div class="obv" aria-hidden="true">${pic}</div><h1>${h}</h1><p>${p}</p></section>`; }).join('')}</div><div class="obd" aria-hidden="true">${SLIDES.map(() => '<i></i>').join('')}</div><div class="obb"></div><input type="file" id="file" accept=".json,application/json" hidden></div>`;
function obDots() {
  const last = obAt === SLIDES.length - 1;
  document.querySelectorAll('.obd i').forEach((d, i) => d.classList.toggle('on', i === obAt)); $('#obskip').hidden = last;
  $('.obb').innerHTML = last ? `<p class="sub">${T('Zum Üben nimmst du Beispielzahlen, danach ist alles wieder auf null.')}</p><button class="btn" data-act="tour">${T('Kurz ausprobieren')}</button><button class="btn alt" data-act="start">${T('Direkt loslegen')}</button><button class="link mid" data-act="import">${T('Backup wiederherstellen')}</button>` : `<button class="btn" data-act="obgo" data-v="${obAt + 1}">${T('Weiter')}</button>`;
}
function obStart() { if (STORE.getItem('begun') !== '1') STORE.setItem('begun', '0'); const b = $('.obs'); b.scrollLeft = obAt * b.clientWidth; obDots(); }
document.addEventListener('scroll', e => { if (!e.target.classList?.contains('obs')) return; const n = Math.min(SLIDES.length - 1, Math.max(0, Math.round(e.target.scrollLeft / e.target.clientWidth))); if (n !== obAt) { obAt = n; obDots(); } }, true);

/* ---------- Übung ---------- */
/* Der Vormonat und ein Sparziel sind schon da, damit Vergleich und Hamster etwas zu zeigen haben. */
function tourItems() {
  const p = shiftMonth(thisMonth(), -1), d = p + '-01', tx = (n, type, ref, amount) => ({ id: 'tour-' + n, t: 'tx', type, ref, amount, date: d, note: '', pay: null, need: null, at: n });
  return [tx(1, 'in', 'src-0', 200000), { ...tx(2, 'out', 'sub-0-0', 70000), fix: 'tour-fix', fixm: p, auto: true }, tx(3, 'out', 'sub-1-0', 24000), tx(4, 'out', 'sub-4-0', 9000),
    { id: 'tour-fix', t: 'fix', type: 'out', ref: 'sub-0-0', amount: 70000, day: 1, pay: null, from: p, auto: true },
    { id: 'tour-sub', t: 'sub', cat: 'cat-save', name: T('Neues Fahrrad'), kind: 'save', icon: 'star', sug: false, order: 20 }, { id: 'tour-ziel', t: 'target', ref: 'tour-sub', goal: 30000, months: 6, from: today(), start: 9000 }];
}
const hand = f => DB.all('tx').some(x => !x.auto && x.date >= thisMonth() && f(x));
/* at: was hervorgehoben wird; done: Aufgabe erledigt; ohne done geht es mit „Weiter“ voran; sheet: Hilfe im geöffneten Formular */
const STEPS = [
  { at: () => '#nav .add', done: () => hand(x => x.type === 'in'), h: T('Trag dein Einkommen ein'), p: () => [T('Tippe auf das Plus.')], sheet: T('Tippe auf „Einnahme“, gib zum Beispiel 2000 ein, wähle „Gehalt“ und speichere.') },
  { at: () => '.hero', h: T('Das ist noch frei'), p: () => [T('Einnahmen minus alles, was schon weg ist oder diesen Monat noch kommt. Die Miete haben wir für die Übung schon eingetragen.')] },
  { at: () => '#nav .add', done: () => hand(x => typ(x) === 'out'), h: T('Jetzt eine Ausgabe'), p: () => [T('Tippe wieder auf das Plus.')], sheet: T('Gib zum Beispiel 35 ein, wähle „Lebensmittel“ und speichere.') },
  { at: () => '.wo', h: T('Wohin dein Geld geht'), p: () => [T('Jede Farbe ist eine Kategorie. Mit einem Tipp darauf siehst du, was dahintersteckt.')] },
  { at: () => '.stand', h: T('Wo du stehst'), p: () => [T('Die Pfeile zeigen den Abstand zum Vormonat, links steht der Stand zu deinen Zielen.')] },
  { at: () => ui.tab === 'save' ? '[data-act=tgfeed]' : '.look [data-v=save]', stay: true, done: () => hand(x => x.ref === 'tour-sub'), h: T('Füttere den Hamster'), p: () => [ui.tab === 'save' ? T('Tippe auf „Füttern“ und leg etwas zurück.') : T('Das ist ein Sparziel. Tippe darauf.')], sheet: T('Gib zum Beispiel 50 ein und speichere.') },
  { at: () => '#nav', h: T('Und der Rest'), p: () => [`<strong>${T('Buchungen')}</strong>: ${T('alles, was du eingetragen hast')}`, `<strong>${T('Auswertung')}</strong>: ${T('Monate und Jahre im Vergleich')}`, `<strong>${T('Mehr')}</strong>: ${T('Verträge, Urlaub, Ziele und Backup')}`] },
];
const Tour = {
  on: MODE === 'tour', n: +sessionStorage.getItem('tourstep') || 0, seen: -1,
  back: () => sessionStorage.getItem('tourback') || 'real',
  step() { while (STEPS[this.n]?.done?.()) this.go(this.n + 1); return STEPS[this.n]; },
  go(n) { this.n = n; sessionStorage.setItem('tourstep', n); },
  hint() { const s = this.on && DB.get('meta-start') && this.step(); return s?.sheet && form ? `<p class="thint">${s.sheet}</p>` : ''; },
  /* Während der Übung reagiert nur, was gerade dran ist. */
  blocks(el) {
    if (!this.on || el.closest('#sheet,#ask,#hm,#tour,#test')) return false;
    const s = STEPS[this.n]; return !s?.done || !el.matches(s.at());
  },
  draw() {
    const box = $('#tour'); if (!this.on || !DB.get('meta-start')) return;
    if (!$('#sheet').hidden || !$('#ask').hidden) { box.hidden = true; return; }
    const s = this.step(); box.hidden = false;
    if (!s) { const old = localStorage.getItem((this.back() === 'real' ? '' : this.back() + ':') + 'begun') === '1'; this.seen = -1; document.body.classList.add('lock');
      box.innerHTML = `<div class="tend" role="dialog" aria-modal="true">${pose('jubel')}<h1>${T('Du weißt jetzt Bescheid!')}</h1><p>${old ? T('Die Übungszahlen werden gelöscht. Deine echten Daten sind unverändert.') : T('Die Übungszahlen werden gelöscht. Dein Haushaltsbuch startet bei null.')}</p><button class="btn" data-act="tourend">${old ? T('Zurück zu meinem Haushaltsbuch') : T('Mein Haushaltsbuch starten')}</button></div>`; return; }
    const fresh = this.seen !== this.n;
    if (fresh) { this.seen = this.n; if (!s.stay && ui.tab !== 'home') { ui.tab = 'home'; ui.month = thisMonth(); return render(true); } }
    box.innerHTML = `<div class="spot${s.at() === '#nav .add' ? ' round' : ''}"></div><div class="coach" role="dialog" aria-label="${s.h}"><div class="row">${pose('winkt')}<div class="grow"><span class="step">${T('{0} von {1}', this.n + 1, STEPS.length)}</span><b>${s.h}</b>${s.p().map(t => `<p>${t}</p>`).join('')}</div></div>${s.done ? '' : `<button class="btn" data-act="tournext">${T('Weiter')}</button>`}</div>`;
    const el = $(s.at()); if (el && !el.closest('#nav')) scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - 110));
    this.place(); requestAnimationFrame(() => this.place());
  },
  place() {
    const s = STEPS[this.n], spot = $('#tour .spot'), c = $('#tour .coach'), el = spot && s && $(s.at()); if (!el) return;
    const r = (s.at() === '#nav .add' ? el.querySelector('span') : el).getBoundingClientRect(), g = s.at() === '#nav' ? 0 : 5, H = innerHeight, h = c.offsetHeight;
    Object.assign(spot.style, { left: r.left - g + 'px', top: r.top - g + 'px', width: r.width + 2 * g + 'px', height: r.height + 2 * g + 'px' });
    const top = r.bottom + h + 32 < H ? r.bottom + 18 : r.top - h - 18 > 50 ? r.top - h - 18 : H - h - 24; c.style.top = top + 'px';
  },
  async end() {
    await DB.write({ clear: true }); Object.keys(localStorage).filter(k => k.startsWith('tour:')).forEach(k => localStorage.removeItem(k));
    const b = this.back(); ['tourstep', 'tourback'].forEach(k => sessionStorage.removeItem(k));
    sessionStorage.setItem('begin', '1'); Mode.go(b);
    sessionStorage.setItem('nointro', '1');
  },
};
addEventListener('scroll', () => Tour.on && Tour.place(), { passive: true }); addEventListener('resize', () => Tour.on && Tour.place());
const tourAct = {
  obgo: v => { const b = $('.obs'); b.scrollTo({ left: +v * b.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); },
  tour: () => { sessionStorage.setItem('tourback', MODE); sessionStorage.removeItem('tourstep'); Mode.go('tour', true); },
  tournext: () => { Tour.go(Tour.n + 1); Tour.draw(); }, tourend: () => Tour.end(),
};
