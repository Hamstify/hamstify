'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const F0 = new Intl.NumberFormat(LOC, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const F2 = new Intl.NumberFormat(LOC, { style: 'currency', currency: 'EUR' });
const e0 = c => F0.format(Math.round(c / 100) || 0), e2 = c => F2.format(c / 100);
/* Minusbeträge sind überall rot, damit sie in Listen und Übersichten sofort auffallen. */
const red = (c, t) => c < 0 ? `<span class="neg">${t}</span>` : t, m0 = c => red(Math.round(c / 100), e0(c)), m2 = c => red(c, e2(c));
const inp = c => c == null ? '' : (c / 100).toFixed(c % 100 ? 2 : 0).replace('.', DEC);
const SIGN = `<button type="button" class="ib sign" data-act="sign" aria-label="${T('Vorzeichen wechseln')}">±</button>`;
const mDate = m => new Date(+m.slice(0, 4), (+m.slice(5, 7) || 1) - 1, 1);
const mName = m => m.length === 4 ? m : mDate(m).toLocaleDateString(LOC, { month: 'long', year: 'numeric' });
const mShort = m => m.length === 4 ? m : mDate(m).toLocaleDateString(LOC, { month: 'short', year: '2-digit' });
const KIND = { fix: T('Fix'), var: T('Variabel'), save: T('Sparen') };
const KINDS = Object.entries(KIND).filter(([k]) => k !== 'save');
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, LANG);
const live = t => DB.all(t).filter(i => !i.arch).sort(byOrder);
const REQ = `<sup class="req" aria-label="${T('Pflichtfeld')}">*</sup>`, NOTE = `<p class="sub"><span class="req">*</span> ${T('Pflichtfeld')}</p>`;
const subsOf = c => DB.all('sub').filter(s => s.cat === c).sort(byOrder);
const colOf = c => c?.save ? 'var(--accent)' : `var(--c${c && c.color >= 1 && c.color <= 8 ? c.color : 0})`;
const ui = { tab: 'home', from: 'home', chart: STORE.getItem('chart') === 'pct' ? 'pct' : 'pie', allOpen: false, month: thisMonth(), drill: null, more: STORE.getItem('more') === 'on', rep: 'month', year: thisMonth().slice(0, 4), sel: null, cmp: null, cmpMode: 'month', cmpCat: null, q: '', filt: 'all', ev: null, evCat: null };
let form = null;

/* ---------- Bausteine ---------- */
const seg = (act, cur, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
const chip = (act, v, label, on, col, g) => `<button class="chip" data-act="${act}" data-v="${esc(v)}" aria-pressed="${!!on}">${g ? `<span class="cg" style="--k:${col}">${glyph(g)}</span>` : ''}${esc(label)}</button>`;
const monthBar = () => `<div class="month"><button class="ib" data-act="month" data-v="-1" aria-label="${T('Voriger Monat')}">‹</button><b>${mName(ui.month)}</b><button class="ib" data-act="month" data-v="1" aria-label="${T('Nächster Monat')}" ${ui.month >= shiftMonth(thisMonth(), 1) ? 'disabled' : ''}>›</button></div>`;

function donut(parts, title, total) {
  const pos = parts.filter(p => p.val > 0), sum = pos.reduce((a, p) => a + p.val, 0);
  if (!sum) return `<div class="empty">${T('Hier gibt es noch keine Ausgaben.')}</div>`;
  let a = -Math.PI / 2; const R = 98, r = 60, pt = (q, w) => `${(100 + q * Math.cos(w)).toFixed(2)} ${(100 + q * Math.sin(w)).toFixed(2)}`;
  const arcs = pos.map(p => {
    const w = Math.min(p.val / sum * 2 * Math.PI, 2 * Math.PI - 1e-3), b = a + w, big = w > Math.PI ? 1 : 0;
    const d = `M${pt(R, a)}A${R} ${R} 0 ${big} 1 ${pt(R, b)}L${pt(r, b)}A${r} ${r} 0 ${big} 0 ${pt(r, a)}Z`; a = b;
    return `<path d="${d}" style="fill:${p.color}" data-act="${p.act}" data-v="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.label)}, ${e0(p.val)}"><title>${esc(p.label)}: ${e0(p.val)}</title></path>`;
  });
  return `<div class="donut"><svg viewBox="0 0 200 200" role="group" aria-label="${T('Verteilung {0}', esc(title))}">${arcs.join('')}</svg><div class="mid">${esc(title)}<b>${m0(total)}</b></div></div>`;
}
/* Ganze Prozente, die zusammen genau 100 ergeben (größte Reste werden aufgerundet) */
function percents(vals) {
  const sum = vals.reduce((a, v) => a + Math.max(0, v), 0); if (!sum) return vals.map(() => 0);
  const raw = vals.map(v => Math.max(0, v) / sum * 100), out = raw.map(Math.floor); let rest = 100 - out.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r % 1, i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest > 0 && raw[i] > 0) { out[i]++; rest--; } });
  return out;
}
/* Prozent-Ansicht: Die volle Breite jeder Leiste steht für 100 %. */
function shares(parts, title) {
  const l = [...parts].sort((a, b) => b.val - a.val), pc = percents(l.map(p => p.val)), sum = l.reduce((a, p) => a + Math.max(0, p.val), 0);
  if (!sum) return `<div class="empty">${T('Hier gibt es noch keine Ausgaben.')}</div>`;
  return `<div class="between sub" style="margin:4px 0 2px"><span>${T('Anteil an: {0}', esc(title))}</span><span class="num">100 % = ${e0(sum)}</span></div>` + l.map((p, i) => `<button class="li" data-act="${p.act}" data-v="${esc(p.id)}">${tile(p.icon, p.color)}<span class="grow"><span class="between"><span>${esc(p.label)}</span><b class="num pct">${p.val < 0 ? m0(p.val) : (pc[i] || '< 1') + ' %'}</b></span><div class="bar wide"><i style="width:${Math.max(0, p.val / sum * 100)}%;background:${p.color}"></i></div></span><span class="chev">›</span></button>`).join('');
}
const CHART = { pie: [T('Kuchendiagramm in Euro'), '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4a8.500 8.500 0 1 0 9 9h-9z"/><path d="M15 3.500A8.500 8.500 0 0 1 20.500 9H15z"/></svg>'], pct: [T('Balken in Prozent'), '%'] };
/* Diagramm mit Liste; ui.drill öffnet die Unterkategorien */
function breakdown(period, short) {
  const s = stats(period), cat = ui.drill && DB.get(ui.drill), subVal = x => s.sub[x.id] || 0;
  let parts, title, back = '';
  if (cat) {
    parts = subsOf(cat.id).map(x => ({ id: x.id, label: x.name, icon: iconOf(x), val: subVal(x), act: 'sublist' })).filter(p => p.val).sort((a, b) => b.val - a.val);
    parts.forEach((p, i) => p.color = `color-mix(in srgb, ${colOf(cat)} ${[100, 74, 54, 38, 27][i] || 18}%, var(--card))`);
    title = cat.name; back = `<button class="link" data-act="drill" data-v="" style="flex:none">${T('‹ Alle')}</button>`;
  } else {
    parts = expCats().sort(byOrder).map(c => ({ id: c.id, label: c.name, icon: iconOf(c), color: colOf(c), act: 'drill', lim: period.length === 7 ? limitOf(c.id, period) : null, val: subsOf(c.id).reduce((a, x) => a + subVal(x), 0) })).filter(p => p.val);
    title = T('Ausgaben');
  }
  const total = parts.reduce((a, p) => a + p.val, 0), max = Math.max(1, ...parts.map(p => p.val));
  const all = [...parts].sort((a, b) => b.val - a.val), vis = short && !cat && !ui.catAll ? all.filter((p, i) => i < 4) : all;
  const list = vis.map(p => `<button class="li" data-act="${p.act}" data-v="${esc(p.id)}">${tile(p.icon, p.color)}<span class="grow"><span class="lb">${esc(p.label)}${p.lim != null ? limPill({ ist: p.val, goal: p.lim }, period >= thisMonth()) : ''}</span><div class="bar"><i style="width:${Math.max(0, p.val / max * 100)}%;background:${p.color}"></i></div></span><b class="num">${m0(p.val)}</b><span class="chev">›</span></button>`).join('');
  return `<section class="card wo"><div class="between" style="min-height:44px">${back}<h2 class="grow">${cat ? esc(cat.name) : T('Ausgaben im Überblick')}</h2><div class="span" role="group" aria-label="${T('Darstellung')}">${Object.entries(CHART).map(([v, [l, i]]) => `<button data-act="chart" data-v="${v}" aria-label="${l}" aria-pressed="${v === ui.chart}"><span>${i}</span></button>`).join('')}</div></div>
    ${ui.chart === 'pct' ? shares(parts, title) : donut(parts, title, total) + `<div>${list}</div>${vis.length < all.length ? `<button class="link" data-act="catall">${T('{0} weitere anzeigen', all.length - vis.length)}</button>` : ''}`}</section>`;
}
/* Volles Grün mit Haken nur für Geschafftes, helles Grau für alles, was noch läuft. */
const ST = { star: ['done', T('übertroffen')], ok: ['done', T('erfüllt')], near: ['near', T('knapp verfehlt')], bad: ['bad', T('verfehlt')], run: ['off', T('läuft noch')], on: ['on', T('planmäßig')] };
function goalList(m, limits = true) {
  const col = { star: '--st-ok', ok: '--st-ok', near: '--st-near', bad: '--st-bad', run: '--st-on', on: '--st-on' };
  return goalRows(m).filter(g => limits || !g.cat).map(g => {
    const d = Math.abs(g.diff), t = d < 100 ? e2(d) : e0(d), txt = g.min ? (g.diff > 0 ? T('{0} mehr', t) : g.diff ? T('{0} fehlen', t) : T('genau erreicht')) : T(g.diff >= 0 ? '{0} übrig' : '{0} drüber', t);
    const w = g.goal ? Math.min(100, Math.max(0, g.ist / g.goal * 100)) : g.ist > 0 ? 100 : 0;
    return `<div class="li">${g.cat ? tile(iconOf(g.cat), colOf(g.cat)) : tile(g.name === T('Sparen') ? 'coins' : 'wallet', 'var(--accent)')}<span class="grow"><span class="between"><b>${esc(g.name)}</b><span class="pill ${ST[g.st][0]}">${ST[g.st][0] === 'done' ? glyph('check') : ''}${ST[g.st][1]}</span></span><span class="between sub"><span>${T(g.min ? '{0} von mind. {1}' : '{0} von max. {1}', m0(g.ist), e0(g.goal))}</span><span>${txt}</span></span><div class="bar"><i style="width:${w}%;background:var(${col[g.st]})"></i></div></span></div>`;
  }).join('');
}
const refName = x => { const r = DB.get(x.ref); return x.what ? x.what : r ? r.name : T('Unbekannt'); };
const dShort = d => new Date(d + 'T12:00').toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
const evDates = e => `${dShort(e.from)} – ${dShort(e.to)} ${e.to.slice(0, 4)}`;
const evPaid = e => { const x = evExtra(e.id).reduce((a, t) => a + t.amount, 0); return x ? T('{0} aus der Urlaubskasse, {1} als Ausgabe', e0(e.closed.covered), e0(x)) : T('aus der Urlaubskasse bezahlt'); };
const evRow = e => `<button class="li" data-act="event" data-v="${esc(e.id)}">${tile('suitcase', 'var(--accent)')}<span class="grow">${esc(e.name)}<div class="sub">${e.closed ? evPaid(e) : evDates(e)}</div></span><b class="num">${m2(evSum(e.id))}</b><span class="chev">›</span></button>`;
function txRow(x) {
  if (x.line) return evRow(x.line);
  if (x.t === 'evtx') return `<button class="li${x.amount < 0 ? ' minus' : ''}" data-act="edit" data-v="${esc(x.id)}">${rowTile(x)}<span class="grow">${esc(refName(x))}<div class="sub">${esc([x.note, ui.tab === 'tx' && DB.get(x.ev)?.name, DB.get(x.pay)?.name].filter(Boolean).join(' · '))}</div></span><b class="num">${m2(x.amount)}</b></button>`;
  const sub = x.type === 'out' && DB.get(x.ref), cat = sub && DB.get(sub.cat);
  const info = [x.note, x.type === 'in' ? (x.what ? T('Sonstige Einnahme') : T('Einnahme')) : cat?.save && x.amount < 0 ? T('Entnahme') : cat?.name, x.auto && T('automatisch')].filter(Boolean);
  const plus = x.type === 'in' && x.amount > 0;
  return `<button class="li${x.amount < 0 ? ' minus' : ''}" data-act="${x.ev ? 'event' : 'edit'}" data-v="${esc(x.ev || x.id)}">${rowTile(x)}<span class="grow">${esc(refName(x))}<div class="sub">${esc(info.join(' · '))}</div></span><b class="num ${plus ? 'good' : ''}">${plus ? '+' : ''}${m2(x.amount)}</b></button>`;
}
/* Tagessumme der Ausgaben, nur wenn es an dem Tag mehrere gab */
const daySum = l => { const o = l.filter(x => !x.line && typ(x) !== 'in' && typ(x) !== 'save'); return o.length > 1 ? `<span class="num">${m2(o.reduce((a, x) => a + x.amount, 0))}</span>` : ''; };
function txDays(list) {
  const g = {}; list.sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0)).forEach(x => (g[x.date] ||= []).push(x));
  return Object.entries(g).map(([d, l]) => `<div class="day between"><span>${d === today() ? T('Heute') : new Date(d + 'T12:00').toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long', ...(d.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}) })}</span>${daySum(l)}</div><div class="card list" style="margin:0">${l.map(txRow).join('')}</div>`).join('');
}

