'use strict';
/* Verträge, Vorschau, Limits, Startseite, Schlagwörter und Monatsrückblick. Nutzt die Bausteine aus app.js. */
const RHY = { 1: T('jeden Monat'), 2: T('alle 2 Monate'), 3: T('alle 3 Monate'), 6: T('halbjährlich'), 12: T('jährlich') };
const RHYB = { 1: T('Jeden Monat'), 2: T('Alle 2 Monate'), 3: T('Alle 3 Monate'), 6: T('Halbjährlich'), 12: T('Jährlich') };
const NOTE_L = { w2: T('2 Wochen'), w4: T('4 Wochen'), w6: T('6 Wochen'), m1: T('1 Monat'), m2: T('2 Monate'), m3: T('3 Monate'), m6: T('6 Monate') };
const dLong = d => new Date(d + 'T12:00').toLocaleDateString(LOC, { day: 'numeric', month: 'short', year: 'numeric' });
const dNear = d => d.slice(0, 4) === today().slice(0, 4) || d <= addDays(today(), 60) ? dShort(d) : dLong(d);
const catOf = x => x.type === 'in' ? null : DB.get(DB.get(x.ref)?.cat);
const rowTile = x => x.type === 'in' ? tile(iconOf(DB.get(x.ref)), 'var(--accent)') : tile(iconOf(DB.get(x.ref)), colOf(x.t === 'evtx' ? DB.get(x.ref) : catOf(x)));
const fixName = f => f.type === 'out' && f.note || refName(f);

/* ---------- Kommt noch ---------- */
const dateTile = d => { const x = new Date(d + 'T12:00'); return `<span class="dt" aria-label="${dShort(d)}"><b>${x.getDate()}</b>${x.toLocaleDateString(LOC, { month: 'short' }).replace('.', '').slice(0, 3)}</span>`; };
const upAmt = x => `<b class="num${x.type === 'in' && x.amount > 0 ? ' good' : ''}">${x.type === 'in' && x.amount > 0 ? '+' : ''}${m2(x.amount)}</b>`;
const upRow = (x, lead) => `<button class="li" data-act="${x.guess ? 'fixopen' : 'editfix'}" data-v="${esc(x.id)}">${lead}<span class="grow">${esc(fixName(x))}<div class="sub">${esc([x.type === 'in' ? T('Einnahme') : catOf(x)?.name, x.guess ? T('voraussichtlich') : RHY[DB.get(x.id)?.iv || 1]].filter(Boolean).join(' · '))}</div></span>${upAmt(x)}</button>`;
function soonCard() {
  const end = addDays(today(), 30), l = [...upcoming(thisMonth()), ...upcoming(shiftMonth(thisMonth(), 1))].filter(x => !x.guess && x.date <= end); if (!l.length) return '';
  const out = l.reduce((a, x) => a + (typ(x) === 'out' ? x.amount : 0), 0);
  return `<section class="card"><div class="between"><h2>${T('Kommt noch')}</h2><button class="link" data-act="tab" data-v="fix">${T('Verträge ›')}</button></div><div class="sub" style="margin-bottom:4px">${T('{0} Ausgaben in den nächsten 30 Tagen', m0(out))}</div>${l.slice(0, ui.soonAll ? 99 : 4).map(x => upRow(x, dateTile(x.date))).join('')}${l.length > 4 && !ui.soonAll ? `<button class="link" data-act="soonall">${T('{0} weitere anzeigen', l.length - 4)}</button>` : ''}</section>`;
}
/* Blass über den Buchungen, das Nächste steht direkt über „Heute“. */
function upBlock() {
  if (ui.filt === 'want') return '';
  const all = upcoming(ui.month).filter(x => ui.filt === 'all' || typ(x) === ui.filt); if (!all.length) return '';
  const next = ui.month > thisMonth(), l = next || ui.upOpen ? all : all.slice(0, 3), sum = all.reduce((a, x) => a + (x.type === 'in' ? x.amount : -x.amount), 0);
  return `<div class="between day"><span>${T('Kommt noch')}</span><span class="num">${m2(sum)}</span></div><div class="card list pale" style="margin:0">${l.length < all.length ? `<button class="li more" data-act="upopen">${T('{0} weitere anzeigen', all.length - l.length)}</button>` : ''}${[...l].reverse().map(x => upRow(x, dateTile(x.date))).join('')}</div>${next ? '' : `<div class="nowline"><span>${T('Heute')}</span></div>`}`;
}

