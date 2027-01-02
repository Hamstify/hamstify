'use strict';
/* Einführung beim ersten Öffnen: ein paar Bilder zum Wischen, danach auf Wunsch eine Übung zum Mitmachen.
   Die Übung läuft im eigenen Modus „tour“ mit eigener Datenbank. Sie wird am Ende geleert und berührt nie echte Daten. */

/* ---------- Bilder zum Wischen ---------- */
const obRow = (l, info, val, d) => `<div class="li"><span class="grow"><span class="between"><b>${l}</b><b class="num">${e0(val)}</b></span><span class="between"><span class="sub">${info}</span><span class="dl num good">${d}</span></span></span></div>`;
const SLIDES = [
  () => [pose('winkt'), T('Willkommen bei Hamstify'), T('Dein persönliches Haushaltsbuch. Einnahmen, Ausgaben und Ziele übersichtlich an einem Ort.')],
  () => [`<section class="card dash">${flow([['out', 112000], ['due', 24000], ['put', 25000], ['free', 64000]])}<div class="dts">${[['in', T('Einnahmen'), 225000, ''], ['out', T('Ausgaben'), 112000, '', 'out'], ['save', T('Gespart'), 25000, '', 'put'], ['free', T('Noch frei'), 64000, '', 'free']].map(x => `<div class="dz">${dtIn(x)}</div>`).join('')}</div></section>`, T('Dein Monat auf einen Blick'), T('Einnahmen, Ausgaben, Gespartes und was noch frei ist. Feste Kosten sind schon berücksichtigt.')],
  () => [`<section class="card stand"><p class="lead">${T('{0} mehr übrig als im {1}', `<b class="num good">${e0(18000)}</b>`, mDate('2026-05').toLocaleDateString(LOC, { month: 'long' }))}</p>${obRow(T('Ausgaben'), T('{0} von {1} Limits eingehalten', 3, 3), 112000, '▼ ' + e0(12000))}${obRow(T('Gespart'), T('Ziel erreicht'), 25000, '▲ ' + e0(6000))}</section>`, T('Fortschritte klar erkennen'), T('Jeder Monat wird mit dem Vormonat und deinen Zielen verglichen. So siehst du früh, wo du nachsteuern kannst.')],
  () => [`<div class="obl">${glyph('shield')}</div>`, T('Deine Daten bleiben bei dir'), T('Keine Anmeldung, keine Werbung, keine Bankverbindung. Alles wird nur auf diesem Gerät gespeichert.')],
];
let obAt = 0;
const vWelcome = () => `<div class="ob"><div class="obtop">${MODE === 'neu' ? `<button class="link" data-act="modeend">${T('Testlauf beenden')}</button>` : ''}<button class="link" id="obskip" data-act="obgo" data-v="${SLIDES.length - 1}">${T('Überspringen')}</button></div><div class="obs" tabindex="0" aria-label="${T('Einführung')}">${SLIDES.map(f => { const [pic, h, p] = f(); return `<section class="ob1"><div class="obv" aria-hidden="true">${pic}</div><h1>${h}</h1><p>${p}</p></section>`; }).join('')}</div><div class="obd" aria-hidden="true">${SLIDES.map(() => '<i></i>').join('')}</div><div class="obb"></div><input type="file" id="file" accept=".json,application/json" hidden></div>`;
function obDots() {
  const last = obAt === SLIDES.length - 1;
  document.querySelectorAll('.obd i').forEach((d, i) => d.classList.toggle('on', i === obAt)); $('#obskip').hidden = last;
  $('.obb').innerHTML = last ? `<p class="sub">${T('In der Einführung übst du mit Beispielzahlen. Danach werden sie gelöscht.')}</p><button class="btn" data-act="tour">${T('Einführung starten')}</button><button class="btn alt" data-act="start">${T('Ohne Einführung beginnen')}</button><button class="link mid" data-act="import">${T('Backup wiederherstellen')}</button>` : `<button class="btn" data-act="obgo" data-v="${obAt + 1}">${T('Weiter')}</button>`;
}
function obStart() { if (STORE.getItem('begun') !== '1') STORE.setItem('begun', '0'); const b = $('.obs'); b.scrollLeft = obAt * b.clientWidth; obDots(); }
document.addEventListener('scroll', e => { if (!e.target.classList?.contains('obs')) return; const n = Math.min(SLIDES.length - 1, Math.max(0, Math.round(e.target.scrollLeft / e.target.clientWidth))); if (n !== obAt) { obAt = n; obDots(); } }, true);