/* ---------- Bereiche ---------- */
/* Kopfkarte: im laufenden Monat zählt, was noch frei ist; davor und danach der Überschuss. */
function heroCard(m) {
  const now = m === thisMonth(), s = stats(m), f = now ? freeMoney() : null, line = (l, v, sign = '−') => v ? `<div class="between sub"><span>${l}</span><span class="num">${sign} ${e0(v)}</span></div>` : '';
  const text = !f ? mName(m) : f.free < 0 ? T('So viel liegst du über deinem Plan.') : f.days > 1 ? T('Etwa {0} pro Tag, noch {1} Tage', e0(f.free / f.days), f.days) : T('Heute ist der letzte Tag des Monats.');
  const calc = f && ui.freeOpen ? `<div class="calc"><div class="between sub"><span>${f.guess ? T('Einnahmen laut Ziel') : T('Einnahmen, auch noch erwartete')}</span><span class="num">${m0(f.income)}</span></div>${line(T('Schon ausgegeben'), f.out)}${line(T('Schon gespart und zurückgelegt'), f.put)}${line(T('Steht noch an'), f.due)}${line(T('Rücklage für spätere Zahlungen'), f.later)}${f.back > 0 ? line(T('Schon zurückgelegt'), f.back, '+') : ''}${line(T('Fehlt bis zum Monatsziel'), f.goal)}<div class="between"><span>${T('Noch frei')}</span><b class="num">${m0(f.free)}</b></div></div>` : '';
  return `<section class="card hero"><button class="ham" data-act="feats" aria-label="${T('Erfolge')}">${pose(mood(m, f))}</button><div class="top">${f ? T('Noch frei bis Monatsende') : now ? T('Bisheriger Überschuss') : T('Überschuss')}</div><div class="row"><div class="big">${m0(f ? f.free : s.left)}</div></div><div class="sub hint">${text}</div>${f ? `<button class="how between" data-act="freeinfo" aria-expanded="${!!ui.freeOpen}"><span>${T('So wird gerechnet')}</span><span class="chev cv${ui.freeOpen ? ' up' : ''}">›</span></button>` : ''}${calc}</section>`;
}
const potLine = s => s.pot ? `<div class="sub" style="margin-top:10px">${T(s.pot > 0 ? 'Dazu {0} für Urlaub zurückgelegt' : '{0} aus der Urlaubskasse entnommen', e0(Math.abs(s.pot)))}</div>` : '';
/* Wo du stehst: drei Zeilen mit Ziel (links) und Abstand zum Vormonat (rechts). Der laufende Monat wird nur bis zum heutigen Tag verglichen. */
function standCard(m) {
  const s = stats(m), fut = m > thisMonth();
  const p = shiftMonth(m, -1), run = m === thisMonth(), c = run ? stats(upTo(m)) : s, o = fut || !s.n ? { n: 0 } : stats(run ? upTo(p) : p), g = goalFor(m) || {}, old = mDate(p).toLocaleDateString(LOC, { month: 'long' });
  const d = c.in - c.out - (o.in - o.out), lims = goalRows(m).filter(r => r.cat), held = lims.filter(r => r.ist <= r.goal).length, pct = rate(s), used = s.in > 0 && s.out > 0 ? Math.round(s.out / s.in * 100) : null;
  const diff = (k, up) => { const v = c[k] - o[k]; return !o.n ? '' : Math.abs(v) < 50 ? `<span class="sub">${T('wie im Vormonat')}</span>` : `<span class="dl num ${(v > 0) === up ? 'good' : 'bad'}">${v > 0 ? '▲' : '▼'} ${e0(Math.abs(v))}</span>`; };
  const goal = (ist, z) => !z ? '' : ist >= z ? T('Ziel erreicht') : T('noch {0} bis zum Ziel', e0(z - ist));
  const row = (act, v, l, k, up, info, bar) => `<button class="li st" data-act="${act}" data-v="${v}"><span class="grow"><span class="between"><b>${l}</b><b class="num">${m0(s[k])}</b></span>${info || diff(k, up) ? `<span class="between"><span class="sub">${info}</span>${diff(k, up)}</span>` : ''}${bar ? `<div class="bar"><i class="${s[k] >= bar ? 'ok' : 'on'}" style="width:${Math.min(100, Math.max(0, s[k] / bar * 100))}%"></i></div>` : ''}</span></button>`;
  const head = fut ? T('Dieser Monat hat noch nicht begonnen.') : !s.n ? T('In diesem Monat ist noch nichts eingetragen.') : !o.n ? T('Ab dem zweiten Monat siehst du hier, ob du besser dastehst.') : Math.abs(d) < 500 ? T('Genauso viel übrig wie im {0}', old) : T(d > 0 ? '{0} mehr übrig als im {1}' : '{0} weniger übrig als im {1}', `<b class="num ${d > 0 ? 'good' : 'bad'}">${e0(Math.abs(d))}</b>`, old);
  return `<section class="card stand"><h2>${T('Wo du stehst')}</h2><p class="${o.n ? 'lead' : 'sub'}">${head}</p>${row('gotx', 'in', T('Einnahmen'), 'in', true, goal(s.in, g.income))}${row('gotx', 'out', T('Ausgaben'), 'out', false, lims.length ? T('{0} von {1} Limits eingehalten', held, lims.length) : used ? T('{0} % deiner Einnahmen', used) : '')}${row('tab', 'save', T('Gespart'), 'save', true, [pct && T('{0} % Sparquote', pct), goal(s.save, g.save)].filter(Boolean).join(' · '), g.save)}${run && o.n && today() !== dayIn(m, 31) ? `<div class="sub fine">${T('Verglichen wird jeweils bis zum {0}. des Monats.', +upTo(m)[1].slice(8))}</div>` : ''}${run ? '' : potLine(s)}</section>`;
}
/* Beendete, aber nicht abgeschlossene Events: Ihre Ausgaben sind noch nicht mit der Urlaubskasse verrechnet. */
const overCards = () => openEvents().filter(e => e.to < today()).map(e => { const n = evPays(e.id).length; return `<section class="card note row"><span class="grow"><b>${T('„{0}“ ist vorbei', esc(e.name))}</b><div class="sub">${n ? T('Schließe es ab, damit {0} verrechnet werden.', e0(evSum(e.id))) : T('Trage die Ausgaben ein oder lösche es.')}</div></span><button class="btn small" data-act="event" data-v="${esc(e.id)}">${T('Ansehen')}</button></section>`; });
function openList(m) {
  const open = openAll(m).filter(f => !f.auto); if (!open.length) return '';
  const show = ui.allOpen || open.length <= 6 ? open : open.slice(0, 5), sure = open.filter(f => f.amount != null);
  const info = f => !f.every ? T('{0} · am {1}.', m2(f.amount), f.day) : [f.amount != null ? e2(f.amount) : f.every === 1 ? T('meist rund {0} im Monat', e0(f.avg)) : T('zuletzt rund {0}', e0(f.avg)), (f.every > 1 && RHY[f.every]) || (f.amount != null ? T('sonst um den {0}.', f.day) : '')].filter(Boolean).join(' · ');
  const row = f => { const id = esc(f.id), n = esc(refName(f)); return `<div class="li">${rowTile(f)}<button class="grow" data-act="fixopen" data-v="${id}">${n}<div class="sub">${info(f)}</div></button><button class="btn alt small" data-act="fixskip" data-v="${id}">${T('Auslassen')}</button><button class="btn small" data-act="${f.amount != null ? 'fixadd' : 'fixopen'}" data-v="${id}" aria-label="${T(f.amount != null ? '{0} eintragen' : '{0} mit Betrag eintragen', n)}">${f.amount != null ? '✓' : '+'}</button></div>`; };
  return `${show.map(row).join('')}${show.length < open.length ? `<button class="link" data-act="moreopen">${T('{0} weitere anzeigen', open.length - show.length)}</button>` : ''}${sure.length > 1 ? `<button class="link" data-act="fixall">${T('Alle eintragen')}</button>` : ''}`;
}
/* Die ersten Schritte, bis Einnahme, feste Kosten und eine erste Ausgabe da sind */
function setupCard() {
  const tx = DB.all('tx'), fix = DB.all('fix'), steps = [
    ['addin', T('Dein Einkommen eintragen'), [...fix, ...tx].filter(x => x.type === 'in'), T('Weiteres')],
    ['newfix', T('Miete, Handy und Abos anlegen'), fix.filter(f => typ(f) === 'out'), T('Weitere')],
    ['add', T('Deine erste Ausgabe eintragen'), tx.filter(x => typ(x) === 'out' && !x.fix), T('Weitere')]];
  const all = steps.every(x => x[2].length);
  if (tx.length > 20 || all && STORE.getItem('setup') !== '1') return '';
  /* Sind alle drei erledigt, bleibt die Karte offen, bis sie jemand schließt: So lässt sich in Ruhe mehr ergänzen. */
  STORE.setItem('setup', '1');
  const names = l => { const n = [...new Set(l.map(refName))]; return esc(n.slice(0, 3).join(', ')) + (n.length > 3 ? ' +' + (n.length - 3) : ''); };
  return `<section class="card setup"><div class="row">${pose('winkt')}<span class="grow"><h2>${all ? T('Alles startklar') : T('In drei Schritten startklar')}</h2><div class="sub">${all ? T('Du kannst noch mehr ergänzen oder die Karte schließen.') : T('Danach zeigt dir die App, was im Monat noch frei ist.')}</div></span></div>${steps.map(([a, l, d, more]) => `<button class="li${d.length ? ' ok' : ''}" data-act="${a}"><span class="tick" aria-hidden="true">${d.length ? '✓' : ''}</span><span class="grow">${l}${d.length ? `<div class="sub cut">${names(d)}</div>` : ''}</span>${d.length ? `<span class="plus">+ ${more}</span>` : '<span class="chev">›</span>'}</button>`).join('')}${all ? `<button class="btn" data-act="setupend">${T('Fertig')}</button>` : ''}</section>`;
}
/* Immer nur ein Hinweis, der wichtigste zuerst; der Rest wartet hinter einem Tipp. */
function notices(needB) {
  const rev = reviewMonth(), l = [...toCancel(30).map(cancelCard), ...(rev ? [reviewCard(rev)] : []), ...overCards(), ...(needB ? [`<section class="card note row"><span class="grow"><b>${T('Zeit für ein Backup')}</b><div class="sub">${T('Sichere deine Daten einmal im Monat.')}</div></span><button class="btn small" data-act="export">${T('Sichern')}</button></section>`] : [])];
  return ui.allNotes || l.length < 2 ? l.join('') : `<div class="stack">${l[0]}</div><button class="link mid notes" data-act="allnotes">${T(l.length === 2 ? '1 weiterer Hinweis' : '{0} weitere Hinweise', l.length - 1)}</button>`;
}
function vHome() {
  const m = ui.month, hasDemo = [...DB.items.values()].some(i => i.demo), { off } = homeCfg(), now = m === thisMonth(), start = now && !hasDemo && MODE !== 'tour' ? setupCard() : '';
  const needB = !hasDemo && DB.get('meta-backup')?.month !== thisMonth() && DB.all('tx').some(x => x.date < thisMonth());
  return monthBar() + (hasDemo ? `<section class="card note row"><span class="grow"><b>${T('Das sind Beispieldaten')}</b><div class="sub">${T('Alle Beträge sind erfunden.')}</div></span><button class="btn small" data-act="cleardemo">${T('Selbst starten')}</button></section>` : '')
    + heroCard(m) + start + (now && MODE !== 'tour' ? notices(needB) : '') + (off.includes('stand') ? '' : standCard(m))
    + (off.includes('chart') ? '' : breakdown(m, true)) + lookCard(m, off)
    + `<button class="link mid" data-act="homecfg">${T('Übersicht anpassen')}</button>`;
}
/* Im Blick: je Thema eine Zeile, die zur passenden Seite führt. Eingeschaltet ist sie immer da, ohne Inhalt mit einer 0. */
const lookRow = (act, v, pic, name, sub, end) => `<button class="li" data-act="${act}" data-v="${v}">${pic}<span class="grow">${name}<div class="sub cut">${sub}</div></span><b class="num">${end}</b><span class="chev">›</span></button>`;
/* Darunter stehen Events, die im Monat m stattfinden, bezahlt oder abgeschlossen wurden */
function potRow(m) {
  const list = DB.all('event').filter(e => e.from.slice(0, 7) <= m && e.to.slice(0, 7) >= m || e.closed?.date.startsWith(m) || evPays(e.id).some(x => x.date.startsWith(m))).sort((a, b) => a.from.localeCompare(b.from));
  return lookRow('tab', 'trips', tile('suitcase', 'var(--accent)'), T('Urlaubskasse'), list.map(e => esc(e.name)).join(' · ') || T('Kein Event in diesem Monat'), m0(potBalance()));
}
function openRow(m) {
  const n = openAll(m).filter(f => !f.auto).length;
  if (!n) return `<div class="li">${tile('check', 'var(--accent)')}<span class="grow">${T('Noch einzutragen')}<div class="sub cut">${T('Nichts offen')}</div></span><b class="num">0</b><span class="chev"></span></div>`;
  return `<button class="li" data-act="openfold" aria-expanded="${!!ui.openShow}">${tile('check', 'var(--accent)')}<span class="grow">${T('Noch einzutragen')}<div class="sub cut">${T('Kommt bei dir regelmäßig vor')}</div></span><b class="num">${n}</b><span class="chev cv${ui.openShow ? ' up' : ''}">›</span></button>${ui.openShow ? `<div class="fold">${openList(m)}</div>` : ''}`;
}
function lookCard(m, off) {
  const l = Object.keys(LOOK).filter(k => !off.includes(k)).map(k => LOOK[k][1](m)).join('');
  return l ? `<section class="card look"><h2>${T('Im Blick')}</h2>${l}</section>` : '';
}
const backLink = () => `<button class="link" data-act="tab" data-v="${ui.from}">‹ ${{ set: T('Mehr'), rep: T('Auswertung') }[ui.from] || T('Monat')}</button>`;
function vTrips() {
  const f = potFix(), cur = openEvents(), years = {}; closedEvents('').forEach(e => (years[e.closed.date.slice(0, 4)] ||= []).push(e));
  return `${backLink()}<h1>${T('Urlaub & Events')}</h1>
    <section class="card hero"><div>${T('In der Urlaubskasse')}</div><div class="big">${m0(potBalance())}</div>${potBalance() < 0 ? `<p class="sub" style="margin:4px 0 0">${T('Neue Einzahlungen gleichen das Minus zuerst aus.')}</p>` : ''}<div class="between" style="margin-top:12px"><span>${f ? T('{0} im Monat', e0(f.amount)) : T('Noch kein monatlicher Betrag')}</span><button class="btn small alt" data-act="potedit">${f ? T('Anpassen') : T('Einrichten')}</button></div></section>
    <section class="card"><h2>${T('Laufend und geplant')}</h2>${cur.map(evRow).join('') || `<p class="sub">${T('Lege für einen Urlaub oder Ausflug ein Event an. Seine Ausgaben zählen nicht in deinem Haushaltsbuch, sondern werden am Ende als eine Summe aus der Urlaubskasse bezahlt.')}</p>`}<button class="btn" data-act="newevent">${T('Neues Event')}</button></section>
    ${Object.entries(years).sort((a, b) => b[0].localeCompare(a[0])).map(([y, l]) => `<section class="card"><div class="between"><h2>${T('Archiv {0}', y)}</h2><b class="num">${m0(l.reduce((a, e) => a + evSum(e.id), 0))}</b></div>${l.map(e => `<button class="li" data-act="event" data-v="${esc(e.id)}">${tile('suitcase', 'var(--accent)')}<span class="grow">${esc(e.name)}<div class="sub">${mDate(e.closed.date).toLocaleDateString(LOC, { month: 'long' })} · ${evDates(e)}</div></span><b class="num">${m0(evSum(e.id))}</b><span class="chev">›</span></button>`).join('')}</section>`).join('')}`;
}
function vEvent() {
  const e = DB.get(ui.ev); if (!e) { ui.tab = 'trips'; return vTrips(); }
  const pays = evPays(e.id), sum = evSum(e.id), fc = !e.closed && potForecast(e), left = e.budget ? e.budget - sum : 0;
  const by = {}; pays.forEach(x => by[x.ref] = (by[x.ref] || 0) + x.amount);
  if (ui.evCat && !by[ui.evCat]) ui.evCat = null;
  const parts = DB.all('evcat').sort(byOrder).filter(c => by[c.id]).map(c => ({ id: c.id, label: c.name, icon: iconOf(c), val: by[c.id], color: colOf(c), act: 'evcat' }));
  const max = Math.max(1, ...parts.map(p => p.val));
  return `<div class="between"><button class="link" data-act="tab" data-v="trips">${T('‹ Urlaub & Events')}</button>${e.closed ? '' : `<button class="link" data-act="editevent">${T('Bearbeiten')}</button>`}</div><h1 style="margin-bottom:2px">${esc(e.name)}</h1><div class="sub" style="margin-bottom:14px">${evDates(e)}</div>
    ${e.closed ? `<section class="card note"><b>${T('Abgeschlossen')}</b><div class="sub">${m0(sum)}: ${evPaid(e)}</div></section>` : ''}
    <section class="card">${pays.length ? donut(parts, T('Gesamt'), sum) : `<div class="empty">${T('Noch keine Ausgaben.')}<br>${T('Trage sie mit dem Plus ein.')}</div>`}
    ${e.budget ? `<div class="between sub"><span>${T('Budget {0}', e0(e.budget))}</span><b class="${left < 0 ? 'bad' : ''}">${T(left < 0 ? '{0} drüber' : '{0} übrig', e0(Math.abs(left)))}</b></div><div class="bar" style="margin-bottom:10px"><i style="width:${Math.min(100, Math.max(0, sum / e.budget * 100))}%;background:var(${left < 0 ? '--st-bad' : '--accent'})"></i></div>` : ''}
    ${!e.closed && sum && fc == null ? `<div class="between sub" style="margin-bottom:10px"><span>${T('Danach in der Urlaubskasse')}</span><b>${m0(potBalance() - sum)}</b></div>` : ''}
    ${fc != null && fc !== false ? `<p class="sub">${T('Zu Beginn sind voraussichtlich {0} in der Urlaubskasse.', `<b>${m0(fc)}</b>`)} ${e.budget ? fc >= e.budget ? T('Das reicht für dein Budget.') : T('Für dein Budget fehlen noch {0}.', e0(e.budget - fc)) : ''}</p>` : ''}
    ${[...parts].sort((a, b) => b.val - a.val).map(p => `<button class="li" data-act="evcat" data-v="${esc(p.id)}" aria-pressed="${ui.evCat === p.id}">${tile(p.icon, p.color)}<span class="grow">${esc(p.label)}<div class="bar"><i style="width:${Math.max(0, p.val / max * 100)}%;background:${p.color}"></i></div></span><b class="num">${m0(p.val)}</b><span class="chev">${ui.evCat === p.id ? '✓' : '›'}</span></button>`).join('')}</section>
    ${e.closed ? '' : `<button class="btn" style="margin-bottom:14px" data-act="closeevent">${T('Event abschließen')}</button>`}
    ${ui.evCat ? `<div class="between"><b>${T('Nur {0}', esc(DB.get(ui.evCat).name))}</b><button class="link" data-act="evcat" data-v="${esc(ui.evCat)}">${T('Alle zeigen')}</button></div>` : ''}${txDays(pays.filter(x => !ui.evCat || x.ref === ui.evCat))}
    ${e.closed ? `<button class="btn alt" style="margin-top:18px" data-act="reopen">${T('Wieder öffnen und ändern')}</button>` : ''}`;
}
function txFiltered() {
  const q = ui.q.trim().toLowerCase();
  return DB.all('tx').filter(x => {
    if (!q && !x.date.startsWith(ui.month)) return false;
    if (ui.filt === 'in' || ui.filt === 'out' || ui.filt === 'save' ? typ(x) !== ui.filt : ui.filt !== 'all' && (x.need !== ui.filt || isSave(x.ref))) return false;
    const sub = DB.get(x.ref);
    return !q || [x.note, x.what, sub?.name, DB.get(sub?.cat)?.name, DB.get(x.pay)?.name, inp(x.amount)].some(v => v && v.toLowerCase().includes(q));
  });
}
/* Abgeschlossene Events erscheinen als eine Zeile; ihr nicht gedeckter Rest steckt schon darin. */
const evLines = () => ui.filt !== 'all' && ui.filt !== 'out' ? [] : closedEvents(ui.q.trim() ? '' : ui.month).filter(e => e.name.toLowerCase().includes(ui.q.trim().toLowerCase())).map(e => ({ line: e, date: e.closed.date }));
/* Mit Suchbegriff zählen alle Monate und auch die einzelnen Ausgaben der Events. */
function evHits() {
  const q = ui.q.trim().toLowerCase(); if (!q || ui.filt !== 'all' && ui.filt !== 'out') return [];
  return DB.all('evtx').filter(x => { const e = DB.get(x.ev); return [x.note, refName(x), DB.get(x.pay)?.name, inp(x.amount), !e.closed && e.name].some(v => v && v.toLowerCase().includes(q)); });
}
function vTxList() {
  const tx = [...txFiltered().filter(x => !x.ev), ...evHits()], l = [...tx, ...evLines()], q = ui.q.trim();
  const up = q ? '' : upBlock();
  if (!l.length) return up || `<div class="empty">${q ? T('In keinem Monat gefunden.') : T('Keine Buchungen gefunden.')}</div>`;
  if (!q) return up + txDays(l);
  const out = tx.reduce((a, x) => a + (typ(x) === 'in' || typ(x) === 'save' ? 0 : x.amount), 0);
  return `<div class="between sub"><span>${T(l.length === 1 ? '1 Treffer in allen Monaten' : '{0} Treffer in allen Monaten', l.length)}</span>${out ? `<span class="num">${T('Ausgaben {0}', m0(out))}</span>` : ''}</div>${l.length > 300 ? `<div class="sub">${T('Gezeigt werden die neuesten 300.')}</div>` : ''}` + txDays(l.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 300));
}
const vTx = () => `<div id="txmon" ${ui.q.trim() ? 'hidden' : ''}>${monthBar()}</div><input class="field" id="q" type="search" placeholder="${T('In allen Monaten suchen')}" aria-label="${T('Buchungen durchsuchen')}" value="${esc(ui.q)}"><div class="filts" style="margin-top:12px">${[['all', T('Alle')], ['in', T('Einnahmen')], ['out', T('Ausgaben')], ['save', T('Sparen')], ...(ui.filt === 'want' ? [['want', T('Gegönnt')]] : [])].map(([v, l]) => chip('filt', v, l, v === ui.filt)).join('')}</div><div id="txlist">${vTxList()}</div>`;

