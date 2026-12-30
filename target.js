'use strict';
/* Sparziele mit Zeitraum: Jedes Ziel hat eine eigene Spar-Kategorie (ref), alles darauf Gebuchte füttert den Hamster.
   Gespeichert: goal, months ab from, start = vorher schon Gespartes, since = Zeitstempel, falls es die Kategorie schon gab,
   done = Tag des Erreichens, early = ohne volles Ziel abgeschlossen. */
const tgEnd = t => dayIn(shiftMonth(t.from.slice(0, 7), t.months), +t.from.slice(8));
const tgs = () => DB.all('target').filter(t => !t.done).sort((a, b) => tgEnd(a).localeCompare(tgEnd(b)));
const tgTx = t => DB.all('tx').filter(x => x.type === 'out' && x.ref === t.ref && x.date <= today() && (!t.since || (x.at || 0) >= t.since));
const tgSum = t => (t.start || 0) + tgTx(t).reduce((a, x) => a + x.amount, 0);
const tgPct = t => Math.min(100, Math.max(0, Math.floor(tgSum(t) / t.goal * 100)));
const tgName = t => DB.get(t.ref)?.name || T('Sparziel');
const tgStage = p => Math.min(5, 1 + Math.floor(p / 20));
/* Restbeträge unter einem Euro mit Cent, damit nie „noch 0 €“ dasteht */
const tgRest = c => c < 100 ? e2(c) : e0(c);
const tgDays = t => Math.round((new Date(tgEnd(t) + 'T12:00') - new Date(today() + 'T12:00')) / 864e5);
/* Innerhalb einer Stufe wird er mit jeder Fütterung ein wenig breiter, damit jede Einzahlung sichtbar ist. */
const tgHam = p => `<div class="tgham"><img src="hamster-ziel${tgStage(p)}.webp" alt="${T('Hamster, zu {0} % satt', p)}" style="--w:${(1 + (p >= 100 ? 1 : p % 20 / 20) * .08).toFixed(3)}"></div>`;
function tgInfo(t) {
  const d = tgDays(t), rest = t.goal - tgSum(t), n = Math.round(d / 30.44);
  if (d < 0) return T('Die Zeit ist um. {0} hast du schon zusammen, das bleibt dir.', e0(tgSum(t)));
  if (d === 0) return T('Heute ist der letzte Tag, es fehlen {0}.', tgRest(rest));
  return d > 45 ? T('Noch {0} Monate, etwa {1} im Monat reichen.', n, e0(Math.ceil(rest / n / 100) * 100)) : T(d === 1 ? 'Noch 1 Tag, es fehlen {1}.' : 'Noch {0} Tage, es fehlen {1}.', d, tgRest(rest));
}
function tgCard(t, fold) {
  const p = tgPct(t), id = esc(t.id), over = tgDays(t) < 0, rate = contracts().find(f => f.ref === t.ref && !ended(f, today()));
  const edit = `<button class="link" data-act="tgedit" data-v="${id}">${T('Bearbeiten')}</button>`;
  if (fold && SHUT.has('target')) return shutCard('target', 'hero', `<img src="hamster-ziel${tgStage(p)}.webp" alt="">`, esc(tgName(t)), over ? T('Die Zeit ist um') : T('{0} von {1}', m0(tgSum(t)), e0(t.goal)), `<b class="num">${p} %</b>`);
  return `<section class="card hero tgt">${fold ? openHead('target', esc(tgName(t)), edit) : `<div class="between"><h2>${esc(tgName(t))}</h2>${edit}</div>`}
    <div class="row">${tgHam(p)}<div class="grow"><div class="big">${p} %</div><div class="sub">${T('{0} von {1}', `<b class="num">${m0(tgSum(t))}</b>`, `<span class="num">${e0(t.goal)}</span>`)}</div><div class="bar wide" role="img" aria-label="${T('{0} % geschafft', p)}"><i class="ok" style="width:${p}%"></i></div><div class="sub">${T('bis {0}', dLong(tgEnd(t)))}</div></div></div>
    <p class="sub">${tgInfo(t)}</p><div class="duo">${over ? `<button class="btn" data-act="tgmore" data-v="${id}">${T('Verlängern')}</button><button class="btn alt" data-act="tgstop" data-v="${id}">${T('Abschließen')}</button>`
      : `<button class="btn" data-act="tgfeed" data-v="${id}">${T('Füttern')}</button>${rate ? `<button class="btn alt" data-act="editfix" data-v="${esc(rate.id)}">${T('Sparrate {0}', e0(rate.amount))}</button>` : `<button class="btn alt" data-act="tgauto" data-v="${id}">${T('+ Sparrate')}</button>`}`}</div></section>`;
}
/* Startseite: das Ziel, das zuerst fällig ist; weitere stehen auf der Sparseite. */
function tgHome(m) {
  const l = m === thisMonth() ? tgs() : []; if (!l.length) return '';
  return tgCard(l[0], true) + (l.length > 1 ? `<button class="link mid notes" data-act="tab" data-v="save">${T(l.length === 2 ? '1 weiteres Sparziel' : '{0} weitere Sparziele', l.length - 1)}</button>` : '');
}