/* ---------- Übung ---------- */
/* Der Vormonat und ein Sparziel sind schon da, damit Vergleich und Hamster etwas zu zeigen haben. */
function tourItems() {
  const p = shiftMonth(thisMonth(), -1), d = p + '-01', tx = (n, type, ref, amount) => ({ id: 'tour-' + n, t: 'tx', type, ref, amount, date: d, note: '', need: null, at: n });
  return [tx(1, 'in', 'src-0', 200000), tx(2, 'out', 'sub-0-0', 70000), tx(3, 'out', 'sub-1-0', 24000), tx(4, 'out', 'sub-4-0', 9000),
    { id: 'tour-sub', t: 'sub', cat: 'cat-save', name: T('Neues Fahrrad'), kind: 'save', icon: 'star', sug: false, order: 20 }, { id: 'tour-ziel', t: 'target', ref: 'tour-sub', goal: 30000, months: 6, from: today(), start: 9000 }];
}
const CALM = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const hand = f => DB.all('tx').some(x => !x.auto && x.date >= thisMonth() && f(x));
/* at: was hervorgehoben wird; todo: was zu tun ist; done: Aufgabe erledigt, ohne done geht es mit „Weiter“ voran;
   sheet: Schritte im geöffneten Formular als [Text, erledigt, Stelle] */