const firstMonth = () => DB.all('tx').reduce((a, x) => x.date.slice(0, 7) < a ? x.date.slice(0, 7) : a, thisMonth());
const delta = (now, old, goodUp) => { const d = now - old; return `<b class="num ${!d ? '' : (d > 0) === goodUp ? 'good' : 'bad'}">${d > 0 ? '▲ +' : d < 0 ? '▼ ' : ''}${e0(d)}</b>`; };
const evReport = p => { const l = closedEvents(p); return l.length ? `<section class="card"><div class="between"><h2>${T('Urlaub & Events')}</h2><b class="num">${m0(l.reduce((a, e) => a + evSum(e.id), 0))}</b></div>${l.map(evRow).join('')}</section>` : ''; };
const statGrid = s => `<div class="stat four"><div>${T('Einnahmen')}<b>${m0(s.in)}</b></div><div>${T('Ausgaben')}<b>${m0(s.out)}</b></div><button data-act="tab" data-v="save"><span class="lb">${T('Gespart')}<span class="chev">›</span></span><b class="${s.save > 0 ? 'good' : ''}">${m0(s.save)}</b></button><div>${T('Überschuss')}<b>${m0(s.left)}</b></div></div>${potLine(s)}`;
function vMonthRep() {
  const m = ui.month, s = stats(m), p = shiftMonth(m, -1), run = m === thisMonth(), c = run ? stats(upTo(m)) : s, o = stats(run ? upTo(p) : p), goals = goalList(m);
  const ch = expCats().sort(byOrder).map(k => [k, c.cat[k.id] || 0, o.cat[k.id] || 0]).filter(r => r[1] || r[2]).sort((a, b) => Math.abs(b[1] - b[2]) - Math.abs(a[1] - a[2]));
  return monthBar() + `<section class="card"><h2>${m >= thisMonth() ? T('Zwischenstand') : T('Monatsabschluss')}</h2>${statGrid(s)}${m < thisMonth() && s.n ? `<button class="btn alt" data-act="review" data-v="${m}">${T('Rückblick ansehen')}</button>` : ''}</section>
    <section class="card"><div class="between"><h2>${T('Ziele im Vergleich')}</h2><button class="link" data-act="goals">${T('Bearbeiten')}</button></div>${goals || `<div class="sub">${T('Für diesen Monat gibt es noch keine Ziele.')}</div>`}</section>
    ${treatCard(m)}${evReport(m)}
    ${o.n ? `<section class="card"><h2>${T('Veränderung zu {0}', mName(p))}</h2>${run ? `<div class="sub" style="margin-bottom:6px">${T('Beide Monate vom 1. bis {0}. gerechnet', +upTo(p)[1].slice(8))}</div>` : ''}${ch.map(([c, a, b]) => `<div class="li">${tile(iconOf(c), colOf(c))}<span class="grow">${esc(c.name)}<div class="sub">${m0(b)} → ${m0(a)}</div></span>${delta(a, b, false)}</div>`).join('')}</section>` : ''}`;
}
function vYearRep() {
  const y = ui.year, ms = [...Array(12)].map((_, i) => `${y}-${pad(i + 1)}`), st = ms.map(stats), s = stats(y);
  const max = Math.max(1, ...st.flatMap(x => [x.in, x.out])), H = 130, sel = ui.sel != null && st[ui.sel].n ? ui.sel : null;
  const bar = (x, v, c) => { const h = Math.max(0, v / max * H); if (h < 1) return ''; const r = Math.min(4, h); return `<path fill="${c}" d="M${x} ${H + 5}v${-(h - r)}q0 ${-r} ${r} ${-r}h${10 - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>`; };
  const g = st.map((x, i) => `${i === sel ? `<rect class="sel" x="${i * 28}" y="0" width="28" height="154" rx="6"/>` : ''}${bar(i * 28 + 3, x.in, 'var(--accent)')}${bar(i * 28 + 15, x.out, 'var(--pale)')}<text x="${i * 28 + 14}" y="149">${'JFMAMJJASOND'[i]}</text><rect class="hit" x="${i * 28}" y="0" width="28" height="154" data-act="selmonth" data-v="${i}" role="button" tabindex="0" aria-label="${T('{0}: Einnahmen {1}, Ausgaben {2}', mName(ms[i]), e0(x.in), e0(x.out))}"/>`).join('');
  const past = st.filter((x, i) => x.n && ms[i] < thisMonth()), avg = past.length ? past : st.filter(x => x.n), n = avg.length || 1, mean = k => m0(avg.reduce((a, x) => a + x[k], 0) / n), f = sel != null ? st[sel] : s;
  return `<div class="month"><button class="ib" data-act="year" data-v="-1" aria-label="${T('Voriges Jahr')}">‹</button><b>${y}</b><button class="ib" data-act="year" data-v="1" aria-label="${T('Nächstes Jahr')}" ${y >= thisMonth().slice(0, 4) ? 'disabled' : ''}>›</button></div>
    <section class="card"><div class="between"><h2>${sel != null ? mName(ms[sel]) : T('Ganzes Jahr')}</h2>${sel != null ? `<button class="link" data-act="gomonth" data-v="${ms[sel]}">${T('Öffnen ›')}</button>` : ''}</div>
    ${statGrid(f)}
    <svg class="months" viewBox="0 0 336 154" role="group" aria-label="${T('Einnahmen und Ausgaben je Monat')}"><path d="M0 ${H + 5}H336" stroke="var(--line)"/>${g}</svg>
    <div class="legend"><span><i class="dot" style="background:var(--accent)"></i>${T('Einnahmen')}</span><span><i class="dot" style="background:var(--pale)"></i>${T('Ausgaben')}</span></div><div class="sub">${T('Tippe auf einen Monat für die genauen Werte.')}</div></section>
    <section class="card"><h2>${T('Im Durchschnitt pro Monat')}</h2>${past.length && y === thisMonth().slice(0, 4) ? `<div class="sub">${T('Ohne den laufenden Monat')}</div>` : ''}<div class="stat" style="margin-top:12px"><div>${T('Einnahmen')}<b>${mean('in')}</b></div><div>${T('Ausgaben')}<b>${mean('out')}</b></div><div>${T('Gespart')}<b>${mean('save')}</b></div></div></section>${breakdown(y)}${evReport(y)}`;
}
function vCompare() {
  const yr = ui.cmpMode === 'year', now = thisMonth(), opts = [], first = firstMonth();
  if (yr) for (let y = +now.slice(0, 4); y >= +first.slice(0, 4); y--) opts.push(String(y)); else for (let m = now; m >= first; m = shiftMonth(m, -1)) opts.push(m);
  if (!ui.cmp || !ui.cmp.every(v => opts.includes(v))) ui.cmp = [opts[1] || opts[0], opts[0]];
  const [pa, pb] = ui.cmp, cur = yr ? now.slice(0, 4) : now, fair = pa !== pb && (pa === cur || pb === cur), A = stats(fair ? upTo(pa) : pa), B = stats(fair ? upTo(pb) : pb), cat = ui.cmpCat && DB.get(ui.cmpCat);
  const sel = i => `<select class="field" data-cmp="${i}" aria-label="${T('Zeitraum {0}', i + 1)}">${opts.map(o => `<option value="${o}" ${o === ui.cmp[i] ? 'selected' : ''}>${mName(o)}</option>`).join('')}</select>`;
  const rows = cat ? subsOf(cat.id).map(x => [x.name, A.sub[x.id] || 0, B.sub[x.id] || 0]) : expCats().sort(byOrder).map(c => [c.name, A.cat[c.id] || 0, B.cat[c.id] || 0, c.id]);
  const vis = rows.filter(r => r[1] || r[2]), max = Math.max(1, ...vis.flatMap(r => [r[1], r[2]]));
  const line = (v, c) => `<div class="row" style="margin-top:5px"><div class="grow"><i style="display:block;height:10px;border-radius:0 4px 4px 0;background:var(${c});width:${Math.max(0, v / max * 100)}%"></i></div><span class="sub num" style="width:74px;text-align:right">${m0(v)}</span></div>`;
  return seg('cmpmode', ui.cmpMode, [['month', T('Monate')], ['year', T('Jahre')]]) + `<div class="row" style="margin-bottom:14px"><div class="grow">${sel(0)}</div><span class="sub">${T('mit')}</span><div class="grow">${sel(1)}</div></div>
    <section class="card">${[[T('Einnahmen'), 'in', true], [T('Ausgaben'), 'out', false], [T('Gespart'), 'save', true], [T('Überschuss'), 'left', true]].map(([l, k, up]) => `<div class="li"><span class="grow">${l}<div class="sub">${m0(A[k])} → ${m0(B[k])}</div></span>${delta(B[k], A[k], up)}</div>`).join('')}${fair ? `<div class="sub" style="padding-top:8px">${yr ? T('Beide Zeiträume nur bis zum {0} gerechnet, damit der Vergleich fair ist.', dShort(today())) : T('Beide Zeiträume nur bis zum {0}. gerechnet, damit der Vergleich fair ist.', +today().slice(8))}</div>` : ''}</section>
    <section class="card"><div class="between"><h2>${cat ? esc(cat.name) : T('Nach Kategorie')}</h2>${cat ? `<button class="link" data-act="cmpcat" data-v="">${T('‹ Alle')}</button>` : ''}</div><div class="legend"><span><i class="dot" style="background:var(--pale)"></i>${mShort(pa)}</span><span><i class="dot" style="background:var(--accent)"></i>${mShort(pb)}</span></div>
    ${vis.map(([l, a, b, id]) => `<${id ? `button data-act="cmpcat" data-v="${esc(id)}"` : 'div'} class="li">${id ? tile(iconOf(DB.get(id)), colOf(DB.get(id))) : ''}<span class="grow"><b>${esc(l)}</b>${line(a, '--pale')}${line(b, '--accent')}</span>${id ? '<span class="chev">›</span>' : ''}</${id ? 'button' : 'div'}>`).join('') || `<div class="empty">${T('Keine Ausgaben in diesen Zeiträumen.')}</div>`}</section>`;
}
const vRep = () => `<h1>${T('Auswertung')}</h1>${seg('rep', ui.rep, [['month', T('Monat')], ['year', T('Jahr')], ['cmp', T('Vergleich')]])}` + ({ month: vMonthRep, year: vYearRep, cmp: vCompare })[ui.rep]();
function vSet() {
  const li = (g, act, v, l, r = '') => `<button class="li" data-act="${act}" data-v="${v}">${tile(g, 'var(--ink2)')}<span class="grow">${l}</span><span class="sub">${r}</span><span class="chev">›</span></button>`;
  const b = DB.get('meta-backup'), sw = (g, l, input) => `<label class="li">${tile(g, 'var(--ink2)')}<span class="grow">${l}</span>${input}</label>`;
  const lists = [li('basket', 'manage', 'cat', T('Ausgaben-Kategorien'), expCats().filter(c => !c.arch).length), li('chart', 'opencat', saveCat().id, T('Spar-Kategorien'), subsOf(saveCat().id).filter(s => !s.arch && !s.sug).length), li('wallet', 'manage', 'src', T('Einnahmearten'), live('src').length), li('doc', 'manage', 'pay', T('Zahlungsarten'), live('pay').length), li('compass', 'manage', 'evcat', T('Event-Kategorien'), live('evcat').length)];
  const fold = (g, act, l, open, body) => `<button class="li" data-act="${act}" aria-expanded="${!!open}">${tile(g, 'var(--ink2)')}<span class="grow">${l}</span><span class="chev">${open ? '⌃' : '⌄'}</span></button>${open ? body : ''}`;
  return `<h1>${T('Mehr')}</h1><section class="card list">${li('repeat', 'tab', 'fix', T('Verträge & Abos'), contracts().filter(f => !ended(f, today())).length)}${li('coins', 'tab', 'save', T('Sparen'))}${li('suitcase', 'tab', 'trips', T('Urlaub & Events'))}${li('star', 'goals', '', T('Ziele & Limits'))}${li('trophy', 'feats', '', T('Erfolge'))}</section>
    <span class="lab">${T('Deine Daten')}</span><section class="card list">${li('shield', 'export', '', T('Backup sichern'), b ? new Date(b.at).toLocaleDateString(LOC) : T('noch keins'))}${li('repeat', 'import', '', T('Backup wiederherstellen'))}${li('doc', 'excel', '', T('Als Excel exportieren'))}</section><p class="sub">${T('Deine Daten liegen nur auf diesem Gerät. Löschst du die App, sind sie ohne Backup weg.')}</p>
    <span class="lab">${T('Anpassen')}</span><section class="card list">${fold('basket', 'lists', T('Kategorien und Listen'), ui.lists, `<div class="fold">${lists.join('')}</div>`)}${li('home', 'homecfg', '', T('Übersicht'))}${li('book', 'langs', '', T('Sprache'), flag(LANG) + LANGS[LANG].name)}${sw('paw', T('Hamster-Momente'), tog('cheeron', cheer.on()))}${sw('play', T('Start-Animation'), tog('introon', Intro.on()))}${li('help', 'tour', '', T('Einführung ansehen'))}${TEST ? '' : li('compass', 'modesheet', '', T('Testmodus'))}</section><input type="file" id="file" accept=".json,application/json" hidden>`;
}
/* Beim ersten Öffnen: Die Sprache steht noch nicht fest, deshalb ist diese Seite zweisprachig. */
const vLang = () => `<div class="welcome"><img src="icon-192.png" alt=""><h1 style="margin-top:20px">Wähle deine Sprache<br><span class="sub" style="font-size:.7em">Choose your language</span></h1>${Object.entries(LANGS).map(([k, l]) => `<button class="btn alt" lang="${k}" data-act="setlang" data-v="${k}">${flag(k)}${l.name}</button>`).join('')}${MODE === 'neu' ? `<button class="link mid" data-act="modeend">Testlauf beenden · End test run</button>` : ''}</div>`;
const langSheet = () => sheet(T('Sprache'), `<div class="card list">${Object.entries(LANGS).map(([k, l]) => `<button class="li" lang="${k}" data-act="setlang" data-v="${k}" aria-pressed="${k === LANG}">${flag(k)}<span class="grow">${l.name}</span><span class="chev">${k === LANG ? '✓' : ''}</span></button>`).join('')}</div><p class="sub">${T('Eigene Namen und Notizen bleiben, wie du sie geschrieben hast.')}</p>`);
/* Steht beim Öffnen vor der App, solange die Auswahl eingeschaltet ist. */
let asking = Mode.ask();
const modeRow = (act, v, pic, name, sub) => `<button class="card row mrow" data-act="${act}" data-v="${v}">${pic}<span class="grow"><b>${name}</b><span class="sub">${sub}</span></span><span class="chev">›</span></button>`;
const modeRows = () => modeRow('mode', 'demo', '<img src="hamster-ziel5.webp" alt="">', T('Testmodus'), T('Alles ist schon mit erfundenen Zahlen ausgefüllt.'))
  + (Mode.running() ? modeRow('modeon', 'neu', '<img src="hamster-ziel3.webp" alt="">', T('Testlauf fortsetzen'), T('Mach dort weiter, wo du aufgehört hast.')) : '')
  + modeRow('mode', 'neu', '<img src="hamster-ziel1.webp" alt="">', T('Testlauf von null'), T('Wie beim allerersten Öffnen, ganz ohne Daten.'));
