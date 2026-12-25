'use strict';
/* Excel-Export: schreibt eine echte .xlsx-Datei (ZIP mit XML) ganz ohne Zusatzbibliothek, alles auf dem Gerät. */
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = 0xFFFFFFFF; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = [], now = new Date();
  const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = (now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate();
  const le = (...f) => { const b = new Uint8Array(f.reduce((a, [, n]) => a + n, 0)), v = new DataView(b.buffer); let o = 0; for (const [x, n] of f) { n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += n; } return b; };
  let off = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text);
    const info = [[20, 2], [0x0800, 2], [0, 2], [time, 2], [date, 2], [crc32(d), 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
    const head = le([0x04034b50, 4], ...info);
    parts.push(head, n, d);
    dir.push(le([0x02014b50, 4], [20, 2], ...info, [0, 2], [0, 2], [0, 2], [0, 4], [off, 4]), n);
    off += head.length + n.length + d.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0);
  return new Blob([...parts, ...dir, le([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [off, 4], [0, 2])], { type: XLSX_TYPE });
}
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const xml = s => String(s ?? '').replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const colName = i => (i >= 26 ? colName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);

/* Zellen: Text, {eur: Cent}, {day: 'JJJJ-MM-TT'}, {sum: 'B2:B5', eur}; st = Formatvorlage */
const XST = { head: 1, eur: 2, day: 3, bold: 4, sum: 5, title: 6, grey: 7, headR: 8 };
function cell(c, ref) {
  if (c == null || c === '') return '';
  if (typeof c === 'string') c = { text: c };
  if (c.eur != null) return `<c r="${ref}" s="${XST[c.st || 'eur']}">${c.sum ? `<f>${c.sum}</f>` : ''}<v>${(c.eur / 100).toFixed(2)}</v></c>`;
  if (c.day) return `<c r="${ref}" s="${XST.day}"><v>${Date.UTC(...c.day.split('-').map((n, i) => i === 1 ? n - 1 : +n)) / 864e5 + 25569}</v></c>`;
  return `<c r="${ref}" t="inlineStr"${c.st ? ` s="${XST[c.st]}"` : ''}><is><t xml:space="preserve">${xml(c.text)}</t></is></c>`;
}
function sheetXml({ rows, widths, freeze, filter }) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0">${freeze ? `<pane ySplit="${freeze}" topLeftCell="A${freeze + 1}" activePane="bottomLeft" state="frozen"/>` : ''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="16"/><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, y) => `<row r="${y + 1}">${r.map((c, x) => cell(c, colName(x) + (y + 1))).join('')}</row>`).join('')}</sheetData>${filter ? `<autoFilter ref="${filter}"/>` : ''}<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
function workbook(sheets) {
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', P = 'http://schemas.openxmlformats.org/package/2006';
  const xf = (num, font, fill, border, al = '') => `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"${al ? ` applyAlignment="1"><alignment horizontal="${al}"/></xf>` : '/>'}`;
  const font = (size, color, bold) => `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF${color}"/><name val="Calibri"/><family val="2"/></font>`;
  const fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const none = '<left/><right/><top/><bottom/><diagonal/>';
  return zip([
    ['[Content_Types].xml', `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${P}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${H}<styleSheet xmlns="${M}"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;;[Red]\\-#,##0.00\\ &quot;€&quot;"/><numFmt numFmtId="165" formatCode="${LANG === 'de' ? 'dd\\\\.mm\\\\.yyyy' : 'dd/mm/yyyy'}"/></numFmts><fonts count="5">${font(11, '191919')}${font(11, '191919', 1)}${font(11, 'FFFFFF', 1)}${font(18, '116542', 1)}${font(11, '707070')}</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('116542')}${fill('E3F5EC')}</fills><borders count="2"><border>${none}</border><border><left/><right/><top style="thin"><color rgb="FF116542"/></top><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9">${xf(0, 0, 0, 0)}${xf(0, 2, 2, 0)}${xf(164, 0, 0, 0)}${xf(165, 0, 0, 0, 'left')}${xf(0, 1, 3, 1)}${xf(164, 1, 3, 1)}${xf(0, 3, 0, 0)}${xf(0, 4, 0, 0)}${xf(0, 2, 2, 0, 'right')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ]);
}

/* Inhalt: p = 'JJJJ-MM', 'JJJJ' oder '' für alles */
const exportDates = () => [...DB.all('tx'), ...DB.all('evtx')].map(x => x.date).sort();
const exportName = p => p ? mName(p) : T('Gesamter Zeitraum');
function exportBook(p) {
  const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at || 0) - (b.at || 0);
  const tx = DB.all('tx').filter(x => x.date.startsWith(p)).sort(byDate), ev = DB.all('evtx').filter(x => x.date.startsWith(p)).sort(byDate);
  const h = t => ({ text: t, st: 'head' }), hr = t => ({ text: t, st: 'headR' }), b = t => ({ text: t, st: 'bold' }), sum = (eur, f) => ({ eur, st: 'sum', sum: f });
  const all = exportDates(), first = (p ? p.length === 4 ? p + '-01' : p : (all[0] || today()).slice(0, 7)), last = p ? p.length === 4 ? p + '-12' : p : (all.at(-1) || today()).slice(0, 7);
  const months = []; for (let m = first; m <= last; m = shiftMonth(m, 1)) months.push(m);
  const s = stats(p);

  const over = [[{ text: 'Hamstify', st: 'title' }], [{ text: T('{0}, erstellt am {1}', exportName(p), new Date().toLocaleDateString(LOC)), st: 'grey' }], [],
    [h(T('Zusammenfassung')), hr(T('Betrag'))], [T('Einnahmen'), { eur: s.in }], [T('Ausgaben'), { eur: s.out }], [T('Gespart'), { eur: s.save }], [T('Für Urlaub zurückgelegt'), { eur: s.pot }], [b(T('Überschuss')), sum(s.left, 'B5-B6-B7-B8')]];
  if (months.length > 1) {
    over.push([], [h(T('Monat')), ...[T('Einnahmen'), T('Ausgaben'), T('Gespart'), T('Für Urlaub zurückgelegt'), T('Überschuss')].map(hr)]); const from = over.length + 1;
    months.forEach(m => { const x = stats(m), r = over.length + 1; over.push([mName(m), { eur: x.in }, { eur: x.out }, { eur: x.save }, { eur: x.pot }, { eur: x.left, sum: `B${r}-C${r}-D${r}-E${r}` }]); });
    const to = over.length; over.push([b(T('Summe')), ...['in', 'out', 'save', 'pot', 'left'].map((k, i) => sum(s[k], `SUM(${'BCDEF'[i]}${from}:${'BCDEF'[i]}${to})`))]);
  }

  const cols = p.length === 7 ? [] : months.length > 12 ? [...new Set(months.map(m => m.slice(0, 4)))] : months, cs = cols.map(stats), L = colName(3 + cols.length);
  const line = (r, k, id, a, bb, c) => [a, bb, c, ...cs.map(x => ({ eur: x[k][id] || 0 })), { eur: s[k][id] || 0, ...(cols.length ? { sum: `SUM(D${r}:${colName(2 + cols.length)}${r})` } : {}) }];
  const cat = [[h(T('Kategorie')), h(T('Unterkategorie')), h(T('Art')), ...cols.map(c => hr(c.length === 4 ? c : mShort(c))), hr(T('Summe'))]];
  const total = (label, k, from) => { const to = cat.length; cat.push([b(label), b(' '), b(' '), ...[...cs, s].map((x, i) => sum(x[k], to >= from ? `SUM(${colName(3 + i)}${from}:${colName(3 + i)}${to})` : undefined))]); return cat.length; };
  let from = cat.length + 1;
  for (const id of Object.keys(s.src).sort((x, y) => byOrder(DB.get(x) || {}, DB.get(y) || {}))) cat.push(line(cat.length + 1, 'src', id, T('Einnahmen'), DB.get(id)?.name || T('Unbekannt'), ''));
  const rIn = total(T('Einnahmen gesamt'), 'in', from); cat.push([]); from = cat.length + 1;
  const subs = l => { for (const c of l) for (const u of subsOf(c.id)) if (u.id in s.sub) cat.push(line(cat.length + 1, 'sub', u.id, c.name, u.name, u.pot ? T('Urlaub') : KIND[u.kind])); };
  subs(expCats().sort(byOrder));
  const rOut = total(T('Ausgaben gesamt'), 'out', from); cat.push([]); from = cat.length + 1;
  subs([saveCat()]);
  const rPut = total(T('Gespart und zurückgelegt'), 'put', from);
  cat.push([], [b(T('Überschuss')), b(' '), b(' '), ...[...cs, s].map((x, i) => sum(x.left, `${colName(3 + i)}${rIn}-${colName(3 + i)}${rOut}-${colName(3 + i)}${rPut}`))]);

  const NEED = { need: T('Notwendig'), want: T('Gegönnt') }, pay = x => DB.get(x.pay)?.name || '';
  const book = [[h(T('Datum')), h(T('Typ')), h(T('Kategorie')), h(T('Unterkategorie / Einnahme')), h(T('Art')), hr(T('Betrag')), h(T('Zahlungsart')), h(T('Notwendig / Gegönnt')), h(T('Notiz')), h(T('Schlagwörter'))],
    ...tx.map(x => { const r = DB.get(x.ref), out = x.type === 'out'; return [{ day: x.date }, out ? isSave(x.ref) ? T('Sparen') : T('Ausgabe') : T('Einnahme'), out ? DB.get(r?.cat)?.name || '' : T('Einnahmen'), r?.name || T('Unbekannt'), out && r ? KIND[r.kind] : '', { eur: x.amount }, pay(x), !isSave(x.ref) && NEED[x.need] || '', [x.what, x.note].filter(Boolean).join(', '), (x.tags || []).join(', ')]; })];
  const sheets = [{ name: T('Übersicht'), rows: over, widths: [36, 16, 16, 16, 26, 16] },
    { name: T('Kategorien'), rows: cat, widths: [24, 26, 12, ...cols.map(() => 13), 14], freeze: 1 },
    { name: T('Buchungen'), rows: book, widths: [13, 12, 22, 26, 12, 14, 16, 22, 36, 24], freeze: 1, filter: `A1:J${book.length}` }];
  if (ev.length) {
    const rows = [[h(T('Datum')), h(T('Event')), h(T('Kategorie')), hr(T('Betrag')), h(T('Zahlungsart')), h(T('Notiz'))], ...ev.map(x => [{ day: x.date }, DB.get(x.ev)?.name || '', DB.get(x.ref)?.name || '', { eur: x.amount }, pay(x), x.note])];
    const n = rows.length; rows.push([b(T('Summe')), b(' '), b(' '), sum(ev.reduce((a, x) => a + x.amount, 0), `SUM(D2:D${n})`)], [], [{ text: T('Diese Ausgaben laufen über die Urlaubskasse und sind in den anderen Blättern nicht enthalten.'), st: 'grey' }]);
    sheets.push({ name: T('Urlaub & Events'), rows, widths: [13, 26, 24, 14, 16, 36], freeze: 1 });
  }
  /* Verträge zeigen immer den heutigen Stand, unabhängig vom gewählten Zeitraum. */
  const con = contracts().filter(f => typ(f) === 'out' && !ended(f, today())).sort((a, b) => perMonth(b) - perMonth(a));
  if (con.length) {
    const rows = [[h(T('Vertrag')), h(T('Kategorie')), h(T('Rhythmus')), hr(T('Betrag')), hr(T('Pro Monat')), hr(T('Pro Jahr')), h(T('Nächste Zahlung')), h(T('Kündbar bis'))],
      ...con.map(f => { const n = nextDue(f), t = termOf(f); return [fixName(f), DB.get(DB.get(f.ref)?.cat)?.name || '', RHY[f.iv || 1], { eur: f.amount }, { eur: perMonth(f) }, { eur: perMonth(f) * 12 }, n ? { day: n } : '', t?.by ? { day: t.by } : '']; })];
    const n = rows.length; rows.push([b(T('Summe')), b(' '), b(' '), b(' '), sum(con.reduce((a, f) => a + perMonth(f), 0), `SUM(E2:E${n})`), sum(con.reduce((a, f) => a + perMonth(f) * 12, 0), `SUM(F2:F${n})`)], [], [{ text: T('Stand: {0}', new Date().toLocaleDateString(LOC)), st: 'grey' }]);
    sheets.push({ name: T('Verträge'), rows, widths: [28, 24, 16, 14, 14, 14, 18, 16], freeze: 1 });
  }
  return new File([workbook(sheets)], `Hamstify-${p || T('gesamt')}.xlsx`, { type: XLSX_TYPE });
}