/* ---------- Limits ---------- */
const limState = (ist, goal) => ist > goal ? 'bad' : ist >= goal * .8 ? 'near' : 'ok';
const limText = left => T(left >= 0 ? '{0} übrig' : '{0} drüber', e0(Math.abs(left)));
const limPill = g => `<span class="pill ${limState(g.ist, g.goal)}">${limText(g.goal - g.ist)}</span>`;
function limitCard(m) {
  const l = goalRows(m).filter(g => g.cat); if (!l.length) return '';
  return `<section class="card"><div class="between"><h2>${T('Deine Limits')}</h2><button class="link" data-act="goals">${T('Anpassen')}</button></div>${l.map(g => `<button class="li" data-act="sublist" data-v="${esc(g.cat.id)}">${tile(iconOf(g.cat), colOf(g.cat))}<span class="grow"><span class="between"><span class="cut">${esc(g.name)}</span>${limPill(g)}</span><div class="bar"><i class="${limState(g.ist, g.goal)}" style="width:${Math.min(100, Math.max(0, g.ist / Math.max(1, g.goal) * 100))}%"></i></div><div class="sub">${T('{0} von {1}', m0(g.ist), e0(g.goal))}</div></span></button>`).join('')}</section>`;
}
/* Beim Eintragen: was vom Limit übrig ist und was nach dieser Buchung bleibt */
function limHint() {
  const box = $('#flim'); if (!box) return;
  const f = form, m = ($('#fdate')?.value || '').slice(0, 7), lim = !f.ev && f.type === 'out' && f.cat && m.length === 7 ? limitOf(f.cat, m) : null;
  if (lim == null) { box.innerHTML = ''; return; }
  const old = f.id && DB.get(f.id), was = old && old.t === 'tx' && old.date.startsWith(m) && DB.get(old.ref)?.cat === f.cat ? old.amount : 0;
  const used = (stats(m).cat[f.cat] || 0) - was, a = parseMoney($('#amt').value) || 0, left = lim - used - a, st = limState(used + a, lim), w = v => Math.min(100, Math.max(0, v / Math.max(1, lim) * 100));
  box.innerHTML = `<div class="limbox"><div class="between"><span class="sub">${a ? T('Limit nach dieser Buchung') : T('Dein Limit')}</span><span class="pill ${st}">${limText(left)}</span></div><div class="bar two"><i class="base" style="width:${w(used)}%"></i><i class="${st}" style="width:${Math.max(0, w(used + a) - w(used))}%"></i></div></div>`;
}

/* ---------- Verträge ---------- */
const NOTICE_TXT = t => t.over ? T('beendet') : !t.by ? T('endet am {0}', dNear(t.end)) : t.rolling ? T('monatlich kündbar') : T('kündbar bis {0}', dNear(t.by));
function fixRow(f) {
  const t = termOf(f), n = !t?.over && nextDue(f), iv = f.iv || 1, soon = t?.by && !t.rolling && !t.over && t.by <= addDays(today(), 30);
  const info = [f.type === 'out' && f.note ? refName(f) : '', RHY[iv], n && T('nächste {0}', dNear(n))].filter(Boolean).join(' · ');
  return `<button class="li${t?.over ? ' pale' : ''}" data-act="editfix" data-v="${esc(f.id)}">${rowTile(f)}<span class="grow">${esc(fixName(f))}<div class="sub">${esc(info)}</div>${t ? `<span class="pill ${soon ? 'near' : 'off'}">${NOTICE_TXT(t)}</span>` : ''}</span><span class="amt"><b class="num">${m2(f.amount)}</b>${iv > 1 ? `<div class="sub num">${T('{0} / Monat', m2(Math.round(perMonth(f))))}</div>` : ''}</span></button>`;
}
function vFix() {
  const all = contracts(), over = all.filter(f => ended(f, today())), live = all.filter(f => !over.includes(f)).sort((a, b) => perMonth(b) - perMonth(a));
  const save = live.filter(f => f.type === 'out' && DB.get(f.ref).kind === 'save'), inn = live.filter(f => f.type === 'in'), out = live.filter(f => f.type === 'out' && !save.includes(f));
  const sum = l => l.reduce((a, f) => a + perMonth(f), 0), found = learned(thisMonth(), true).filter(f => f.amount != null);
  const box = (title, l) => l.length ? `<section class="card"><div class="between"><h2>${title}</h2><span class="sub num">${T('{0} / Monat', m0(sum(l)))}</span></div>${l.map(fixRow).join('')}</section>` : '';
  return `${backLink()}<h1>${T('Verträge & Abos')}</h1>
    <section class="card hero"><div>${T('Feste Kosten im Monat')}</div><div class="big">${m0(sum(out))}</div><div class="pair"><div>${T('Im Jahr')}<b>${m0(sum(out) * 12)}</b></div><div>${T('Laufend')}<b>${out.length}</b></div></div></section>${cancelCards(60)}
    ${live.length ? '' : `<section class="card"><div class="empty">${T('Trage hier ein, was regelmäßig kommt: Miete, Handy, Streaming, Versicherungen. Die App bucht es am richtigen Tag selbst.')}</div></section>`}${box(T('Verträge & Fixkosten'), out)}
    ${found.length ? `<section class="card"><h2>${T('Erkannt')}</h2><div class="sub">${T('Das hast du zuletzt regelmäßig eingetragen.')}</div>${found.map(f => `<div class="li">${rowTile(f)}<span class="grow">${esc(refName(f))}<div class="sub">${e2(f.amount)} · ${RHY[f.every]}</div></span><button class="btn alt small" data-act="takefix" data-v="${esc(f.id)}">${T('Übernehmen')}</button></div>`).join('')}</section>` : ''}
    ${box(T('Sparen'), save)}${box(T('Einnahmen'), inn)}${over.length ? `<section class="card"><h2>${T('Beendet')}</h2>${over.map(fixRow).join('')}</section>` : ''}
    <button class="btn" data-act="newfix">${T('Vertrag oder Abo hinzufügen')}</button>`;
}
const cancelCards = days => toCancel(days).map(({ f, by }) => `<section class="card note"><div class="row">${tile('bell', 'var(--st-near)')}<span class="grow"><b>${T('{0}: kündbar bis {1}', esc(fixName(f)), dNear(by))}</b><div class="sub">${f.renew === 12 ? T('Sonst verlängert sich der Vertrag um ein Jahr.') : T('Danach verlängert er sich jeweils um einen Monat.')}</div></span></div><div class="duo"><button class="btn alt small" data-act="keepfix" data-v="${esc(f.id)}">${T('Behalten')}</button><button class="btn small" data-act="cancelfix" data-v="${esc(f.id)}">${T('Ist gekündigt')}</button></div></section>`).join('');