const vMode = () => `<div class="welcome modes"><h1>${T('Womit möchtest du starten?')}</h1>${modeRow('modereal', '', '<img src="icon-192.png" alt="" class="app">', T('Mein Haushaltsbuch'), T('Deine echten Daten'))}<span class="lab">${T('Ausprobieren')}</span>${modeRows()}<p class="sub">${T('Tests laufen getrennt. Deine echten Daten bleiben dabei unverändert.')}</p></div>`;
const modeSheet = () => sheet(T('Testmodus'), `<p class="sub">${T('Tests laufen getrennt. Deine echten Daten bleiben dabei unverändert.')}</p>${modeRows()}<label class="set"><span class="grow"><b>${T('Auswahl beim Start')}</b><div class="sub">${T('Fragt bei jedem Öffnen, ob du testen möchtest.')}</div></span>${tog('modeask', localStorage.getItem('modeask') !== 'off')}</label>`);
/* Die grüne Leiste steht nur über der App selbst, nie über Sprachauswahl, Einführung oder Übung. */
const testBar = ready => { const b = $('#test'), on = TEST && MODE !== 'tour' && ready; b.hidden = !on; document.documentElement.classList.toggle('test', on); b.innerHTML = on ? `<span>${MODE === 'demo' ? T('Testmodus') : T('Testlauf von null')}</span><button data-act="modeend">${T('Beenden')}</button>` : ''; };
const ICON = { home: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M16 3.5A9 9 0 0 1 20.500 8H16z"/>', tx: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', rep: '<path d="M5 20v-7M12 20V4M19 20v-11"/>', set: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>' };
function render(top) {
  const ready = !!CHOSEN && !!DB.get('meta-start'); testBar(ready);
  if (asking) { $('#nav').hidden = true; $('#main').innerHTML = vMode(); return; }
  $('#nav').hidden = !ready;
  $('#main').innerHTML = ready ? ({ home: vHome, tx: vTx, rep: vRep, set: vSet, trips: vTrips, event: vEvent, fix: vFix, save: vSave })[ui.tab]() : CHOSEN ? vWelcome() : vLang();
  const b = (t, l) => `<button data-act="tab" data-v="${t}" ${ui.tab === t || t === ui.from && ['trips', 'event', 'fix', 'save'].includes(ui.tab) ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[t]}</svg>${l}</button>`;
  if (CHOSEN && !ready) obStart();
  $('#nav').innerHTML = b('home', T('Monat')) + b('tx', T('Buchungen')) + `<button class="add" data-act="add" aria-label="${T('Neue Buchung')}"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span></button>` + b('rep', T('Auswertung')) + b('set', T('Mehr'));
  Tour.draw();
  if (top) scrollTo(0, 0);
}

/* ---------- Fenster von unten ---------- */
let backTo = null;
function sheet(title, body, back, save) {
  backTo = back || null;
  $('#sheet').innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="head">${save ? `<button class="link" data-act="close">${T('Abbrechen')}</button><h2>${esc(title)}</h2><button class="link" data-act="${save}">${T('Speichern')}</button>` : `<h2>${esc(title)}</h2><button class="link" data-act="close">${back ? T('Zurück') : T('Schließen')}</button>`}</div>${Tour.hint()}${body}</div>`;
  $('#sheet').hidden = false; document.body.classList.add('lock'); Tour.draw();
}
function closeSheet() { const b = backTo; backTo = null; form = null; if (b) return b(); $('#sheet').hidden = true; $('#sheet').innerHTML = ''; document.body.classList.remove('lock'); Tour.draw(); }
let askDone = null;
function ask(title, text, yes, danger) {
  $('#ask').innerHTML = `<div class="panel" role="alertdialog" aria-modal="true" aria-label="${esc(title)}" style="padding-top:20px"><h2>${esc(title)}</h2><p class="sub" style="font-size:16px">${esc(text)}</p><button class="btn${danger ? ' danger' : ''}" data-act="yes">${esc(yes)}</button><button class="btn alt" data-act="no">${T('Abbrechen')}</button></div>`;
  $('#ask').hidden = false; return new Promise(r => askDone = r);
}
let toastT;
function toast(msg, fn, label) {
  const t = $('#toast'); t.textContent = msg; t.className = 'on' + (fn ? ' tap' : ''); t.onclick = fn || null; clearTimeout(toastT);
  if (label) { const b = document.createElement('button'); b.textContent = label; t.append(b); }
  if (!fn || label) toastT = setTimeout(() => t.className = '', label ? 6000 : 2600);
}
/* Schreibt und liefert eine Funktion, die den vorherigen Stand der betroffenen Einträge wiederherstellt. */
async function change({ put = [], del = [] }) {
  const ids = [...new Set([...put.map(i => i.id), ...del])], old = ids.map(id => DB.get(id)).filter(Boolean), added = ids.filter(id => !DB.get(id));
  await DB.write({ put, del });
  return () => DB.write({ put: old, del: added });
}
const undoToast = (msg, undo) => toast(msg, async () => { $('#toast').onclick = null; try { await undo(); render(); toast(T('Rückgängig gemacht')); } catch (e) { console.error(e); toast(T('Das hat nicht geklappt.')); } }, T('Rückgängig'));
const err = m => { const e = $('#sheet .err'); if (e) { e.textContent = m; e.scrollIntoView({ block: 'nearest' }); } };

/* ---------- Buchung erfassen ---------- */
function openForm(x = {}, back) {
  const date = ui.month === thisMonth() ? today() : ui.month + '-01';
  form = { type: 'out', date, note: '', pay: null, need: null, amount: null, ref: null, ...x };
  if (x.t !== 'evtx') form.type = x.type === 'save' ? 'save' : typ(form);
  if (x.id) form.ev = x.t === 'evtx' ? x.ev : null;
  else if (!form.fix && !form.plan) {
    const e = ui.tab === 'event' && DB.get(ui.ev), cur = currentEvent();
    form.ev = e && !e.closed ? e.id : cur && ui.month === thisMonth() ? cur.id : null;
    if (form.ev) form.date = today();
  }
  form.what ||= ''; form.newSub = null; form.newKind = 'var'; showPay(form.pay); form.rep = x.id ? 'once' : null; form.cat = form.ev ? null : form.type === 'save' ? saveCat().id : form.type === 'out' && form.ref ? DB.get(form.ref)?.cat : null;
  sheet(x.id ? T('Buchung bearbeiten') : T('Neue Buchung'), `<div id="fquick"></div><div id="fev"></div><div id="ftype"></div><div id="fdir"></div><div class="amount">${SIGN}<input id="amt" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${T('Betrag in Euro')}" value="${inp(form.amount)}"><span>€${REQ}</span></div><p class="sub neghint" id="fhint" hidden></p><div class="err" role="alert" style="text-align:center"></div><div id="fpick"></div><div id="flim"></div><div id="frtop"></div>
    <label class="lab" for="fdate">${T('Datum')}${REQ}</label><div class="days"><button class="chip" data-act="fday" data-v="0">${T('Heute')}</button><button class="chip" data-act="fday" data-v="-1">${T('Gestern')}</button><input class="field" type="date" id="fdate" value="${form.date}"></div>
    <label class="lab" for="fnote">${T('Notiz')}</label><input class="field" id="fnote" maxlength="80" autocomplete="off" value="${esc(form.note)}">
    <div id="fmbtn"></div><div id="fmore"><div id="frmore"><div id="frep"></div></div><div id="fopt"></div></div>${NOTE}<div class="stick"><button class="btn" data-act="savetx">${T('Speichern')}</button></div>${x.id && x.t === 'tx' ? `<button class="btn alt" data-act="again">${T('Nochmal eintragen')}</button>` : ''}${x.id ? `<button class="btn del" data-act="deltx">${T('Löschen')}</button>` : ''}`, back, 'savetx');
  drawForm(); fitAmt(); markDay(); if (!x.id && !form.fix) $('#amt').focus();
}
const fitAmt = () => { const a = $('#amt'); a.style.fontSize = a.value.length > 7 ? '32px' : ''; a.style.width = Math.min(9, Math.max(1, a.value.length) + .4) + 'ch'; markNeg(a); };
const markNeg = a => { const n = /^\s*[-−]/.test(a.value); a.classList.toggle('neg', n); document.querySelectorAll('[data-act=fdir]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === 'out') === n)); if ($('#fwo')) $('#fwo').textContent = n ? T('Woher?') : T('Wohin?'); const h = $('#fhint'); if (h && form) { h.hidden = !n; h.textContent = form.type === 'save' ? T('Entnahme: Das Geld ist wieder frei und zählt nicht als Einnahme.') : form.type === 'out' ? T('Minusbetrag: verringert deine Ausgaben') : T('Minusbetrag: verringert deine Einnahmen'); } };
const markDay = () => document.querySelectorAll('[data-act=fday]').forEach(b => b.setAttribute('aria-pressed', $('#fdate').value === addDays(today(), +b.dataset.v)));
const TYPES = [['out', T('Ausgabe')], ['save', T('Sparen')], ['in', T('Einnahme')]];
function drawForm() {
  const f = form, keep = i => !i.arch || i.id === f.ref || i.id === f.pay || i.id === f.cat;
  const evs = openEvents();
  $('#fev').innerHTML = evs.length && !f.fix && f.type !== 'save' ? `<span class="lab" style="margin-top:0">${T('Gehört zu')}</span><div class="chips">${chip('fev', '', T('Haushaltsbuch'), !f.ev)}${evs.map(e => chip('fev', e.id, e.name, e.id === f.ev, 'var(--accent)', 'suitcase')).join('')}</div>` : '';
  $('#frep').innerHTML = f.ev || f.type !== 'in' && !f.ref ? '' : repHtml(f);
  $('#ftype').innerHTML = f.ev ? '' : seg('ftype', f.type, TYPES);
  $('#fdir').innerHTML = f.type === 'save' && !f.ev ? seg('fdir', '', [['in', T('Zurücklegen')], ['out', T('Entnehmen')]]) : ''; $('#sheet .amount .sign').hidden = f.type === 'save';
  $('#fquick').innerHTML = quickRow();
  let h = '';
  if (f.ev) h = `<span class="lab">${T('Wofür?')}${REQ}</span><div class="chips">${DB.all('evcat').filter(keep).sort(byOrder).map(c => chip('fref', c.id, c.name, c.id === f.ref, colOf(c), iconOf(c))).join('')}</div>`;
  else if (f.type === 'in') h = `<span class="lab">${T('Was für eine Einnahme?')}${REQ}</span><div class="chips">${DB.all('src').filter(keep).sort(byOrder).map(s => chip('fref', s.id, s.name, s.id === f.ref, 'var(--accent)', iconOf(s))).join('')}</div>${DB.get(f.ref)?.other ? `<label class="lab" for="fwhat">${T('Was genau?')}${REQ}</label><input class="field" id="fwhat" maxlength="40" autocomplete="off" placeholder="${T('z. B. eBay-Verkauf')}" value="${esc(f.what)}">` : ''}`;
  else if (f.type === 'save') h = subHtml(f, keep);
  else {
    let few = false;
    if (!f.cat) {
      const cnt = {}; DB.all('tx').forEach(x => { if (x.type === 'out' && !x.fix) cnt[x.ref] = (cnt[x.ref] || 0) + 1; });
      const freq = Object.keys(cnt).filter(id => DB.get(id) && !isSave(id) && !DB.get(id).arch && !DB.get(id).sug && !DB.get(DB.get(id).cat).arch).sort((a, b) => cnt[b] - cnt[a]).slice(0, 6);
      few = freq.length > 3 && !f.allCat;
      if (freq.length) h += `<span class="lab">${few ? T('Kategorie') + REQ : T('Häufig genutzt')}</span><div class="chips">${freq.map(id => chip('fref', id, DB.get(id).name, false, colOf(DB.get(DB.get(id).cat)), iconOf(DB.get(id)))).join('')}${few ? `<button class="chip dash" data-act="fall">${T('Andere')}</button>` : ''}</div>`;
    }
    if (!few) h += `<span class="lab">${T('Kategorie')}${REQ}</span><div class="chips">${expCats().filter(keep).sort(byOrder).filter(c => !f.cat || c.id === f.cat).map(c => chip('fcat', c.id, c.name, c.id === f.cat, colOf(c), iconOf(c))).join('')}${f.cat ? `<button class="link" data-act="fcat" data-v="">${T('Ändern')}</button>` : ''}</div>`;
    if (f.cat) h += subHtml(f, keep);
  }
  /* Bei Einnahmen, Sparen und festen Kosten ist „Wie oft?“ wichtig, sonst steht es bei „Mehr Angaben“. */
  const front = f.type !== 'out' || f.fix || DB.get(f.ref)?.kind === 'fix'; (front ? $('#frtop') : $('#frmore')).append($('#frep'));
  const info = [!front && f.ref && repOf(f) !== 'once' && RHYB[+repOf(f) || 1], f.type === 'out' && !f.ev && f.need && (f.need === 'want' ? T('Gegönnt') : T('Notwendig')), f.type === 'out' && (f.payMisc ? f.payText : DB.get(f.pay)?.name)].filter(Boolean).join(' · ');
  $('#fmbtn').innerHTML = `<button class="moreb" data-act="fmore" aria-expanded="${ui.more}"><span>${ui.more ? T('Weniger Angaben') : T('Mehr Angaben')}</span><span class="sub cut">${esc(info)}</span><span class="chev">${ui.more ? '⌃' : '⌄'}</span></button>`; $('#fmore').hidden = !ui.more;
  $('#fpick').innerHTML = h; markNeg($('#amt')); limHint();
  $('#fopt').innerHTML = (f.type === 'out' ? (f.ev ? '' : `<span class="lab">${T('Notwendig oder gegönnt?')}</span><div class="chips">${chip('fneed', 'need', T('Notwendig'), f.need === 'need')}${chip('fneed', 'want', T('Gegönnt'), f.need === 'want')}</div>`) + `${payHtml(f)}` : '');
}
/* Eigene Auswahl zuerst, darunter die Vorschläge. Ein Vorschlag wird beim Speichern fest übernommen. */
function subHtml(f, keep) {
  const all = subsOf(f.cat).filter(keep), mine = all.filter(s => !s.sug || s.id === f.ref), sug = all.filter(s => s.sug && s.id !== f.ref), own = f.newSub != null, sv = f.type === 'save';
  return `<span class="lab">${sv ? `<span id="fwo">${/^\s*[-−]/.test($('#amt')?.value || '') ? T('Woher?') : T('Wohin?')}</span>` : T('Unterkategorie')}${REQ}</span><div class="chips">${mine.map(s => chip('fref', s.id, s.name, s.id === f.ref, colOf(DB.get(f.cat)), iconOf(s))).join('')}<button class="chip dash" data-act="fnew" aria-pressed="${own}">${T('+ Eigene')}</button></div>
    ${own ? `<div class="own"><label class="lab" for="fnewsub">${sv ? T('Name') : T('Name der neuen Unterkategorie')}${REQ}</label><input class="field" id="fnewsub" maxlength="40" autocomplete="off" placeholder="${sv ? T('z. B. Bausparen') : T('z. B. Haustier')}" value="${esc(f.newSub)}">${sv ? '' : seg('fnewkind', f.newKind, KINDS)}<button class="btn alt" data-act="fnewok">${T('Hinzufügen')}</button></div>` : ''}
    ${sug.length ? `<span class="lab">${T('Vorschläge')}</span><div class="chips">${sug.map(s => `<button class="chip dash" data-act="fref" data-v="${esc(s.id)}">+ ${esc(s.name)}</button>`).join('')}</div>` : ''}`;
}
/* Legt die eigene Unterkategorie an oder nimmt eine gleichnamige vorhandene. */
function ownSub(f) {
  const name = (f.newSub || '').trim(); if (!name) return null;
  const s = DB.all('sub').find(s => s.cat === f.cat && s.name.toLowerCase() === name.toLowerCase());
  return s ? { ...s, sug: false, arch: false } : { id: uid(), t: 'sub', cat: f.cat, name, kind: f.type === 'save' ? 'save' : f.newKind, sug: false, order: Math.max(-1, ...DB.all('sub').filter(s => s.cat === f.cat).map(s => s.order ?? 0)) + 1 };
}
/* Zahlungsart: feste Auswahl plus „Sonstige“ mit freiem Text */
const PAYS = [T('PayPal'), T('Kreditkarte'), T('Überweisung'), T('Lastschrift'), T('Apple Pay')];
function showPay(id) { const p = DB.get(id); form.pay = id || null; form.payMisc = !!p?.misc; form.payText = p?.misc ? p.name : ''; }
function payHtml(f) {
  const main = DB.all('pay').filter(p => !p.misc && (!p.arch || p.id === f.pay)).sort(byOrder), misc = DB.all('pay').filter(p => p.misc), hidden = new Set(misc.filter(p => p.arch).map(p => p.name.toLowerCase()));
  const names = [...misc.filter(p => !p.arch).sort(byOrder).map(p => p.name), ...PAYS.filter(n => !hidden.has(n.toLowerCase()))].filter((n, i, l) => l.findIndex(x => x.toLowerCase() === n.toLowerCase()) === i);
  return `<span class="lab">${T('Zahlungsart')}</span><div class="chips">${main.map(p => chip('fpay', p.id, p.name, !f.payMisc && p.id === f.pay)).join('')}${chip('fpaymisc', '', T('Sonstige'), f.payMisc)}</div>${f.payMisc ? `<div class="own"><label class="lab" for="fpaytext">${T('Welche?')}</label><input class="field" id="fpaytext" maxlength="40" autocomplete="off" placeholder="${T('z. B. PayPal')}" value="${esc(f.payText)}"><div class="chips" style="margin-top:8px">${names.map(n => chip('fpayname', n, n, n.toLowerCase() === f.payText.trim().toLowerCase())).join('')}</div></div>` : ''}`;
}
/* Liefert die Kennung der gewählten Zahlungsart; eine neue kommt mit in dieselbe Speicherung. */
function payOf(f, put) {
  if (!f.payMisc) return f.pay;
  const name = f.payText.trim(); if (!name) return null;
  const p = DB.all('pay').find(p => p.name.toLowerCase() === name.toLowerCase()); if (p) { if (p.arch) put.push({ ...p, arch: false }); return p.id; }
  const n = { id: uid(), t: 'pay', name, misc: true, order: Math.max(-1, ...DB.all('pay').map(p => p.order ?? 0)) + 1 }; put.push(n); return n.id;
}
/* Wiederkehrende Buchung mit derselben Bezeichnung, falls es sie schon gibt */
const sameAuto = f => DB.all('fix').find(x => x.auto && x.ref === f.ref && (x.what || '').toLowerCase() === (f.what || '').trim().toLowerCase());
/* Ausgaben und „Sonstige“ sind meist einmalig, Gehalt und Selbstständigkeit meist monatlich; eine eigene Wahl geht vor. */
const repOf = f => f.rep || (f.type !== 'in' || DB.get(f.ref)?.other || f.ref && sameAuto(f) ? 'once' : 'mon');
function repHtml(f) {
  if (f.fix) return DB.get(f.fix)?.auto ? `<p class="sub">${f.type === 'in' ? T('Diese Einnahme kommt {0} automatisch. Änderungen hier gelten nur für diese Buchung.', RHY[DB.get(f.fix).iv || 1]) : f.type === 'save' ? T('Diese Sparrate kommt {0} automatisch. Änderungen hier gelten nur für diese Buchung.', RHY[DB.get(f.fix).iv || 1]) : T('Diese Ausgabe kommt {0} automatisch. Änderungen hier gelten nur für diese Buchung.', RHY[DB.get(f.fix).iv || 1])}</p><button class="btn alt" data-act="editfix" data-v="${esc(f.fix)}">${T('Für alle künftigen ändern')}</button>` : '';
  const r = repOf(f), had = f.ref && !DB.get(f.ref)?.other && sameAuto(f), rare = f.repMore || !['once', 'mon'].includes(r);
  return `<span class="lab">${T('Wie oft?')}</span><div class="chips">${[['once', T('Einmalig')], ['mon', RHYB[1]], ...(DB.get(f.ref)?.pot || !rare ? [] : IVS.slice(1)).map(n => [String(n), RHYB[n]])].map(([v, l]) => chip('frep', v, l, v === r)).join('')}${rare || DB.get(f.ref)?.pot ? '' : `<button class="chip dash" data-act="frepmore">${T('Seltener')}</button>`}</div><p class="sub">${had ? T('{0} kommt schon {1} automatisch: {2}.', esc(refName(had)), RHY[had.iv || 1], e2(had.amount)) + ' ' : ''}${r !== 'once' ? T('Die App trägt sie ab jetzt {0} an diesem Tag selbst ein.', RHY[+r || 1]) : had ? '' : T('Zählt nur in diesem Monat.')}</p>`;
}
/* Trägt fällige wiederkehrende Buchungen ein und liefert sie zurück */
async function bookAuto() { const put = dueAuto(); if (put.length) await DB.write({ put }); return put; }
const autoText = l => l.length === 1 ? T('{0} automatisch eingetragen', refName(l[0])) : T('{0} Buchungen automatisch eingetragen', l.length);
async function saveTx() {
  const f = form, a = parseMoney($('#amt').value), date = $('#fdate').value;
  if (!a) return err(T('Bitte gib einen Betrag ein.'));
  const own = !f.ev && f.type !== 'in' && !f.ref ? ownSub(f) : null;
  if (!f.ref && !own) return err(f.ev ? T('Bitte wähle, wofür die Ausgabe war.') : f.type === 'in' ? T('Bitte wähle, was für eine Einnahme es ist.') : f.type === 'save' ? T('Bitte wähle, wohin das Geld geht.') : T('Bitte wähle eine Unterkategorie oder lege eine eigene an.'));
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) return err(T('Bitte wähle ein Datum.'));
  if (f.ev) {
    const put = [], pay = payOf(f, put), { demo, ...e } = DB.get(f.ev), x = { id: f.id || uid(), t: 'evtx', ev: f.ev, ref: f.ref, amount: a, date, note: $('#fnote').value.trim(), pay, at: f.at || Date.now() };
    await DB.write({ put: [...put, x, e] }); closeSheet(); render(); return toast(T('Bei „{0}“ gespeichert', e.name));
  }
  if (date.slice(0, 7) > shiftMonth(thisMonth(), 1)) return err(T('Das Datum liegt zu weit in der Zukunft.'));
  if (own) f.ref = own.id;
  const put = own ? [own] : [], out = f.type !== 'in', x = { id: f.id || uid(), t: 'tx', type: out ? 'out' : 'in', ref: f.ref, amount: a, date, note: $('#fnote').value.trim(), pay: out ? payOf(f, put) : null, need: f.type === 'out' ? f.need : null, at: f.at || Date.now() };
  if (f.fix) x.fix = f.fix; if (f.fixm) x.fixm = f.fixm; if (f.auto) x.auto = true;
  if (!out && DB.get(f.ref).other) { x.what = f.what.trim(); if (!x.what) return err(T('Bitte trage ein, was genau es für eine Einnahme ist.')); }
  if (out && !own && DB.get(f.ref).sug) put.push({ ...DB.get(f.ref), sug: false });
  put.push(x);
  const rep = repOf(f), mon = !f.fix && rep !== 'once', iv = +rep || 1;
  if (mon) { const t = { id: uid(), t: 'fix', type: x.type, ref: x.ref, amount: x.amount, day: +date.slice(8), pay: x.pay, ...(out ? { need: x.need } : {}), ...(x.note ? { note: x.note } : {}), from: date.slice(0, 7), auto: true, ...(iv > 1 ? { iv, anchor: date.slice(0, 7) } : {}), ...(x.what ? { what: x.what } : {}) }; x.fix = t.id; x.fixm = t.from; put.push(t); }
  await DB.write({ put }); await bookAuto(); closeSheet(); render(); toast(mon ? T('Gespeichert, kommt jetzt {0}', RHY[iv]) : date.startsWith(ui.month) ? T('Gespeichert') : T('Gespeichert im {0}', mName(date.slice(0, 7))));
}
const openItem = id => openAll(ui.month).find(f => f.id === id);
const fixTx = (f, m) => ({ id: uid(), t: 'tx', type: f.type, ref: f.ref, amount: f.amount, date: dayIn(m, f.day), note: '', pay: f.pay, need: f.type === 'out' ? habit(f.ref).need : null, ...(f.every ? {} : { fix: f.id }), at: Date.now(), ...(f.demo ? { demo: true } : {}) });

/* ---------- Verwalten ---------- */
const TITLE = { cat: T('Ausgaben-Kategorien'), src: T('Einnahmearten'), pay: T('Zahlungsarten'), evcat: T('Event-Kategorien') };
let sorting = false;
const sortBar = (key, n) => n > 1 ? `<div style="text-align:right"><button class="link" data-act="sortmode" data-v="${esc(key)}">${sorting ? T('Fertig') : T('Reihenfolge ändern')}</button></div>` : '';
const sortRows = l => l.map((i, k) => `<div class="li">${i.color != null ? tile(iconOf(i), colOf(i)) : ''}<span class="grow">${esc(i.name)}</span><button class="ib mv" data-act="move" data-v="${esc(i.id)}" data-d="-1" aria-label="${T('{0} nach oben', esc(i.name))}" ${k ? '' : 'disabled'}>↑</button><button class="ib mv" data-act="move" data-v="${esc(i.id)}" data-d="1" aria-label="${T('{0} nach unten', esc(i.name))}" ${k < l.length - 1 ? '' : 'disabled'}>↓</button></div>`).join('');
const siblings = i => DB.all(i.t).filter(x => !x.arch && !x.sug && x.cat === i.cat).sort(byOrder);
function manage(t) {
  const back = () => manage(t);
  const items = (t === 'cat' ? expCats() : DB.all(t)).sort((a, b) => !!a.arch - !!b.arch || byOrder(a, b));
  if (sorting) return sheet(TITLE[t], `${sortBar(t, 2)}<div class="card list">${sortRows(items.filter(i => !i.arch))}</div>`);
  sheet(TITLE[t], `${sortBar(t, items.filter(i => !i.arch).length)}<div class="card list">${items.map(i => `<button class="li" data-act="${t === 'cat' ? 'opencat' : 'editnm'}" data-v="${esc(i.id)}">${t === 'cat' || t === 'evcat' ? tile(iconOf(i), colOf(i)) : t === 'src' ? tile(iconOf(i), 'var(--accent)') : ''}<span class="grow">${esc(i.name)}${i.arch ? ` <span class="sub">${T('(archiviert)')}</span>` : ''}</span><span class="chev">›</span></button>`).join('')}</div><button class="btn" data-act="newnm" data-v="${t}">${T('Hinzufügen')}</button>`);
}
function openCat(id) {
  const c = DB.get(id);
  const back = c.save ? null : () => manage('cat');
  const act = subsOf(id).filter(s => !s.arch && !s.sug), sug = subsOf(id).filter(s => s.sug);
  if (sorting) return sheet(c.name, `${sortBar(id, 2)}<div class="card list">${sortRows(act)}</div>`, () => { sorting = false; c.save ? openCat(id) : manage('cat'); });
  sheet(c.name, `${sortBar(id, act.length)}<div class="card list">${subsOf(id).filter(s => !s.sug).map(s => `<button class="li" data-act="editnm" data-v="${esc(s.id)}">${tile(iconOf(s), colOf(c))}<span class="grow">${esc(s.name)}${s.arch ? ` <span class="sub">${T('(archiviert)')}</span>` : ''}</span><span class="sub">${c.save ? '' : KIND[s.kind]}</span><span class="chev">›</span></button>`).join('') || `<div class="empty">${T('Noch keine Unterkategorien.')}</div>`}</div><button class="btn" data-act="newnm" data-v="sub" data-cat="${esc(id)}">${c.save ? T('Eigene hinzufügen') : T('Eigene Unterkategorie hinzufügen')}</button>${sug.length ? `<span class="lab">${T('Vorschläge, antippen zum Übernehmen')}</span><div class="chips">${sug.map(s => `<button class="chip dash" data-act="adopt" data-v="${esc(s.id)}">+ ${esc(s.name)}</button>`).join('')}</div>` : ''}${c.save ? '' : `<button class="btn alt" data-act="editnm" data-v="${esc(id)}">${T('Name, Symbol, Farbe oder Archiv')}</button>`}`, back);
}
let edit = null;
function editName(i) {
  edit = { ...i }; const isNew = !DB.get(i.id);
  const back = i.t === 'sub' ? () => openCat(i.cat) : () => manage(i.t);
  sheet(isNew ? T('Hinzufügen') : T('Bearbeiten'), `<label class="lab" for="nm">${T('Name')}${REQ}</label><input class="field" id="nm" maxlength="40" autocomplete="off" value="${esc(i.name)}">
    ${i.t === 'sub' && i.kind !== 'save' ? `<span class="lab">${T('Art')}</span><div id="kinds">${seg('ekind', i.kind, KINDS)}</div><div class="sub">${T('Eine Änderung gilt auch für frühere Monate.')}</div>` : ''}
    ${i.t === 'sub' && !isNew && i.kind !== 'save' ? `<label class="lab" for="ncat">${T('Gehört zu')}</label><select class="field" id="ncat">${expCats().filter(c => !c.arch || c.id === i.cat).sort(byOrder).map(c => `<option value="${esc(c.id)}" ${c.id === i.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : ''}${i.color != null ? `<span class="lab">${T('Farbe')}</span><div id="cols">${swatches(i.color)}</div>` : ''}${i.t === 'pay' ? '' : `<span class="lab">${T('Symbol')}</span><div id="icos">${iconPick()}</div>`}
    <div class="err" role="alert"></div><button class="btn" data-act="savenm">${T('Speichern')}</button>${isNew ? '' : i.other ? `<p class="sub">${T('Hier kannst du beim Eintragen selbst angeben, was es für eine Einnahme ist.')}</p>` : i.pot ? `<p class="sub">${T('Diese Unterkategorie gehört zur Funktion „Urlaub & Events“.')}</p>` : `<button class="btn alt" data-act="arch">${i.arch ? T('Wieder aktivieren') : T('Archivieren')}</button>${used(i) ? `<p class="sub">${T('Archivierte Einträge bleiben in alten Monaten sichtbar, tauchen beim Eintragen aber nicht mehr auf.')}</p>` : `<button class="btn del" data-act="delnm">${T('Löschen')}</button>`}`}`, back);
}
const HUES = [T('Grau'), T('Türkis'), T('Gold'), T('Pink'), T('Grün'), T('Violett'), T('Rot'), T('Blau'), T('Orange')];
function swatches(cur) { return `<div class="chips">${[1, 2, 3, 4, 5, 6, 7, 8, 0].map(c => `<button class="sw" data-act="ecol" data-v="${c}" aria-label="${HUES[c]}" aria-pressed="${c === cur}"><i style="background:var(--c${c})"></i></button>`).join('')}</div>`; }
const used = i => i.t === 'cat' ? DB.all('sub').some(s => s.cat === i.id && !s.sug) || DB.all('goal').some(g => i.id in g.cats) : [...DB.items.values()].some(x => ['tx', 'fix', 'evtx', 'target'].includes(x.t) && (x.ref === i.id || x.pay === i.id));
/* Auswahl für Wiederkehrendes; die Urlaubskasse wird eingestellt unter „Urlaub & Events“. */
function fixRef() {
  const o = i => `<option value="${esc(i.id)}" ${i.id === edit.ref ? 'selected' : ''}>${esc(i.name)}</option>`, ok = i => i.id === edit.ref || !i.arch && !i.pot;
  const list = edit.type === 'in' ? DB.all('src').filter(ok).sort(byOrder).map(o).join('') : edit.type === 'save' ? subsOf(saveCat().id).filter(ok).map(o).join('') : expCats().filter(c => !c.arch || c.id === DB.get(edit.ref)?.cat).sort(byOrder).map(c => { const l = subsOf(c.id).filter(ok); return l.length ? `<optgroup label="${esc(c.name)}">${l.map(o).join('')}</optgroup>` : ''; }).join('');
  return `${seg('fixtype', edit.type, TYPES)}<label class="lab" for="fref">${edit.type === 'in' ? T('Was für eine Einnahme?') : edit.type === 'save' ? T('Wohin?') : T('Unterkategorie')}${REQ}</label><select class="field" id="fref"><option value="">${T('Bitte wählen')}</option>${list}</select>${edit.type === 'in' && DB.get(edit.ref)?.other ? `<label class="lab" for="fxwhat">${T('Was genau?')}${REQ}</label><input class="field" id="fxwhat" maxlength="40" autocomplete="off" value="${esc(edit.what || '')}">` : ''}${edit.type === 'out' ? `<label class="lab" for="fxpay">${T('Zahlungsart')}</label><select class="field" id="fxpay"><option value="">${T('Keine')}</option>${DB.all('pay').filter(p => !p.arch || p.id === edit.pay).sort(byOrder).map(p => `<option value="${esc(p.id)}" ${p.id === edit.pay ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : ''}${edit.type !== 'in' ? `<label class="lab" for="fxnote">${T('Bezeichnung')}</label><input class="field" id="fxnote" maxlength="40" autocomplete="off" placeholder="${edit.type === 'save' ? T('z. B. ETF Welt') : T('z. B. Netflix')}" value="${esc(edit.note || '')}">` : ''}`;
}
function goalsSheet() {
  const g = goalFor(ui.month) || { cats: {} }, f = (id, l, v, c) => `<label class="goalin">${c ? tile(iconOf(c), colOf(c)) : tile(id === 'save' ? 'coins' : 'wallet', 'var(--accent)')}<span class="grow">${esc(l)}</span><input class="field" inputmode="decimal" autocomplete="off" data-goal="${esc(id)}" placeholder="–" value="${inp(v)}">€</label>`;
  sheet(T('Ziele ab {0}', mName(ui.month)), `<p class="sub">${T('Die Ziele gelten auch für die folgenden Monate, bis du sie änderst. Leere Felder zählen nicht.')}</p><span class="lab">${T('Mindestens erreichen')}</span><div class="card list">${f('income', T('Einnahmen'), g.income)}${f('save', T('Sparen'), g.save)}</div><p class="sub">${T('Beim Sparen zählt, was du unter „Sparen“ einträgst. Die Urlaubskasse zählt nicht mit.')}</p><span class="lab">${T('Deine Limits: höchstens ausgeben')}</span><div class="card list">${expCats().filter(c => !c.arch).sort(byOrder).map(c => f(c.id, c.name, g.cats[c.id], c)).join('')}</div><div class="err" role="alert"></div><button class="btn" data-act="savegoals">${T('Speichern')}</button>`, null, 'savegoals');
}
/* ---------- Urlaubskasse und Events ---------- */
function potSheet() {
  const f = potFix();
  sheet(T('Urlaubskasse'), `<label class="lab" for="pamt">${T('Jeden Monat zurücklegen (Euro)')}</label><input class="field" id="pamt" inputmode="decimal" autocomplete="off" placeholder="${T('z. B. 150')}" value="${f ? inp(f.amount) : ''}"><label class="lab" for="pday">${T('Tag im Monat')}${REQ}</label><input class="field" id="pday" inputmode="numeric" value="${f ? f.day : 1}"><p class="sub">${T('Die App trägt den Betrag jeden Monat an diesem Tag selbst ein. Extra-Einzahlungen trägst du über das Plus bei „{0}“ ein.', esc(potSub().name))}</p>
    <label class="lab" for="pstart">${T('Startguthaben (Euro)')}</label><input class="field" id="pstart" inputmode="decimal" autocomplete="off" placeholder="0" value="${inp(DB.get('pot')?.start || null)}"><p class="sub">${T('Was du schon angespart hattest, bevor du mit der App begonnen hast.')}</p><div class="err" role="alert"></div><button class="btn" data-act="savepot">${T('Speichern')}</button>`, null, 'savepot');
}
async function savePot() {
  const val = s => $(s).value.trim() ? posMoney($(s).value) : 0, a = val('#pamt'), st = val('#pstart'), d = +$('#pday').value, f = potFix();
  if (a == null || st == null) return err(T('Bitte prüfe die Beträge.'));
  if (!(Number.isInteger(d) && d >= 1 && d <= 31)) return err(T('Der Tag muss zwischen 1 und 31 liegen.'));
  const put = [{ id: 'pot', t: 'pot', start: st }], del = [];
  if (a) put.push({ id: f?.id || uid(), t: 'fix', type: 'out', ref: potSub().id, amount: a, day: d, pay: f?.pay || null, from: f?.auto ? f.from : thisMonth(), auto: true }); else if (f) { del.push(f.id); put.push(mute(f.ref)); }
  await DB.write({ put, del }); await bookAuto(); closeSheet(); render(); toast(T('Gespeichert'));
}
function eventSheet(e) {
  edit = e ? { ...e } : { id: uid(), t: 'event', name: '', from: today(), to: today(), budget: null, closed: null };
  sheet(e ? T('Event bearbeiten') : T('Neues Event'), `<label class="lab" for="ename">${T('Name')}${REQ}</label><input class="field" id="ename" maxlength="40" autocomplete="off" placeholder="${T('z. B. Sommerurlaub')}" value="${esc(edit.name)}"><label class="lab" for="efrom">${T('Von')}${REQ}</label><input class="field" type="date" id="efrom" value="${edit.from}"><label class="lab" for="eto">${T('Bis')}${REQ}</label><input class="field" type="date" id="eto" value="${edit.to}"><p class="sub">${T('In diesem Zeitraum ist das Event beim Eintragen schon ausgewählt. Du kannst jederzeit auf „Haushaltsbuch“ wechseln und auch vorher etwas eintragen, zum Beispiel den Flug.')}</p><label class="lab" for="ebud">${T('Budget in Euro')}</label><input class="field" id="ebud" inputmode="decimal" autocomplete="off" value="${inp(edit.budget)}">${NOTE}<div class="err" role="alert"></div><button class="btn" data-act="saveevent">${T('Speichern')}</button>${e ? `<button class="btn del" data-act="delevent">${T('Event löschen')}</button>` : ''}`, null, 'saveevent');
}
async function saveEvent() {
  const name = $('#ename').value.trim(), from = $('#efrom').value, to = $('#eto').value, b = $('#ebud').value.trim() ? posMoney($('#ebud').value) : null;
  if (!name) return err(T('Bitte gib einen Namen ein.')); if (!from || !to) return err(T('Bitte wähle Beginn und Ende.'));
  if (to < from) return err(T('Das Ende liegt vor dem Beginn.')); if ($('#ebud').value.trim() && b == null) return err(T('Bitte prüfe das Budget.'));
  const { demo, ...e } = edit; await DB.write({ put: [{ ...e, name, from, to, budget: b || null }] });
  closeSheet(); ui.tab = 'event'; ui.ev = e.id; ui.evCat = null; render(true);
}
async function closeEvent() {
  const e = DB.get(ui.ev), p = closePlan(e);
  if (!evPays(e.id).length) return toast(T('Trage zuerst eine Ausgabe ein.'));
  if (!await ask(T('„{0}“ abschließen?', e.name), T(p.rest < 0 ? '{0} werden aus der Urlaubskasse genommen. Danach ist sie mit {1} im Minus. Deine normalen Ausgaben ändern sich nicht.' : '{0} werden aus der Urlaubskasse genommen. Danach sind noch {1} darin.', e2(p.sum), e2(Math.abs(p.rest))), T('Abschließen'))) return;
  const put = [{ ...e, closed: { date: p.date, covered: p.sum, ...(p.rest < 0 ? { minus: true } : {}) } }];
  await DB.write({ put }); render(true); toast(T('Abgeschlossen und im Archiv'));
}
async function reopenEvent() {
  const e = DB.get(ui.ev);
  if (!await ask(T('Event wieder öffnen?'), T('Die Summe geht zurück in die Urlaubskasse, bis du das Event erneut abschließt.'), T('Wieder öffnen'))) return;
  await DB.write({ put: [{ ...e, closed: null }], del: evExtra(e.id).map(x => x.id) }); render(true);
}
async function delEvent() {
  const n = evPays(edit.id).length;
  if (!await ask(T('Event löschen?'), n ? T('Dabei werden auch die {0} Ausgaben dieses Events gelöscht.', n) : T('„{0}“ wird entfernt.', edit.name), T('Löschen'), true)) return;
  const u = await change({ del: [edit.id, ...evPays(edit.id).map(x => x.id)] }); closeSheet(); ui.tab = 'trips'; render(true); undoToast(T('Event gelöscht'), u);
}
async function saveGoals() {
  const g = { id: 'goal-' + ui.month, t: 'goal', month: ui.month, cats: {} };
  for (const i of document.querySelectorAll('[data-goal]')) {
    if (!i.value.trim()) continue;
    const v = posMoney(i.value); if (v == null) { i.focus(); return err(T('Bitte prüfe die Beträge.')); }
    if (i.dataset.goal === 'income' || i.dataset.goal === 'save') g[i.dataset.goal] = v; else g.cats[i.dataset.goal] = v;
  }
  await DB.write({ put: [g] }); closeSheet(); render(); toast(T('Ziele gespeichert'));
}
const listSheet = id => sheet(DB.get(id).name, (() => { const p = ui.tab === 'save' ? ui.saveYear : ui.tab === 'rep' && ui.rep === 'year' ? ui.year : ui.month; return `<div class="sub">${mName(p)}</div>` + (txDays(DB.all('tx').filter(x => (x.ref === id || x.type === 'out' && DB.get(x.ref)?.cat === id) && x.date.startsWith(p))) || `<div class="empty">${T('Keine Buchungen.')}</div>`); })());

/* ---------- Backup und Excel-Export ---------- */
/* Auf dem iPhone öffnet sich das Teilen-Menü, sonst wird die Datei geladen. false = abgebrochen */
async function shareFile(file) {
  if (TEST) file = new File([file], 'Test-' + file.name, { type: file.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return false; throw e; }
  } else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  return true;
}
let xl = null;
function excelSheet() {
  const d = exportDates(); if (!d.length) return toast(T('Es gibt noch keine Buchungen zum Exportieren.'));
  const ms = [...new Set(d.map(x => x.slice(0, 7)))].reverse();
  xl = { kind: 'month', month: ms.includes(ui.month) ? ui.month : ms[0], year: ms[0].slice(0, 4), ms, ys: [...new Set(ms.map(m => m.slice(0, 4)))] };
  sheet(T('Excel-Export'), '<div id="xl"></div>'); drawExcel();
}
const xlPeriod = () => xl.kind === 'all' ? '' : xl[xl.kind];
function drawExcel() {
  const p = xlPeriod(), n = exportDates().filter(d => d.startsWith(p)).length, demo = [...DB.all('tx'), ...DB.all('evtx')].some(x => x.demo && x.date.startsWith(p));
  const pick = xl.kind === 'all' ? `<p class="sub">${T('Von {0} bis {1}.', mName(xl.ms.at(-1)), mName(xl.ms[0]))}</p>` : `<label class="lab" for="xlp">${xl.kind === 'month' ? T('Welcher Monat?') : T('Welches Jahr?')}</label><select class="field" id="xlp">${(xl.kind === 'month' ? xl.ms : xl.ys).map(o => `<option value="${o}" ${o === p ? 'selected' : ''}>${mName(o)}</option>`).join('')}</select>`;
  $('#xl').innerHTML = `${seg('xlkind', xl.kind, [['month', T('Monat')], ['year', T('Jahr')], ['all', T('Gesamt')]])}${pick}<p class="sub">${T(n === 1 ? '1 Buchung, mit Übersicht, Kategorien und Einzelbuchungen.' : '{0} Buchungen, mit Übersicht, Kategorien und Einzelbuchungen.', n)} ${demo ? T('Enthält Beispieldaten.') : ''}</p><button class="btn" data-act="xlsave">${T('Excel-Datei erstellen')}</button><p class="sub">${T('Im nächsten Schritt wählst du, wohin die Datei soll, zum Beispiel per AirDrop oder Mail an deinen Laptop.')}</p>`;
}

async function exportData() {
  const items = [...DB.items.values()].filter(i => i.id !== 'meta-backup');
  const file = new File([JSON.stringify({ app: 'haushaltsbuch', version: 1, ...(TEST ? { test: true } : {}), items })], `Hamstify-${today()}.json`, { type: 'application/json' });
  if (!await shareFile(file)) return;
  await DB.write({ put: [{ id: 'meta-backup', t: 'meta', at: Date.now(), month: thisMonth() }] }); render(); toast(T('Backup erstellt'));
}
async function importData(file) {
  let j; try { j = JSON.parse(await file.text()); } catch { j = null; }
  if (!checkBackup(j)) return toast(T('Das ist keine gültige Backup-Datei.'));
  if (j.test && !TEST) return toast(T('Dieses Backup stammt aus dem Testmodus. Es würde deine echten Daten ersetzen.'));
  const n = j.items.filter(i => i.t === 'tx').length;
  if (!await ask(T('Backup wiederherstellen?'), T('Die Datei enthält {0} Buchungen. Alles, was jetzt in der App steht, wird dadurch ersetzt.', n), T('Ersetzen'), true)) return;
  const add = missingItems(j.items), ids = new Set([...add.map(i => i.id), 'meta-start']);
  await DB.write({ clear: true, put: [...j.items.filter(i => !ids.has(i.id)), ...add, { id: 'meta-start', t: 'meta' }] });
  await syncLang(); await bookAuto(); Object.assign(ui, { tab: 'home', drill: null, cmp: null, cmpCat: null }); render(true); toast(T('Backup wiederhergestellt')); await celebrate();
}
const begin = async extra => { const refs = new Set(extra.map(i => i.ref)), base = defaultItems().map(({ sug, ...i }) => sug && !refs.has(i.id) ? { ...i, sug } : i), add = missingItems([...base, ...extra]), ids = new Set(add.map(i => i.id)); await DB.write({ put: [...base.filter(i => !ids.has(i.id)), ...add, { id: 'meta-start', t: 'meta' }, { id: 'meta-lang', t: 'meta', lang: LANG }, ...extra] }); STORE.setItem('begun', '1'); navigator.storage?.persist?.(); render(true); };

/* ---------- Aktionen ---------- */
const act = {
  ...planAct, ...goalAct,
  langs: langSheet, setlang: v => { if (v === LANG && CHOSEN) return closeSheet(); if (MODE === 'demo') sessionStorage.setItem('fill', 'demo'); sessionStorage.setItem('mode', MODE); STORE.setItem('lang', v); sessionStorage.setItem('nointro', '1'); location.reload(); },
  mode: v => Mode.go(v, true), modeon: v => Mode.go(v), modesheet: modeSheet, modereal: () => { sessionStorage.setItem('mode', 'real'); asking = false; $('#main').innerHTML = ''; boot(); },
  modeend: () => Mode.go('real'),
  start: () => begin([]), ...tourAct,
  tab: v => { if (['trips', 'fix', 'save'].includes(v) && ['home', 'set', 'rep'].includes(ui.tab)) ui.from = ui.tab; if (v === 'save') openSave(); ui.tab = v; ui.tg = null; ui.drill = null; ui.allNotes = ui.catAll = false; render(true); },
  month: v => { ui.month = shiftMonth(ui.month, +v); render(); },
  year: v => { ui.year = String(+ui.year + +v); ui.sel = null; render(); },
  selmonth: v => { ui.sel = ui.sel === +v ? null : +v; render(); },
  gomonth: v => { ui.month = v; ui.rep = 'month'; render(true); },
  rep: v => { ui.rep = v; ui.drill = null; render(true); },
  drill: v => { ui.drill = v || null; render(); },
  filt: v => { ui.filt = v; render(); },
  cmpmode: v => { ui.cmpMode = v; ui.cmp = null; render(); }, cmpcat: v => { ui.cmpCat = v || null; render(); },
  sublist: listSheet,
  addin: () => openForm({ type: 'in' }), setupend: () => { STORE.setItem('setup', '0'); render(); }, catall: () => { ui.catAll = true; render(); }, allnotes: () => { ui.allNotes = true; render(); }, lists: () => { ui.lists = !ui.lists; render(); },
  want: () => { ui.tab = 'tx'; ui.filt = 'want'; ui.q = ''; render(true); }, feats: featSheet, featall: featAll, hmclose: hamsterBye,
  fall: () => { form.allCat = true; drawForm(); },
  fmore: () => { ui.more = !ui.more; STORE.setItem('more', ui.more ? 'on' : 'off'); drawForm(); }, fday: v => { $('#fdate').value = addDays(today(), +v); markDay(); limHint(); }, frepmore: () => { form.repMore = true; drawForm(); },
  add: () => openForm(), edit: v => { const x = DB.get(v); if (x.t === 'evtx' && DB.get(x.ev).closed) return toast(T('Öffne das Event zuerst wieder, um etwas zu ändern.')); openForm(x); }, close: closeSheet, yes: () => endAsk(true), no: () => endAsk(false),
  fev: v => { if ((v || null) !== form.ev) { form.ev = v || null; form.type = 'out'; form.ref = form.cat = null; drawForm(); } },
  ftype: v => { if (v !== form.type) { form.type = v; form.ref = form.newSub = null; form.cat = v === 'save' ? saveCat().id : null; drawForm(); } },
  frep: v => { form.rep = v; drawForm(); },
  fdir: v => { if ((v === 'out') !== /^\s*[-−]/.test($('#amt').value)) act.sign(); },
  fcat: v => { form.cat = v || null; form.ref = null; form.newSub = null; drawForm(); },
  fref: v => {
    form.ref = v;
    if (form.type !== 'in' && !form.ev) {
      form.cat = DB.get(v).cat;
      form.newSub = null;
      if (!form.id) { const h = habit(v); if (!form.setPay) showPay(h.pay); if (!form.setNeed) form.need = h.need; }
    }
    drawForm();
  },
  fneed: v => { form.setNeed = true; form.need = form.need === v ? null : v; drawForm(); }, fpay: v => { form.setPay = true; showPay(!form.payMisc && form.pay === v ? null : v); drawForm(); },
  fpaymisc: () => { form.setPay = true; const on = !form.payMisc; showPay(null); form.payMisc = on; drawForm(); }, fpayname: v => { form.payText = v; drawForm(); },
  fnew: () => { form.newSub = form.newSub == null ? '' : null; if (form.newSub != null) form.ref = null; drawForm(); $('#fnewsub')?.focus(); }, fnewkind: v => { form.newKind = v; drawForm(); },
  fnewok: async () => { const s = ownSub(form); if (!s) return err(T('Bitte gib der Unterkategorie einen Namen.')); await DB.write({ put: [s] }); form.ref = s.id; form.newSub = null; drawForm(); },
  adopt: async v => { await DB.write({ put: [{ ...DB.get(v), sug: false }] }); openCat(DB.get(v).cat); },
  /* Die Zifferntastatur des iPhones hat kein Minus, deshalb gibt es dafür eine Taste. */
  sign: () => { const a = $('#amt') || $('#famt'); a.value = /^\s*[-−]/.test(a.value) ? a.value.replace(/^\s*[-−]\s*/, '') : '-' + a.value.trim(); a.id === 'amt' ? (fitAmt(), limHint()) : (markNeg(a), shareHint()); a.focus(); },
  savetx: saveTx,
  deltx: async () => { const x = DB.get(form.id); const f = DB.get(x.fix), u = await change({ del: [x.id], put: f?.auto ? [{ id: `skip-${x.fixm || x.date.slice(0, 7)}-${f.id}`, t: 'skip', ...(x.demo ? { demo: true } : {}) }] : [] }); closeSheet(); render(); undoToast(T('{0} gelöscht', refName(x)), u); },
  chart: v => { ui.chart = v; STORE.setItem('chart', v); render(); },
  moreopen: () => { ui.allOpen = true; render(); },
  fixadd: async v => { const u = await change({ put: [fixTx(openItem(v), ui.month)] }); render(); undoToast(T('Eingetragen'), u); },
  fixall: async () => { const l = openAll(ui.month).filter(f => f.amount != null && !f.auto); if (!await ask(T('Alle eintragen?'), T('{0}. Alles mit dem üblichen Betrag.', l.map(refName).join(', ')), T('{0} Buchungen eintragen', l.length))) return; const u = await change({ put: l.map(f => fixTx(f, ui.month)) }); render(); undoToast(T('Alle eingetragen'), u); },
  fixskip: async v => { const u = await change({ put: [{ id: `skip-${ui.month}-${v}`, t: 'skip', ...(openItem(v).demo ? { demo: true } : {}) }] }); render(); undoToast(T('Für diesen Monat ausgelassen'), u); },
  fixopen: v => { const f = openItem(v), { id, ...x } = fixTx(f, ui.month); if (f.every) x.plan = true; if (f.amount == null) x.date = today(); openForm(x); },
  openfold: () => { ui.openShow = !ui.openShow; render(); },
  gotx: v => { ui.tab = 'tx'; ui.filt = v; ui.q = ''; render(true); },
  freeinfo: () => { ui.freeOpen = !ui.freeOpen; render(); },
  sortmode: v => { sorting = !sorting; TITLE[v] ? manage(v) : openCat(v); },
  move: async (v, el) => {
    const i = DB.get(v), l = siblings(i), a = l.findIndex(x => x.id === v), b = a + +el.dataset.d; if (!l[b]) return;
    [l[a], l[b]] = [l[b], l[a]]; await DB.write({ put: l.map((x, order) => ({ ...x, order })) }); render(); i.t === 'sub' ? openCat(i.cat) : manage(i.t);
    $(`#sheet [data-act=move][data-v="${CSS.escape(v)}"][data-d="${el.dataset.d}"]:not(:disabled)`)?.focus();
  },
  ecol: v => { edit.color = +v; $('#cols').innerHTML = swatches(+v); $('#icos').innerHTML = iconPick(); },
  manage: v => { sorting = false; manage(v); }, opencat: v => { sorting = false; openCat(v); }, editnm: v => editName(DB.get(v)),
  newnm: (v, el) => {
    const n = { id: uid(), t: v, name: '', order: Math.max(-1, ...DB.all(v).map(i => i.order ?? 0)) + 1 };
    if (v === 'sub') Object.assign(n, { cat: el.dataset.cat, kind: DB.get(el.dataset.cat).save ? 'save' : 'var' });
    if (v === 'cat' || v === 'evcat') { const taken = new Set(live(v).map(c => c.color)); n.color = [1, 2, 3, 4, 5, 6, 7, 8].find(c => !taken.has(c)) || 0; }
    editName(n); $('#nm').focus();
  },
  ekind: v => { edit.kind = v; $('#kinds').innerHTML = seg('ekind', v, KINDS); },
  savenm: async () => {
    const name = $('#nm').value.trim(); if (!name) return err(T('Bitte gib einen Namen ein.'));
    const cat = $('#ncat')?.value || edit.cat, moved = cat !== edit.cat;
    const twin = DB.all(edit.t).find(i => i.id !== edit.id && i.cat === cat && i.name.toLowerCase() === name.toLowerCase());
    if (twin && !twin.sug) return err(T('Diesen Namen gibt es schon.'));
    if (twin && !DB.get(edit.id)) { await DB.write({ put: [{ ...twin, kind: edit.kind, sug: false, ...(edit.icon ? { icon: edit.icon } : {}) }] }); return closeSheet(); }
    await DB.write({ del: twin ? [twin.id] : [], put: [{ ...edit, name, ...(edit.t === 'sub' ? { sug: false } : edit.t === 'pay' && !DB.get(edit.id) ? { misc: true } : {}), ...(moved ? { cat, order: Math.max(-1, ...DB.all('sub').filter(s => s.cat === cat).map(s => s.order ?? 0)) + 1 } : {}) }] }); render(); closeSheet();
    if (moved) toast(T('Verschoben nach „{0}“', DB.get(cat).name));
  },
  arch: async () => { await DB.write({ put: [{ ...DB.get(edit.id), arch: !edit.arch }] }); render(); closeSheet(); },
  delnm: async () => { if (!await ask(T('Löschen?'), T('„{0}“ wird entfernt.', edit.name), T('Löschen'), true)) return; await DB.write(edit.t === 'sub' && isDefault(edit) ? { put: [{ ...DB.get(edit.id), sug: true }] } : { del: [edit.id, ...DB.all('sub').filter(s => s.cat === edit.id).map(s => s.id)] }); render(); closeSheet(); },
  goals: goalsSheet, savegoals: saveGoals,
  cleardemo: async () => { if (!await ask(T('Beispieldaten löschen?'), T('Kategorien und deine eigenen Einträge bleiben erhalten.'), T('Löschen'), true)) return; const gone = [...DB.items.values()].filter(i => i.demo || i.id === 'meta-wins'), rest = [...DB.items.values()].filter(i => !i.demo && i.id !== 'meta-wins'); await DB.write({ del: gone.map(i => i.id), put: unusedSubs(rest) }); ui.cmp = null; render(true); toast(T('Bereit für deine eigenen Zahlen')); },
  event: v => { if (!['trips', 'event'].includes(ui.tab)) ui.from = 'home'; ui.tab = 'event'; ui.ev = v; ui.evCat = null; if (!$('#sheet').hidden) closeSheet(); render(true); },
  evcat: v => { ui.evCat = ui.evCat === v ? null : v; render(); },
  newevent: () => { eventSheet(); }, editevent: () => eventSheet(DB.get(ui.ev)), saveevent: saveEvent, delevent: delEvent, closeevent: closeEvent, reopen: reopenEvent, potedit: potSheet, savepot: savePot,
  excel: excelSheet, xlkind: v => { xl.kind = v; drawExcel(); }, xlsave: async () => { if (await shareFile(exportBook(xlPeriod()))) { closeSheet(); toast(T('Excel-Datei erstellt')); } },
  export: exportData, import: () => $('#file').click(),
};
function endAsk(v) { $('#ask').hidden = true; const d = askDone; askDone = null; d?.(v); }
let busy = false;
async function run(el) {
  const name = el.dataset.act, waits = name !== 'yes' && name !== 'no';
  if (waits && busy) return;
  if (waits) busy = true;
  try { await act[name](el.dataset.v, el); } catch (e) { console.error(e); toast(T('Das hat nicht geklappt. Bitte versuche es noch einmal.')); } finally { if (waits) busy = false; }
  celebrate().catch(console.error);
}
document.addEventListener('click', e => {
  if (e.target.id === 'sheet') { backTo = null; return closeSheet(); }
  if (e.target.id === 'ask') return endAsk(false);
  const el = e.target.closest('[data-act]'); if (el && !Tour.blocks(el)) run(el);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('.burst')) return burstBye();
  if (e.key === 'Escape') return $('#ask').hidden ? $('#sheet').hidden || closeSheet() : endAsk(false);
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('svg [data-act]')) { e.preventDefault(); run(e.target); }
});
document.addEventListener('input', e => { if (e.target.id === 'amt') { fitAmt(); limHint(); } if (e.target.id === 'famt') { markNeg(e.target); shareHint(); } if (e.target.id === 'fnewsub') form.newSub = e.target.value; if (e.target.id === 'fpaytext') { form.payText = e.target.value; form.setPay = true; document.querySelectorAll('[data-act=fpayname]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v.toLowerCase() === form.payText.trim().toLowerCase())); } if (e.target.id === 'fwhat') form.what = e.target.value; if (e.target.id === 'q') { ui.q = e.target.value; $('#txmon').hidden = !!ui.q.trim(); $('#txlist').innerHTML = vTxList(); } });
document.addEventListener('change', e => {
  if (e.target.id === 'xlp') { xl[xl.kind] = e.target.value; drawExcel(); }
  if (e.target.id === 'fref') { grabFix(); edit.pay = $('#fxpay')?.value || null; edit.note = $('#fxnote')?.value ?? edit.note; edit.ref = e.target.value || null; $('#fixref').innerHTML = fixRef(); drawFix(); }
  if (['fterm', 'fnotice', 'frenew', 'fnext', 'fspread'].includes(e.target.id)) { grabFix(); if (e.target.id === 'fspread' || e.target.id === 'fnext') shareHint(); else $('#fixend').innerHTML = fixEnd(); }
  if (e.target.id === 'fdate') { limHint(); markDay(); }
  if (e.target.id === 'cheeron') cheer.set(e.target.checked);
  if (e.target.dataset.home) { const c = homeCfg(), k = e.target.dataset.home; c.off = e.target.checked ? c.off.filter(x => x !== k) : [...c.off, k]; saveHome(c).catch(console.error); }
  if (e.target.id === 'fpaytext' || e.target.id === 'fnewsub') return;
  if (e.target.id === 'modeask') Mode.setAsk(e.target.checked);
  if (e.target.id === 'introon') Intro.set(e.target.checked);
  if (e.target.dataset.cmp) { ui.cmp[+e.target.dataset.cmp] = e.target.value; render(); }
  if (e.target.id === 'file' && e.target.files[0]) { importData(e.target.files[0]).catch(() => toast(T('Das Backup konnte nicht geladen werden.'))); e.target.value = ''; }
});
/* Bleibt die App über Nacht offen, zeigt sie beim Zurückkehren den neuen Tag und nach dem Monatswechsel den neuen Monat. */
let seen = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && !asking && seen !== today()) { if (ui.month === seen.slice(0, 7)) ui.month = thisMonth(); seen = today(); bookAuto().then(l => { if ($('#sheet').hidden) render(); if (l.length) toast(autoText(l)); return celebrate(); }).catch(console.error); } });

/* Automatisch Gebuchtes kann ein Ziel erreichen; der Hamster wartet, bis die Start-Animation vorbei ist. */
function greet(n = 0) { if (!$('#intro').hidden && n < 40) return setTimeout(greet, 250, n + 1); DB.dirty = true; celebrate().catch(console.error); }
const boot = () => DB.open().then(async () => {
  if (FILL) await DB.write({ clear: true }); if (!CHOSEN) return render();
  if (MODE === 'demo' && !DB.get('meta-start')) await begin(testItems());
  if (MODE === 'tour' && !DB.get('meta-start')) await begin(tourItems());
  if (BEGIN && !DB.get('meta-start')) await begin([]);
  if (DB.get('meta-start')) { STORE.setItem('begun', '1'); await syncLang(); const put = missingItems([...DB.items.values()]); if (put.length) await DB.write({ put }); const l = await bookAuto(); if (l.length && MODE !== 'tour') toast(autoText(l)); } render(); greet(); }).catch(() => { $('#main').innerHTML = `<div class="empty">${T('Der Speicher auf diesem Gerät ist nicht verfügbar. Bitte schließe die App und öffne sie erneut.')}</div>`; $('#nav').hidden = true; });
asking ? render() : boot();
if ('serviceWorker' in navigator && (location.hostname !== 'localhost' && location.hostname !== '127.0.0.1' || location.search === '?sw')) {
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true; });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const offer = w => toast(T('Neue Version verfügbar – hier tippen'), () => w.postMessage('update'));
    if (reg.waiting && had) offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
  }).catch(e => console.error(e));
}