/* ---------- Anlegen und Ändern ---------- */
/* Das Formular klappt auf der Sparseite auf; zum Bearbeiten steht dasselbe Formular in einem Blatt. */
const tgFold = () => { const on = ui.tg && !ui.tg.id; return `<section class="card tgnew"><button class="row" data-act="tgopen" aria-expanded="${!!on}"><img src="hamster-ziel1.webp" alt=""><span class="grow"><b>${tgs().length ? T('Weiteres Sparziel setzen') : T('Sparziel mit Zeitraum setzen')}</b><span class="sub">${T('Füttere den Hamster, bis er prall voller Gold ist.')}</span></span><span class="chev">${on ? '⌃' : '⌄'}</span></button>${on ? `<div id="tgf">${tgBody()}</div>` : ''}</section>`; };
const TGM = [[3, T('3 Monate')], [6, T('6 Monate')], [12, T('1 Jahr')], [24, T('2 Jahre')]];
function tgBody() {
  const f = ui.tg;
  return `<label class="lab" for="tgname">${T('Worauf sparst du?')}${REQ}</label><input class="field" id="tgname" maxlength="40" autocomplete="off" placeholder="${T('z. B. Neues Fahrrad')}" value="${esc(f.name)}">
    <label class="lab" for="tggoal">${T('Wie viel brauchst du? (Euro)')}${REQ}</label><input class="field" id="tggoal" inputmode="decimal" autocomplete="off" placeholder="${T('z. B. 800')}" value="${esc(f.goal)}">
    <span class="lab">${f.id ? T('Wie lange ab dem {0}?', dLong(f.from)) : T('In welcher Zeit?')}${REQ}</span><div class="chips">${TGM.map(([n, l]) => chip('tgmon', n, l, !f.other && +f.months === n)).join('')}${chip('tgmon', '', T('Andere'), f.other)}</div>
    ${f.other ? `<label class="lab" for="tgmonths">${T('Anzahl der Monate')}${REQ}</label><input class="field" id="tgmonths" inputmode="numeric" maxlength="3" autocomplete="off" value="${esc(f.months)}">` : ''}
    <label class="lab" for="tghave">${T('Schon gespart (Euro)')}</label><input class="field" id="tghave" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(f.have)}"><p class="sub">${T('Zählt nur für dieses Ziel und erscheint nicht als Buchung.')}</p>
    <p class="tghint" id="tghint" aria-live="polite">${tgHint()}</p>${NOTE}<div class="err" role="alert"></div><button class="btn" data-act="tgsave">${f.id ? T('Speichern') : T('Sparziel starten')}</button>${f.id ? `<button class="btn del" data-act="tgdel">${T('Sparziel löschen')}</button>` : ''}`;
}
const tgMonths = v => /^\s*\d{1,3}\s*$/.test(v) && +v >= 1 && +v <= 120 ? +v : null;
function tgHint() {
  const f = ui.tg, goal = posMoney(f.goal), n = tgMonths(f.months), old = f.id && DB.get(f.id); if (!goal || !n) return '';
  const end = tgEnd({ from: f.from, months: n }), rest = goal - (posMoney(f.have || '0') || 0) - (old ? tgSum(old) - (old.start || 0) : 0), left = old ? Math.max(1, Math.round(tgDays({ from: f.from, months: n }) / 30.44)) : n;
  return rest > 0 && end > today() ? T('Etwa {0} im Monat bis zum {1}.', `<b>${F0.format(Math.ceil(rest / left / 100))}</b>`, dLong(end)) : '';
}
const tgDraw = () => { $('#tgf').innerHTML = tgBody(); };
const tgErr = m => { const e = $('#tgf .err'); e.textContent = m; e.scrollIntoView({ block: 'nearest' }); };
const tgNew = () => ({ name: '', goal: '', have: '', months: 12, from: today() });
async function tgSave() {
  const f = ui.tg, name = f.name.trim(), goal = posMoney(f.goal), have = f.have.trim() ? posMoney(f.have) : 0, months = tgMonths(f.months), old = f.id && DB.get(f.id), low = name.toLowerCase();
  if (!name) return tgErr(T('Bitte trage ein, worauf du sparst.'));
  if (!goal) return tgErr(T('Bitte gib einen Betrag ein.'));
  if (!months) return tgErr(T('Bitte gib zwischen 1 und 120 Monaten an.'));
  if (have == null) return tgErr(T('Bitte prüfe die Beträge.'));
  if (!old && have >= goal) return tgErr(T('So viel hast du ja schon gespart. Setz dir ein höheres Ziel.'));
  if (old && tgEnd({ from: f.from, months }) < today()) return tgErr(T('Dieser Zeitraum ist schon vorbei.'));
  const cat = saveCat().id, twin = DB.all('sub').find(s => s.cat === cat && s.id !== old?.ref && s.name.toLowerCase() === low);
  if (twin && (old || twin.pot)) return tgErr(T('Diesen Namen gibt es schon.'));
  if (twin && tgs().some(t => t.ref === twin.id)) return tgErr(T('Dafür läuft schon ein Sparziel.'));
  const sub = old ? { ...DB.get(old.ref), name } : twin ? { ...twin, sug: false, arch: false } : { id: uid(), t: 'sub', cat, name, kind: 'save', icon: 'star', sug: false, order: Math.max(-1, ...subsOf(cat).map(s => s.order ?? 0)) + 1 };
  const t = { ...(old || { id: uid(), t: 'target', ref: sub.id, from: f.from, ...(twin && !twin.sug ? { since: Date.now() } : {}) }), goal, months, start: have };
  await DB.write({ put: [sub, t] }); ui.tg = null; if (old) closeSheet(); render(!old); toast(old ? T('Gespeichert') : T('Los geht’s, der Hamster hat Hunger!'));
}
async function tgDel() {
  const t = DB.get(ui.tg.id), has = [...DB.items.values()].some(x => ['tx', 'fix'].includes(x.t) && x.ref === t.ref);
  if (!await ask(T('Sparziel löschen?'), has ? T('Deine Einzahlungen bleiben als Gespartes erhalten.') : T('„{0}“ wird entfernt.', tgName(t)), T('Löschen'), true)) return;
  const u = await change({ del: [t.id, ...(has || t.since ? [] : [t.ref])] }); ui.tg = null; closeSheet(); render(); undoToast(T('Sparziel gelöscht'), u);
}
const goalAct = {
  tgopen: () => { ui.tg = ui.tg && !ui.tg.id ? null : tgNew(); render(); }, tgsave: tgSave, tgdel: tgDel,
  tgmon: v => { ui.tg.other = !v; if (v) ui.tg.months = +v; tgDraw(); if (!v) $('#tgmonths').select(); },
  tgedit: v => { const t = DB.get(v); ui.tg = { id: v, name: tgName(t), goal: inp(t.goal), have: t.start ? inp(t.start) : '', months: t.months, from: t.from, other: !TGM.some(x => x[0] === t.months) }; if (ui.tab === 'save') render(); sheet(T('Sparziel bearbeiten'), `<div id="tgf">${tgBody()}</div>`); },
  tgfeed: v => openForm({ type: 'save', plan: true, date: today(), ref: DB.get(v).ref }),
  tgauto: v => { const t = DB.get(v), n = Math.max(1, Math.round(tgDays(t) / 30.44)); editFix({ id: uid(), t: 'fix', type: 'save', ref: t.ref, amount: Math.max(100, Math.ceil((t.goal - tgSum(t)) / n / 100) * 100), day: 1, pay: null, from: thisMonth() }); },
  tgmore: async v => { const t = DB.get(v), far = addDays(today(), 85); let months = t.months; while (tgEnd({ ...t, months }) < far) months++; const u = await change({ put: [{ ...t, months }] }); render(); undoToast(T('Verlängert bis {0}', dLong(tgEnd({ ...t, months }))), u); },
  tgstop: async v => { const u = await change({ put: [{ ...DB.get(v), done: today(), early: true }] }); render(); undoToast(T('Abgeschlossen. Dein Gespartes bleibt dir.'), u); },
  tgbye: () => burstBye(),
};
document.addEventListener('input', e => { const k = { tgname: 'name', tggoal: 'goal', tghave: 'have', tgmonths: 'months' }[e.target.id]; if (k && ui.tg) { ui.tg[k] = e.target.value; $('#tghint').innerHTML = tgHint(); } });