const tog = (id, on) => `<input type="checkbox" class="tog" id="${id}" ${on ? 'checked' : ''}>`;
const opts = (l, cur) => l.map(([v, t]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`).join('');
const isPotFix = () => !!DB.get(edit.ref)?.pot, isCost = () => edit.type === 'out' && !isPotFix() && DB.get(edit.ref)?.kind !== 'save';
function fixTime() {
  const iv = edit.iv || 1;
  return `${isPotFix() ? '' : `<span class="lab">${T('Wie oft?')}</span><div class="chips">${IVS.map(n => chip('fixiv', n, RHYB[n], n === iv)).join('')}</div>`}
    ${iv === 1 ? `<label class="lab" for="fday">${T('Tag im Monat')}${REQ}</label><input class="field" id="fday" inputmode="numeric" value="${esc(edit.day ?? '')}">` : `<label class="lab" for="fnext">${T('Nächste Zahlung')}${REQ}</label><input class="field" type="date" id="fnext" value="${esc(edit.next || '')}">`}
    ${iv > 1 && isCost() ? `<label class="set"><span class="grow"><b>${T('Auf die Monate verteilen')}</b><div class="sub" id="fshare"></div></span>${tog('fspread', edit.spread)}</label>` : ''}`;
}
function fixEnd() {
  if (!isCost()) return '';
  const t = edit.term && termOf(edit);
  return `<div class="own"><label class="lab" for="fterm">${T('Vertrag läuft bis')}</label><input class="field" type="date" id="fterm" value="${esc(edit.term || '')}">${edit.term ? `<label class="lab" for="fnotice">${T('Kündigungsfrist')}</label><select class="field" id="fnotice">${opts([['', T('Keine')], ...NOTICE.map(k => [k, NOTE_L[k]])], edit.notice || '')}</select><label class="lab" for="frenew">${T('Danach')}</label><select class="field" id="frenew">${opts([[12, T('verlängert sich um 1 Jahr')], [1, T('verlängert sich um 1 Monat')], [0, T('endet automatisch')]], edit.renew || 0)}</select><p class="sub">${t.by ? t.rolling ? T('Inzwischen monatlich kündbar.') : T('Du kannst bis zum {0} kündigen. Die App erinnert dich 30 Tage vorher auf der Startseite.', dLong(t.by)) : T('Nach dem {0} trägt die App nichts mehr ein.', dLong(t.end))}</p>` : `<p class="sub">${T('Mit Enddatum erinnert dich die App rechtzeitig ans Kündigen.')}</p>`}</div>`;
}
function shareHint() {
  const el = $('#fshare'); if (!el) return;
  const a = parseMoney($('#famt').value), next = $('#fnext').value;
  if (!a || !next || !$('#fspread').checked) { el.textContent = T('„Noch frei“ legt jeden Monat einen Teil zurück, statt auf einmal alles abzuziehen.'); return; }
  const m = next.slice(0, 7), f = { ...edit, amount: a, day: +next.slice(8), anchor: m, from: m > thisMonth() ? m : thisMonth(), spread: true, sf: edit.sf || thisMonth(), term: null }, now = shareOf(f, thisMonth()), later = Math.round(perMonth(f));
  el.textContent = now === later ? T('{0} im Monat werden eingeplant.', e2(later)) : T('Bis zur nächsten Zahlung {0} im Monat, danach {1}.', e2(now), e2(later));
}
/* Übernimmt Eingaben in edit, bevor ein Teil des Formulars neu gezeichnet wird */
function grabFix() {
  const v = s => $(s)?.value, n = v('#fnext');
  if (n != null) { edit.next = n; if (n) edit.day = +n.slice(8); } else if (v('#fday') != null) edit.day = v('#fday');
  if ($('#fspread')) edit.spread = $('#fspread').checked;
  if ($('#fterm')) { const t = $('#fterm').value; if (t && !edit.term) { edit.renew ??= 12; edit.notice ??= 'm1'; } edit.term = /^2\d{3}-/.test(t) ? t : null; }
  if ($('#fnotice')) edit.notice = $('#fnotice').value || null; if ($('#frenew')) edit.renew = +$('#frenew').value;
}
const drawFix = () => { $('#fixtime').innerHTML = fixTime(); $('#fixend').innerHTML = fixEnd(); shareHint(); };
function editFix(f) {
  edit = { ...f, type: f.type === 'save' ? 'save' : typ(f) }; const sv = edit.type === 'save', isNew = !DB.get(f.id);
  edit.next = nextDue(f) || dayIn(f.from > thisMonth() ? f.from : thisMonth(), +f.day || 1);
  sheet(isNew ? sv ? T('Neue Sparrate') : T('Vertrag oder Abo') : fixName(f), `<div id="fixref">${fixRef()}</div><label class="lab" for="famt">${T('Betrag in Euro')}${REQ}</label><div class="row">${SIGN}<input class="field${f.amount < 0 ? ' neg' : ''}" id="famt" inputmode="decimal" autocomplete="off" value="${inp(f.amount)}"></div>
    <div id="fixtime"></div><div id="fixend"></div>${isNew ? '' : `<p class="sub">${T('Änderungen gelten ab der nächsten Buchung. Schon Eingetragenes bleibt, wie es ist.')}</p>`}${NOTE}<div class="err" role="alert"></div><button class="btn" data-act="savefix">${T('Speichern')}</button>${isNew ? '' : `<button class="btn del" data-act="delfix">${T('Nicht mehr eintragen')}</button>`}`, null, 'savefix');
  drawFix();
}
async function saveFix() {
  grabFix();
  const a = parseMoney($('#famt').value), ref = $('#fref').value, old = DB.get(edit.id), inn = edit.type === 'in', iv = DB.get(ref)?.pot ? 1 : edit.iv || 1;
  if (!ref) return err(T('Bitte wähle, wofür die Buchung ist.'));
  const what = inn && DB.get(ref).other ? $('#fxwhat').value.trim() : ''; if (inn && DB.get(ref).other && !what) return err(T('Bitte trage ein, was genau es für eine Einnahme ist.'));
  if (!a) return err(T('Bitte gib einen Betrag ein.'));
  const d = iv === 1 ? +$('#fday').value : +(edit.next || '').slice(8);
  if (iv > 1 && !/^2\d{3}-\d\d-\d\d$/.test(edit.next || '')) return err(T('Bitte wähle, wann die nächste Zahlung kommt.'));
  if (!(Number.isInteger(d) && d >= 1 && d <= 31)) return err(T('Der Tag muss zwischen 1 und 31 liegen.'));
  const f = { id: edit.id, t: 'fix', type: inn ? 'in' : 'out', ref, amount: a, day: d, pay: inn ? null : $('#fxpay') ? $('#fxpay').value || null : edit.pay || null, from: edit.from, auto: true }, note = inn ? edit.note : $('#fxnote').value.trim();
  if (what) f.what = what; if (note) f.note = note; if (old && old.ref === ref && old.need !== undefined) f.need = old.need;
  if (iv > 1) {
    let m = edit.next.slice(0, 7); while (m < thisMonth()) m = shiftMonth(m, iv);
    const same = old && (old.iv || 1) === iv && nextDue(old)?.slice(0, 7) === m;
    Object.assign(f, { iv, anchor: same ? old.anchor || old.from : m, from: same ? old.from : m });
    if (edit.spread && !inn && DB.get(ref).kind !== 'save') Object.assign(f, { spread: true, sf: old?.spread && old.sf || thisMonth() });
  } else if (old && (old.iv || 1) > 1) f.from = thisMonth();
  if (edit.term && !inn && DB.get(ref).kind !== 'save') Object.assign(f, { term: edit.term, notice: edit.notice || null, renew: edit.renew || 0, ...(old?.kept && old.term === edit.term ? { kept: old.kept } : {}) });
  await DB.write({ put: [...(DB.get(ref).sug ? [{ ...DB.get(ref), sug: false }] : []), f] });
  const l = await bookAuto(); render(); closeSheet(); toast(l.length ? autoText(l) : T('Gespeichert'));
}

/* ---------- Schnell eintragen und Schlagwörter ---------- */
function quickRow() {
  if (form.id || form.fix || form.plan || form.ev || form.type !== 'out' || form.cat || form.ref || ui.month !== thisMonth()) return '';
  const l = quick(); if (!l.length) return '';
  return `<span class="lab" style="margin-top:0">${T('Mit einem Tipp eintragen')}</span><div class="qks">${l.map(x => `<button class="qk" data-act="quick" data-v="${esc(x.id)}">${rowTile(x)}<span><span class="cut">${esc(x.note || refName(x))}</span><b class="num">${m2(x.amount)}</b></span></button>`).join('')}</div>`;
}
function tagHtml() {
  const f = form, l = [...new Set([...f.tags, ...allTags()])].slice(0, Math.max(8, f.tags.length));
  return `<span class="lab">${T('Schlagwörter')}</span><div class="chips">${l.map(t => chip('ftag', t, '# ' + t, f.tags.includes(t))).join('')}${f.newTag == null ? `<button class="chip dash" data-act="ftagnew">${T('+ Neu')}</button>` : ''}</div>${f.newTag == null ? '' : `<div class="own"><label class="lab" for="ftagtext">${T('Neues Schlagwort')}</label><div class="row"><input class="field" id="ftagtext" maxlength="24" autocomplete="off" placeholder="${T('z. B. Umzug')}" value="${esc(f.newTag)}"><button class="btn small" data-act="ftagok">${T('Hinzufügen')}</button></div></div>`}`;
}
/* Gleiche Wörter in anderer Schreibweise gelten als dasselbe Schlagwort. */
function takeTag(name) { const n = (name || '').trim().replace(/^#\s*/, ''); if (!n) return false; const t = allTags().find(x => x.toLowerCase() === n.toLowerCase()) || n; if (!form.tags.some(x => x.toLowerCase() === t.toLowerCase())) form.tags.push(t); form.newTag = null; return true; }
const tagChips = () => allTags().map(t => chip('tag', t, '# ' + t, t === ui.tag)).join('');
function tagSheet(t) {
  edit = { tag: t }; const n = DB.all('tx').filter(x => x.tags?.includes(t)).length;
  sheet(T('Schlagwort'), `<label class="lab" for="tgn">${T('Name')}${REQ}</label><input class="field" id="tgn" maxlength="24" autocomplete="off" value="${esc(t)}"><p class="sub">${T(n === 1 ? 'Steht an 1 Buchung.' : 'Steht an {0} Buchungen.', n)}</p><div class="err" role="alert"></div><button class="btn" data-act="savetag">${T('Speichern')}</button><button class="btn del" data-act="deltag">${T('Schlagwort entfernen')}</button>`);
}
const retag = (from, to) => DB.all('tx').filter(x => x.tags?.includes(from)).map(x => { const tags = [...new Set(x.tags.flatMap(t => t === from ? to ? [to] : [] : [t]))], { tags: _, ...r } = x; return tags.length ? { ...r, tags } : r; });

/* ---------- Startseite ---------- */
const HOME = {
  free: [T('Noch frei bis Monatsende'), m => m === thisMonth() ? freeCard() : ''], limits: [T('Deine Limits'), limitCard], soon: [T('Kommt noch'), m => m === thisMonth() ? soonCard() : ''], open: [T('Noch einzutragen'), m => openCard(m)],
  chart: [T('Wohin dein Geld geht'), m => breakdown(m)], pot: [T('Urlaubskasse'), m => potCard(m)], treat: [T('Dein Sparpotenzial'), m => treatCard(m)], goals: [T('Ziele'), m => goalCard(m)],
};
function homeCfg() { const h = DB.get('meta-home') || {}, ok = l => (Array.isArray(l) ? l : []).filter(k => Object.hasOwn(HOME, k)), o = [...new Set(ok(h.order))]; return { order: [...o, ...Object.keys(HOME).filter(k => !o.includes(k))], off: ok(h.off) }; }
function homeSheet() {
  const { order, off } = homeCfg();
  sheet(T('Startseite anpassen'), `<p class="sub">${T('Schalte Karten aus, die du nicht brauchst, und bring die wichtigsten nach oben.')}</p><div class="card list">${order.map((k, i) => `<div class="li"><span class="grow${off.includes(k) ? ' dim' : ''}">${HOME[k][0]}</span><button class="ib mv" data-act="homemove" data-v="${k}" data-d="-1" aria-label="${T('{0} nach oben', HOME[k][0])}" ${i ? '' : 'disabled'}>↑</button><button class="ib mv" data-act="homemove" data-v="${k}" data-d="1" aria-label="${T('{0} nach unten', HOME[k][0])}" ${i < order.length - 1 ? '' : 'disabled'}>↓</button><input type="checkbox" class="tog" data-home="${k}" aria-label="${HOME[k][0]}" ${off.includes(k) ? '' : 'checked'}></div>`).join('')}</div><button class="btn alt" data-act="homereset">${T('Zurücksetzen')}</button>`);
}
const saveHome = async c => { await DB.write({ put: [{ id: 'meta-home', t: 'meta', ...c }] }); render(); homeSheet(); };
const treatCard = m => { const s = stats(m); return s.want || s.need ? `<section class="card"><h2>${T('Dein Sparpotenzial')}</h2><div class="sub">${T('Was war notwendig, und was hast du dir bewusst gegönnt?')}</div><div class="stat" style="margin-top:12px;grid-template-columns:1fr 1fr"><div>${T('Notwendig')}<b>${m0(s.need)}</b></div><div>${T('Gegönnt')}<b>${m0(s.want)}</b></div></div></section>` : ''; };
/* Limits haben eine eigene Karte; ist sie ausgeblendet, stehen sie wieder bei den Zielen. */
function goalCard(m) {
  const any = goalRows(m).length, goals = goalList(m, homeCfg().off.includes('limits')); if (any && !goals) return '';
  return `<section class="card"><div class="between"><h2>${T('Ziele')}</h2><button class="link" data-act="goals">${goals ? T('Bearbeiten') : T('Festlegen')}</button></div>${goals || `<div class="sub">${T('Lege fest, wie viel du sparen und höchstens ausgeben möchtest.')}</div>`}</section>`;
}

/* ---------- Monatsrückblick ---------- */
const reviewMonth = () => { const m = shiftMonth(thisMonth(), -1); return stats(m).n && !(DB.get('meta-review')?.month >= m) ? m : null; };
const reviewCard = m => `<button class="card revcard" data-act="review" data-v="${m}"><img src="hamster-${stats(m).left > 0 ? 'satt' : 'muenze'}.jpg" alt=""><span class="grow"><b>${T('Dein {0} ist fertig', mDate(m).toLocaleDateString(LOC, { month: 'long' }))}</b><span class="sub">${T('Schau dir deinen Rückblick an.')}</span></span><span class="chev">›</span></button>`;
function reviewSheet(m) {
  const s = stats(m), p = shiftMonth(m, -1), o = stats(p), name = mDate(m).toLocaleDateString(LOC, { month: 'long' }), good = s.left > 0;
  const cats = expCats().map(c => ({ c, now: s.cat[c.id] || 0, old: o.cat[c.id] || 0 })), top = [...cats].sort((a, b) => b.now - a.now)[0], ch = o.n && [...cats].sort((a, b) => Math.abs(b.now - b.old) - Math.abs(a.now - a.old))[0];
  const goals = goalRows(m), hit = goals.filter(g => ['star', 'ok'].includes(g.st)).length, days = +dayIn(m, 31).slice(8), spent = new Set(DB.all('tx').filter(x => x.type === 'out' && !x.auto && x.amount > 0 && x.date.startsWith(m)).map(x => x.date)).size, d = ch && ch.now - ch.old;
  const box = (g, col, l, v, t) => `<div class="rv">${tile(g, col)}<div class="sub">${l}</div><b>${v}</b><div class="sub">${t}</div></div>`;
  sheet(T('Rückblick'), `<div class="rev"><img src="hamster-${good ? 'satt' : 'muenze'}.jpg" alt=""><div class="revtop"><div class="sub">${mName(m)}</div><h1>${good ? T('Gut gehamstert!') : T('Neuer Monat, neue Vorräte')}</h1><div class="big">${m0(s.left)}</div><div class="sub">${T('Überschuss im {0}', name)}</div></div></div>
    <div class="rvs">${box('coins', 'var(--accent)', T('Gespart'), m0(s.save), rate(s) ? T('{0} % deiner Einnahmen', rate(s)) : T('ohne Urlaubskasse'))}
    ${goals.length ? box('star', 'var(--c2)', T('Ziele und Limits'), T('{0} von {1}', hit, goals.length), hit === goals.length ? T('alles geschafft') : T('eingehalten')) : ''}
    ${d ? box(iconOf(ch.c), colOf(ch.c), T('Größte Veränderung'), `<span class="${d > 0 ? 'bad' : 'good'}">${d > 0 ? '▲ +' : '▼ '}${e0(d)}</span>`, T('{0} gegenüber {1}', esc(ch.c.name), mDate(p).toLocaleDateString(LOC, { month: 'long' }))) : ''}
    ${top?.now > 0 ? box(iconOf(top.c), colOf(top.c), T('Größter Bereich'), m0(top.now), esc(top.c.name)) : ''}
    ${box('leaf', 'var(--c1)', T('Tage ohne Einkauf'), days - spent, T('von {0} Tagen', days))}
    ${s.want ? box('heart', 'var(--c3)', T('Bewusst gegönnt'), m0(s.want), T('und das ist gut so')) : ''}</div><button class="btn" data-act="reviewdone" data-v="${m}">${T('Weiter hamstern')}</button>`);
}

/* ---------- Sparen ---------- */
const openSave = () => { ui.saveMonth = ui.month > thisMonth() ? thisMonth() : ui.tab === 'rep' && ui.rep === 'year' ? (ui.year === thisMonth().slice(0, 4) ? thisMonth() : ui.year + '-12') : ui.month; ui.saveYear = ui.saveMonth.slice(0, 4); };
function vSave() {
  if (!ui.saveMonth) openSave();
  const m = ui.saveMonth, y = ui.saveYear, cur = +m.slice(0, 4), s = stats(m), Y = stats(y), all = stats(''), goal = goalFor(m)?.save, pct = rate(s), pot = potSub();
  const ms = [...Array(12)].map((_, i) => `${y}-${pad(i + 1)}`), v = ms.map(k => stats(k).save), max = Math.max(1, ...v), H = 116, n = y === today().slice(0, 4) ? +today().slice(5, 7) : 12;
  const bars = v.map((c, i) => { const h = Math.max(0, c / max * H), r = Math.min(5, h), on = ms[i] === m, x = i * 28; return `${on ? `<rect class="sel" x="${x}" y="0" width="28" height="140" rx="6"/>` : ''}${h >= 1 ? `<path fill="var(--accent)" opacity="${on ? 1 : .55}" d="M${x + 6} ${H + 5}v${-(h - r)}q0 ${-r} ${r} ${-r}h${16 - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>` : `<path d="M${x + 9} ${H + 2}h10" stroke="var(--on)" stroke-width="2" stroke-linecap="round"/>`}<text x="${x + 14}" y="135">${'JFMAMJJASOND'[i]}</text><rect class="hit" x="${x}" y="0" width="28" height="140" data-act="savemonth" data-v="${ms[i]}" role="button" tabindex="0" aria-label="${mName(ms[i])}: ${e0(c)}"/>`; }).join('');
  const parts = subsOf(saveCat().id).filter(x => !x.pot && Y.sub[x.id]).map(x => ({ x, val: Y.sub[x.id] })).sort((a, b) => b.val - a.val), top = Math.max(1, ...parts.map(p => p.val));
  const rates = contracts().filter(f => typ(f) === 'save' && f.ref !== pot?.id && !ended(f, today())).sort((a, b) => perMonth(b) - perMonth(a)), first = firstMonth().slice(0, 4);
  return `${backLink()}<h1>${T('Sparen')}</h1>
    <section class="card hero"><div>${T('Gespart im {0}', mName(m))}</div><div class="big">${m0(s.save)}</div>${pct ? `<div class="sub">${T('{0} % deiner Einnahmen', pct)}</div>` : ''}${goal ? `<div class="bar" style="margin-top:14px"><i class="ok" style="width:${Math.min(100, Math.max(0, s.save / goal * 100))}%"></i></div><div class="sub">${s.save >= goal ? T('Sparziel von {0} erreicht', e0(goal)) : T('Noch {0} bis zum Sparziel von {1}', e0(goal - s.save), e0(goal))}</div>` : ''}
      <div class="pair three"><div>${cur}<b>${m0(stats(String(cur)).save)}</b></div><div>${cur - 1}<b>${m0(stats(String(cur - 1)).save)}</b></div><div>${T('Insgesamt')}<b>${m0(all.save)}</b></div></div></section>
    <div class="duo" style="margin:0 0 14px"><button class="btn" data-act="addsave">${T('Einmalig sparen')}</button><button class="btn alt" data-act="newrate">${T('Sparrate anlegen')}</button></div>
    <section class="card"><div class="between"><button class="ib" data-act="saveyear" data-v="-1" aria-label="${T('Voriges Jahr')}" ${y <= first ? 'disabled' : ''}>‹</button><h2>${y}</h2><button class="ib" data-act="saveyear" data-v="1" aria-label="${T('Nächstes Jahr')}" ${y >= today().slice(0, 4) ? 'disabled' : ''}>›</button></div>
      <svg class="months" viewBox="0 0 336 140" role="group" aria-label="${T('Gespart je Monat')}"><path d="M0 ${H + 5}H336" stroke="var(--line)"/>${bars}</svg>
      <div class="between sub"><span>${T('Im Jahr {0}', `<b class="num">${m0(Y.save)}</b>`)}</span><span>${T('im Schnitt {0} pro Monat', `<b class="num">${m0(Y.save / n)}</b>`)}</span></div></section>
    ${parts.length ? `<section class="card"><h2>${T('Wohin du {0} gespart hast', y)}</h2>${parts.map(({ x, val }) => `<button class="li" data-act="sublist" data-v="${esc(x.id)}">${tile(iconOf(x), 'var(--accent)')}<span class="grow">${esc(x.name)}<div class="bar"><i class="ok" style="width:${Math.max(0, val / top * 100)}%"></i></div></span><b class="num">${m0(val)}</b><span class="chev">›</span></button>`).join('')}</section>` : ''}
    ${rates.length ? `<section class="card"><div class="between"><h2>${T('Deine Sparraten')}</h2><span class="sub num">${T('{0} / Monat', m0(rates.reduce((a, f) => a + perMonth(f), 0)))}</span></div>${rates.map(fixRow).join('')}</section>` : ''}
    <section class="card"><div class="between"><h2>${T('Für Urlaub zurückgelegt')}</h2><button class="link" data-act="tab" data-v="trips">${T('Öffnen ›')}</button></div><div class="stat" style="grid-template-columns:1fr 1fr;margin:8px 0"><div>${T('Im Jahr {0}', y)}<b>${m0(Y.pot)}</b></div><div>${T('Jetzt in der Kasse')}<b>${m0(potBalance())}</b></div></div><p class="sub">${T('Zählt nicht zum Gesparten, weil du es später ausgibst.')}</p></section>`;
}

const planAct = {
  savemonth: v => { if (v > thisMonth()) return; ui.saveMonth = v; render(); }, saveyear: v => { ui.saveYear = String(+ui.saveYear + +v); render(); },
  addsave: () => openForm({ type: 'save', plan: true, date: today() }), newrate: () => editFix({ id: uid(), t: 'fix', type: 'save', ref: null, amount: null, day: 1, pay: null, from: thisMonth() }),
  soonall: () => { ui.soonAll = true; render(); }, upopen: () => { ui.upOpen = true; render(); },
  editfix: v => editFix(DB.get(v)), newfix: () => editFix({ id: uid(), t: 'fix', type: 'out', ref: null, amount: null, day: +today().slice(8), pay: null, from: thisMonth() }),
  takefix: v => { const f = learned(thisMonth(), true).find(x => x.id === v), iv = f.every; let m = f.last; while (m < thisMonth()) m = shiftMonth(m, iv); editFix({ id: uid(), t: 'fix', type: 'out', ref: f.ref, amount: f.amount, day: f.day, pay: f.pay, from: iv > 1 ? m : thisMonth(), ...(iv > 1 ? { iv, anchor: m } : {}) }); },
  fixiv: v => { grabFix(); edit.iv = +v; if (+v > 1 && !edit.next) edit.next = today(); drawFix(); },
  fixtype: v => { grabFix(); edit.type = v; edit.ref = null; $('#fixref').innerHTML = fixRef(); drawFix(); },
  savefix: saveFix,
  delfix: async () => { const u = await change({ put: [mute(edit.ref)], del: [edit.id] }); closeSheet(); render(); undoToast(T('Wird nicht mehr eingetragen'), u); },
  keepfix: async v => { const f = DB.get(v), u = await change({ put: [{ ...f, kept: termOf(f).by }] }); render(); undoToast(T('Alles klar, der Vertrag läuft weiter'), u); },
  cancelfix: async v => { const f = DB.get(v), end = termOf(f).end, u = await change({ put: [{ ...f, term: end, renew: 0 }] }); render(); undoToast(T('Wird bis {0} gebucht, danach nicht mehr', dLong(end)), u); },
  quick: async v => { const { id, demo, date, tags, at, ...x } = DB.get(v), u = await change({ put: [{ ...x, id: uid(), date: today(), at: Date.now() }] }); closeSheet(); render(); undoToast(T('{0} eingetragen: {1}', x.note || refName(x), e2(x.amount)), u); },
  again: () => { const { id, demo, at, fix, fixm, auto, tags, ...x } = DB.get(form.id); ui.month = thisMonth(); openForm({ ...x, date: today(), plan: true }); render(); },
  ftag: v => { form.tags = form.tags.includes(v) ? form.tags.filter(t => t !== v) : [...form.tags, v]; $('#ftags').innerHTML = tagHtml(); },
  ftagnew: () => { form.newTag = ''; $('#ftags').innerHTML = tagHtml(); $('#ftagtext').focus(); }, ftagok: () => { if (!takeTag(form.newTag)) form.newTag = null; $('#ftags').innerHTML = tagHtml(); },
  tag: v => { ui.tag = ui.tag === v ? null : v; render(); }, edittag: () => tagSheet(ui.tag),
  savetag: async () => { const n = $('#tgn').value.trim(); if (!n) return err(T('Bitte gib einen Namen ein.')); const t = allTags().find(x => x !== edit.tag && x.toLowerCase() === n.toLowerCase()) || n; await DB.write({ put: retag(edit.tag, t) }); ui.tag = t; closeSheet(); render(); },
  deltag: async () => { const u = await change({ put: retag(edit.tag, null) }); ui.tag = null; closeSheet(); render(); undoToast(T('Schlagwort entfernt, die Buchungen bleiben'), u); },
  hide: () => { HIDE = !HIDE; localStorage.setItem('hide', HIDE ? 'on' : 'off'); render(); },
  homecfg: homeSheet, homereset: async () => { await DB.write({ del: ['meta-home'] }); render(); homeSheet(); },
  homemove: async (v, el) => { const c = homeCfg(), a = c.order.indexOf(v), b = a + +el.dataset.d; if (!c.order[b]) return; [c.order[a], c.order[b]] = [c.order[b], c.order[a]]; await saveHome(c); $(`#sheet [data-act=homemove][data-v="${v}"][data-d="${el.dataset.d}"]:not(:disabled)`)?.focus(); },
  review: reviewSheet, reviewdone: async v => { if (!(DB.get('meta-review')?.month >= v)) await DB.write({ put: [{ id: 'meta-review', t: 'meta', month: v }] }); closeSheet(); render(); },
  eicon: v => { edit.icon = v; $('#icos').innerHTML = iconPick(); },
};
/* Symbolauswahl in der Farbe der Kategorie */
const editColor = () => edit.color != null ? `var(--c${edit.color})` : edit.t === 'sub' ? colOf(DB.get(edit.cat)) : 'var(--accent)';
const iconPick = () => { const cur = iconOf(edit); return `<div class="icos" style="--k:${editColor()}">${PICK.map(g => `<button data-act="eicon" data-v="${g}" aria-label="${T('Symbol {0}', g)}" aria-pressed="${g === cur}">${glyph(g)}</button>`).join('')}</div>`; };