const tAmt = n => [T('Gib einen Betrag ein, zum Beispiel {0}.', n), () => parseMoney($('#amt')?.value || '') > 0, '#sheet .amount'];
const tSave = [T('Tippe auf „Speichern“.'), () => false, '#sheet .stick [data-act=savetx]'];
const outs = n => () => DB.all('tx').filter(x => !x.auto && x.date >= thisMonth() && typ(x) === 'out').length >= n;
const STEPS = [
  { at: () => '#nav .add', done: () => hand(x => x.type === 'in'), h: T('Einkommen eintragen'), p: () => [], todo: () => T('Tippe auf das grüne Plus.'),
    sheet: [[T('Wähle oben „Einnahme“.'), () => form.type === 'in', '#sheet [data-act=ftype][data-v=in]'], tAmt(2000), [T('Wähle „Gehalt“.'), () => !!form.ref, '#sheet [data-act=fref][data-v=src-0]'], tSave] },
  { at: () => '#nav .add', done: outs(1), h: T('Miete eintragen'), p: () => [T('Feste Kosten trägst du einmal ein. Danach kommen sie jeden Monat automatisch.')], todo: () => T('Tippe noch einmal auf das grüne Plus.'),
    sheet: [tAmt(700), [T('Wähle „Miete (warm)“.'), () => !!form.ref, '#sheet [data-act=fref][data-v=sub-0-0]'], [T('Wähle „Jeden Monat“.'), () => repOf(form) !== 'once', '#sheet [data-act=frep][data-v=mon]'], tSave] },
  { at: () => '.dash', h: T('Dein Monat'), p: () => [T('Von deinem Einkommen ist die Miete schon abgezogen. Rechts unten steht, was dir noch bleibt.'), T('Später kannst du jede Zahl antippen, um mehr zu sehen.')] },
  { at: () => '#nav .add', done: outs(2), h: T('Ausgabe eintragen'), p: () => [T('Im Alltag reichen Betrag und ein Tipp auf die Kategorie.')], todo: () => T('Tippe auf das grüne Plus.'),
    sheet: [tAmt(35), [T('Tippe auf „Lebensmittel“. Damit ist die Ausgabe gespeichert.'), () => false, '#sheet [data-act=fref][data-v=sub-1-0]']] },
  { at: () => '.wo', h: T('Ausgaben im Überblick'), p: () => [T('Jede Farbe steht für eine Kategorie. Mit einem Tipp darauf siehst du die einzelnen Posten.')] },
  { at: () => ui.tab === 'save' ? '[data-act=tgfeed]' : '.look [data-v=save]', stay: true, done: () => hand(x => x.ref === 'tour-sub'), h: T('Auf ein Ziel sparen'), p: () => ui.tab === 'save' ? [T('Mit jeder Einzahlung kommst du deinem Ziel näher.')] : [],
    todo: () => ui.tab === 'save' ? T('Tippe auf „Füttern“.') : T('Öffne das Sparziel „{0}“.', T('Neues Fahrrad')), sheet: [tAmt(50), tSave] },
  { at: () => '#nav', show: true, h: T('Weitere Bereiche'), p: () => [Tour.toured ? T('Jetzt kennst du alle Bereiche. Du kannst den Rundgang noch einmal ansehen oder die Einführung abschließen.') : T('Ein kurzer Rundgang zeigt dir, was du wo findest. Du musst dabei nichts antippen.')] },
];
/* Rundgang: [Stelle, Titel, Erklärung]; ohne Titel nur ein schneller Schritt zurück. false: zeigen, aber nicht antippen. */
const more = '#nav [data-v=set]', shut = '#sheet [data-act=close]';
const SHOW = [
  ['#nav [data-v=tx]', T('Buchungen'), T('Alle Einnahmen und Ausgaben nach Tagen, mit Suche und Filter.')],
  ['#nav [data-v=rep]', T('Auswertung'), T('Dein Monat im Detail.')],
  ['#main [data-act=rep][data-v=year]', T('Jahr'), T('Alle Monate eines Jahres auf einen Blick.')],
  ['#main [data-act=rep][data-v=cmp]', T('Vergleich'), T('Zwei Zeiträume direkt nebeneinander.')],
  [more, T('Mehr'), T('Hier findest du alles Weitere.')],
  ['#main [data-v=fix]', T('Verträge & Abos'), T('Feste Kosten, die automatisch eingetragen werden.')], [more],
  ['#main [data-v=trips]', T('Urlaub & Events'), T('Eigene Kosten für Reisen, bezahlt aus der Urlaubskasse.')], [more],
  ['#main [data-act=goals]', T('Ziele & Limits'), T('Lege fest, was du sparen und höchstens ausgeben möchtest.')], [shut],
  ['#main [data-act=feats]', T('Erfolge'), T('Was du mit deinem Haushaltsbuch schon geschafft hast.')], [shut],
  ['#main [data-act=export]', T('Backup sichern'), T('Speichert deine Daten als Datei. Am besten einmal im Monat.'), false],
];
const Tour = {
  on: MODE === 'tour', n: +sessionStorage.getItem('tourstep') || 0, seen: -1,
  back: () => sessionStorage.getItem('tourback') || 'real',
  step() { while (STEPS[this.n]?.done?.()) this.go(this.n + 1); return STEPS[this.n]; },
  go(n) { this.n = n; sessionStorage.setItem('tourstep', n); },
  hint() { const s = this.on && DB.get('meta-start') && this.step(); return s?.sheet && form ? '<div class="thint" id="thint" role="status"></div>' : ''; },
  /* Im Formular steht immer nur der nächste Handgriff; die passende Stelle pulsiert und rückt bei Bedarf ins Bild. */
  guide() {
    const box = $('#thint'), l = STEPS[this.n]?.sheet; document.querySelectorAll('#sheet .tnow').forEach(e => e.classList.remove('tnow')); if (!box || !l || !form) return;
    const i = l.findIndex(x => !x[1]()), html = `<span class="segs" aria-hidden="true">${l.map((x, k) => `<i class="${k < i ? 'on' : ''}"></i>`).join('')}</span><b>${l[i][0]}</b>`;
    const el = $(l[i][2]), neu = box.innerHTML !== html; if (neu) box.innerHTML = html; el?.classList.add('tnow');
    if (neu && el && i) { const r = el.getBoundingClientRect(), H = visualViewport?.height || innerHeight; if (r.top < box.getBoundingClientRect().bottom + 8 || r.bottom > H - 90 && !el.closest('.stick')) el.scrollIntoView({ block: 'center', behavior: CALM() ? 'auto' : 'smooth' }); }
  },
  /* Während der Übung reagiert nur, was gerade dran ist. */
  blocks(el) {
    if (!this.on || this.sim || el.closest('#sheet,#ask,#hm,#tour,#test')) return false;
    const s = STEPS[this.n]; return !s?.done || !el.matches(s.at());
  },
  draw() {
    const box = $('#tour'); if (!this.on || this.sim || !DB.get('meta-start')) return;
    if (!$('#sheet').hidden || !$('#ask').hidden) { box.hidden = true; return; }
    const s = this.step(); box.hidden = false;
    if (!s) { const old = localStorage.getItem((this.back() === 'real' ? '' : this.back() + ':') + 'begun') === '1'; this.seen = -1; document.body.classList.add('lock');
      box.innerHTML = `<div class="tend" role="dialog" aria-modal="true">${pose('jubel')}<h1>${T('Einführung abgeschlossen')}</h1><p>${old ? T('Die Übungszahlen werden gelöscht. Deine echten Daten sind unverändert.') : T('Die Übungszahlen werden gelöscht. Dein Haushaltsbuch startet bei null.')}</p><button class="btn" data-act="tourend">${old ? T('Zurück zu meinem Haushaltsbuch') : T('Mein Haushaltsbuch starten')}</button></div>`; return; }
    const fresh = this.seen !== this.n;
    if (fresh) { this.seen = this.n; if (!s.stay && ui.tab !== 'home') { ui.tab = 'home'; ui.month = thisMonth(); return render(true); } }
    const back = this.n && !STEPS[this.n - 1].done, todo = s.todo?.();
    box.innerHTML = `<div class="spot${s.at() === '#nav .add' ? ' round' : ''}${s.done ? ' act' : ''}"></div><div class="coach" role="dialog" aria-label="${esc(s.h)}"><div class="between"><span class="step">${T('Schritt {0} von {1}', this.n + 1, STEPS.length)}</span><button class="link" data-act="tourend">${T('Einführung beenden')}</button></div><div class="segs" aria-hidden="true">${STEPS.map((x, i) => `<i class="${i <= this.n ? 'on' : ''}"></i>`).join('')}</div><div class="row">${pose('winkt')}<div class="grow"><b>${s.h}</b>${s.p().map(t => `<p>${t}</p>`).join('')}${todo ? `<p class="todo">${todo}</p>` : ''}</div></div>${s.done && !back ? '' : `<div class="duo">${back ? `<button class="btn alt" data-act="tourback">${T('Zurück')}</button>` : ''}${s.show && this.toured ? `<button class="btn alt" data-act="tourshow">${T('Noch einmal')}</button>` : ''}${s.done ? '' : s.show && !this.toured ? `<button class="btn tnow" data-act="tourshow">${T('Rundgang starten')}</button>` : `<button class="btn tnow" data-act="tournext">${T('Weiter')}</button>`}</div>`}</div>`;
    const el = $(s.at()); if (el && !el.closest('#nav')) scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - 24));
    this.place(); requestAnimationFrame(() => this.place());
  },
  place() {
    const s = STEPS[this.n], spot = $('#tour .spot'), c = $('#tour .coach'), el = spot && s && $(s.at()); if (!el) return;
    /* Die Stelle zum Antippen pulsiert; gemessen wird ihre Ruhegröße. */
    const add = s.at() === '#nav .add', t = add ? el.querySelector('span') : el, q = t.getBoundingClientRect(), w = t.offsetWidth, k = t.offsetHeight, x = q.left + (q.width - w) / 2, y = q.top + (q.height - k) / 2, r = { left: x, top: y, width: w, height: k, bottom: y + k };
    document.querySelectorAll('#main .tnow,#nav .tnow').forEach(e => e !== t && e.classList.remove('tnow')); if (s.done) t.classList.add('tnow');
    const g = s.at() === '#nav' ? 0 : add ? 14 : s.done ? 7 : 5, H = innerHeight, h = c.offsetHeight;
    Object.assign(spot.style, { left: r.left - g + 'px', top: r.top - g + 'px', width: r.width + 2 * g + 'px', height: r.height + 2 * g + 'px' });
    const low = H - h - 24, top = r.bottom + h + 32 < H ? r.bottom + 18 : r.top - h - 18 > 12 ? r.top - h - 18 : low; c.style.top = top + 'px';
    /* Passt die Karte nicht ganz auf den Schirm, endet der helle Ausschnitt über der Erklärung. */
    if (top === low && low > r.top + 60 && low < r.bottom + g + 10) spot.style.height = low - r.top + g - 14 + 'px';
  },
  /* Rundgang: Ein Punkt spielt den Finger und öffnet die Bereiche wirklich. Eigene Tipps sind so lange gesperrt. */
  async show() {
    const id = this.sim = {}, box = $('#tour'), wait = ms => new Promise(f => setTimeout(f, ms)), stops = SHOW.filter(x => x[1]).length, tab = t => { ui.tab = t; render(true); };
    ui.rep = 'month'; tab('home'); box.hidden = false; box.className = 'sim';
    box.innerHTML = `<i class="finger" style="left:${innerWidth / 2}px;top:${innerHeight * .4}px"></i><div class="coach cap" role="status"><div class="between"><span class="step">${T('Rundgang')}</span><button class="link" data-act="tourskip">${T('Überspringen')}</button></div><div class="segs" aria-hidden="true">${'<i></i>'.repeat(stops)}</div><b></b><p></p></div>`;
    const dot = box.querySelector('.finger'), cap = box.querySelector('.cap'), segs = cap.querySelectorAll('.segs i'); let n = 0;
    for (const [at, h, p, tap] of SHOW) {
      const el = $(at); if (!el) continue;
      if (h) { segs[n++].classList.add('on'); cap.querySelector('b').textContent = h; cap.querySelector('p').textContent = p; }
      if (el.closest('#main')) scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - innerHeight * .3));
      const r = el.getBoundingClientRect(); cap.classList.toggle('up', !el.closest('#nav,#sheet') && r.bottom > innerHeight - cap.offsetHeight - 110);
      dot.classList.remove('rest'); dot.style.left = r.left + r.width / 2 + 'px'; dot.style.top = r.top + r.height / 2 + 'px';
      await wait(h ? 750 : 550); if (this.sim !== id) return;
      if (tap !== false) { dot.classList.add('tap'); await wait(260); if (this.sim !== id) return; el.isConnected && el.click(); await wait(60); dot.classList.remove('tap'); dot.classList.add('rest'); }
      await wait(h ? 1800 : 200); if (this.sim !== id) return;
    }
    this.showEnd();
  },
  showEnd() { this.sim = null; this.toured = true; $('#tour').className = ''; if (!$('#sheet').hidden) closeSheet(); ui.tab = 'home'; ui.rep = 'month'; render(true); },
  async end() {
    this.sim = null;
    await DB.write({ clear: true }); Object.keys(localStorage).filter(k => k.startsWith('tour:')).forEach(k => localStorage.removeItem(k));
    const b = this.back(); ['tourstep', 'tourback'].forEach(k => sessionStorage.removeItem(k));
    sessionStorage.setItem('begin', '1'); Mode.go(b);
    sessionStorage.setItem('nointro', '1');
  },
};
addEventListener('scroll', () => Tour.on && Tour.place(), { passive: true }); addEventListener('resize', () => Tour.on && Tour.place());
const tourAct = {
  obgo: v => { const b = $('.obs'); b.scrollTo({ left: +v * b.clientWidth, behavior: CALM() ? 'auto' : 'smooth' }); },
  tour: () => { sessionStorage.setItem('tourback', MODE); sessionStorage.removeItem('tourstep'); Mode.go('tour', true); },
  tourshow: () => { Tour.show(); }, tourskip: () => Tour.showEnd(), tournext: () => { Tour.go(Tour.n + 1); Tour.draw(); }, tourback: () => { Tour.go(Tour.n - 1); Tour.draw(); }, tourend: () => Tour.end(),
};
if (Tour.on) { document.documentElement.classList.add('touring'); const later = () => setTimeout(() => Tour.guide()); addEventListener('click', later); addEventListener('input', later); }