/* ---------- Füttern und Feiern ---------- */
/* Merkt sich je Ziel den letzten Stand; steigt er, darf der Hamster kauen. */
const tgSeen = new Map(), YUM = [T('Mampf, lecker!'), T('Das hat geschmeckt!'), T('Hmm, mehr davon!')];
function tgFed() {
  let fed = null;
  for (const t of tgs()) { const s = tgSum(t), b = tgSeen.get(t.id); if (b != null && s > b) fed = { t, b }; tgSeen.set(t.id, s); }
  if (!fed) return null;
  const { t, b } = fed, p = tgPct(t), up = tgStage(p) > tgStage(Math.max(0, Math.floor(b / t.goal * 100)));
  return { img: 'ziel' + tgStage(p), feed: true, title: up ? T('Da wächst ein Bäuchlein!') : YUM[tgTx(t).length % 3], text: T('{0} % für „{1}“, noch {2}.', p, esc(tgName(t)), tgRest(t.goal - tgSum(t))) };
}
/* Schließt erreichte Ziele ab. Werden Einzahlungen danach gelöscht, läuft das Ziel weiter; Entnahmen ändern nichts mehr. */
async function tgCheck() {
  const hit = tgs().filter(t => tgSum(t) >= t.goal), back = DB.all('target').filter(t => t.done && !t.early && (t.start || 0) + tgTx(t).reduce((a, x) => a + Math.max(0, x.amount), 0) < t.goal);
  if (!hit.length && !back.length) return false;
  await DB.write({ put: [...hit.map(t => ({ ...t, done: today() })), ...back.map(({ done, ...t }) => t)] }); render();
  hit.forEach(t => tgSeen.delete(t.id)); if (!hit.length) return false;
  if (!cheer.on()) { toast(T('Sparziel „{0}“ erreicht!', hit.map(tgName).join(', '))); return true; }
  await burst(hit); return true;
}
let burstOn = 0;
async function burst(l) {
  const me = ++burstOn, box = $('#hm'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, sum = l.reduce((a, t) => a + t.goal, 0), rate = contracts().some(f => l.some(t => t.ref === f.ref) && !ended(f, today()));
  clearTimeout(cheerT); await Promise.all([5, 6].map(n => { const i = new Image(); i.src = `hamster-ziel${n}.webp`; return i.decode().catch(() => {}); }));
  box.innerHTML = `<div class="burst${calm ? ' pop' : ''}" role="dialog" aria-modal="true" aria-label="${T('Sparziel geschafft!')}"><div class="bham"><img src="hamster-ziel5.webp" alt=""><img src="hamster-ziel6.webp" alt=""></div><canvas aria-hidden="true"></canvas><div class="btxt"><h1>${T('Sparziel geschafft!')}</h1><div class="big">${e0(sum)}</div><p>${T('für „{0}“ zusammengehamstert', esc(l.map(tgName).join(', ')))}</p>${rate ? `<p class="sub">${T('Deine Sparrate läuft weiter, bis du sie beendest.')}</p>` : ''}<button class="btn" data-act="tgbye">${T('Weiter hamstern')}</button></div></div>`;
  box.hidden = false; document.body.classList.add('lock'); document.activeElement?.blur?.();
  if (calm) return;
  setTimeout(() => { if (me !== burstOn || !$('.burst')) return; $('.burst').classList.add('pop'); coinShow($('.burst canvas'), $('.bham')); }, 1350);
}
function burstBye() { burstOn++; $('#hm').hidden = true; $('#hm').innerHTML = ''; document.body.classList.remove('lock'); DB.dirty = true; }
/* Ein Bild der Münze reicht; gedreht wird sie über die Breite. */
function coinPic(s) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), r = s / 2; c.width = c.height = s;
  const disc = (k, a, b) => { const f = g.createLinearGradient(0, r - r * k, s, r + r * k); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.beginPath(); g.arc(r, r, r * k, 0, 7); g.fill(); };
  disc(.98, '#ffeaa6', '#a86a0c'); disc(.84, '#d8941b', '#ffe08a'); disc(.76, '#ffd862', '#e3a126');
  g.strokeStyle = 'rgba(255,250,215,.75)'; g.lineWidth = s * .05; g.lineCap = 'round'; g.beginPath(); g.arc(r, r, r * .58, 3.5, 4.6); g.stroke(); return c;
}
/* Erst schießen die Münzen aus dem Maul, dann regnen sie über den ganzen Bildschirm. */
function coinShow(cv, ham) {
  const k = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, g = cv.getContext('2d'), pic = coinPic(96), b = ham.getBoundingClientRect(), mx = b.left + b.width * .497, my = b.top + b.height * .335, rnd = (a, z) => a + Math.random() * (z - a);
  cv.width = W * k; cv.height = H * k; g.scale(k, k);
  const l = [], G = H * 1.15; let t0 = 0, last = 0, shot = 0, rain = 0;
  const step = now => {
    if (!cv.isConnected) return; t0 ||= last = now; const t = (now - t0) / 1000, dt = Math.min(.034, (now - last) / 1000); last = now;
    for (const n = Math.min(140, t * 60); shot < n; shot++) { const up = Math.sqrt(2 * G * rnd(.12, 1.02) * my); l.push({ x: mx + rnd(-8, 8), y: my + rnd(-3, 5), vx: rnd(-.62, .62) * W, vy: -up, r: rnd(11, 19), s: .35, a: rnd(0, 6), w: rnd(5, 13), z: rnd(0, 6) }); }
    if (t > 1.3) for (const n = Math.min(110, (t - 1.3) * 42); rain < n; rain++) l.push({ x: rnd(0, W), y: -30, vx: rnd(-20, 20), vy: rnd(60, 260), r: rnd(8, 17), s: 1, a: rnd(0, 6), w: rnd(4, 11), z: rnd(0, 6) });
    g.clearRect(0, 0, W, H);
    for (let i = l.length; i--;) {
      const c = l[i]; c.vy += G * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.w * dt; c.s = Math.min(1, c.s + dt * 2.6);
      if (c.y > H + 40) { l.splice(i, 1); continue; }
      const r = c.r * c.s, q = Math.max(.12, Math.abs(Math.cos(c.a))); g.save(); g.translate(c.x, c.y); g.rotate(c.z); g.drawImage(pic, -r * q, -r, 2 * r * q, 2 * r); g.restore();
    }
    if (l.length || t < 4) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
/* Vorratskammer: geschaffte Sparziele */
const tgDone = () => { const l = DB.all('target').filter(t => t.done && !t.early).sort((a, b) => b.done.localeCompare(a.done)); return l.length ? `<section class="card" style="margin-top:20px"><h2>${T('Geschaffte Sparziele')}</h2>${l.map(t => `<div class="li">${tile('star', 'var(--c2)')}<span class="grow">${esc(tgName(t))}<div class="sub">${dLong(t.done)}</div></span><b class="num">${e0(t.goal)}</b></div>`).join('')}</section>` : ''; };
