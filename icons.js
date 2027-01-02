'use strict';
/* Eigener Symbolsatz: 24er-Raster, gleiche Strichstärke, runde Enden. Die Farbe kommt von der Kategorie. */
const c0 = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const GLYPH = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM10 20v-6h4v6',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  wifi: 'M3 9.500a13 13 0 0 1 18 0M6.500 13a8 8 0 0 1 11 0M10 16.500a3 3 0 0 1 4 0M12 20h.01',
  tv: 'M5 8h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM8 3l4 5 4-5',
  sofa: 'M5.500 11V8a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v3M3 13a2 2 0 0 1 4 0v1.500h10V13a2 2 0 0 1 4 0v5H3zM6 18v2M18 18v2',
  basket: 'M4 10h16l-1.500 9a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1zM8 10l3-6M16 10l-3-6M10 13.500v3M14 13.500v3',
  bottle: 'M9 9h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM10 9V6h4v3M12 6V3h4M7 14h10',
  scissors: c0(6, 6.5, 2.5) + c0(6, 17.5, 2.5) + 'M8 8l12 10M8 16L20 6',
  heart: 'M12 20C7 17 4 13.500 4 9.800A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 8 2.300C20 13.500 17 17 12 20z',
  car: 'M5 12l1.800-5A1.500 1.500 0 0 1 8.200 6h7.600a1.500 1.500 0 0 1 1.400 1L19 12M4 12h16a1 1 0 0 1 1 1v4H3v-4a1 1 0 0 1 1-1zM6 17v2M18 17v2M7 14.500h.01M17 14.500h.01',
  fuel: 'M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M4 20h11M8 8h3M14 11h1.500a1 1 0 0 1 1 1v4a1.500 1.500 0 0 0 3 0V9l-3-3',
  train: 'M7 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 11h14M8.500 14h.01M15.500 14h.01M8 17l-2 3M16 17l2 3',
  wrench: 'M20 7.500a4.500 4.500 0 0 1-6.200 4.200L7.500 18a1.800 1.800 0 0 1-2.500-2.500l6.300-6.300A4.500 4.500 0 0 1 15.500 3l-2 2.500.5 3 3 .5 2.500-2a4 4 0 0 1 .5.500z',
  shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4',
  plus: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
  tooth: 'M8 4c2 0 2.500 1 4 1s2-1 4-1c2.500 0 4 2 4 4.500 0 3-1.500 4.500-2 7.500-.4 2.500-.8 4-2 4-1.600 0-1.200-6-4-6s-2.400 6-4 6c-1.200 0-1.600-1.500-2-4-.5-3-2-4.500-2-7.500C4 6 5.500 4 8 4z',
  food: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 3c-2 1.500-3 4-3 7v4h3z',
  coffee: 'M5 9h12v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM17 10h1.500a2.500 2.500 0 0 1 0 5H17M9 3v3M13 3v3',
  ticket: 'M4 7h16v3.500a1.500 1.500 0 0 0 0 3V17H4v-3.500a1.500 1.500 0 0 0 0-3zM14 7v1.500M14 11.200v1.600M14 15.500V17',
  music: c0(6.5, 17.5, 2.5) + c0(16.5, 15.5, 2.5) + 'M9 17.500V6l10-2v11.500',
  suitcase: 'M5 8h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM9 8V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M9 12v4M15 12v4',
  chart: 'M4 17l5-5 4 3 7-8M15 7h5v5',
  coins: 'M12 4c4 0 7 1.300 7 3s-3 3-7 3-7-1.300-7-3 3-3 7-3zM5 7v5c0 1.700 3 3 7 3s7-1.300 7-3V7M5 12v5c0 1.700 3 3 7 3s7-1.300 7-3v-5',
  bank: 'M4 9l8-5 8 5zM6.500 9v8M10.200 9v8M13.800 9v8M17.500 9v8M4 20h16M5 17h14',
  percent: c0(7, 7, 2.5) + c0(17, 17, 2.5) + 'M18 6L6 18',
  doc: 'M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v4h4M9 12h6M9 16h6',
  phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
  gym: 'M8 12h8M6.500 7v10M3.500 9.500v5M17.500 7v10M20.500 9.500v5',
  play: 'M5 5h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM10.500 8.500l4 2.500-4 2.500zM9 20h6',
  repeat: 'M5 11a7 7 0 0 1 12-4l2 2M19 5v4h-4M19 13a7 7 0 0 1-12 4l-2-2M5 19v-4h4',
  tag: 'M4 5a1 1 0 0 1 1-1h6.500l8.500 8.500-7.500 7.500L4 11.500zM8 8h.01',
  shirt: 'M9 4L4 7l2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 0 1-6 0z',
  gift: 'M4 9h16v4H4zM5.500 13v7h13v-7M12 9v11M12 9C10 9 7.500 8.500 7.500 6.500S10 4 12 9zM12 9c2 0 4.500-.5 4.500-2.500S14 4 12 9z',
  bed: 'M3 18V6M3 14h18v4M21 14v-1a3 3 0 0 0-3-3h-7v4M7 10.500h.01',
  compass: c0(12, 12, 9) + 'M15.500 8.500l-2 5-5 2 2-5z',
  bag: 'M5 8h14l1 12H4zM9 11V7a3 3 0 0 1 6 0v4',
  wallet: 'M5 7h14a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM5 7l11-4v4M20 11.500h-4a2 2 0 0 0 0 4h4',
  briefcase: 'M5 8h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM9 8V5h6v3M4 13h16M12 12v2',
  star: 'M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  paw: 'M4.1 11a1.5 2 0 1 0 3.0 0a1.5 2 0 1 0 -3.0 0M8.1 6.4a1.5 2.2 0 1 0 3.0 0a1.5 2.2 0 1 0 -3.0 0M12.9 6.4a1.5 2.2 0 1 0 3.0 0a1.5 2.2 0 1 0 -3.0 0M16.9 11a1.5 2 0 1 0 3.0 0a1.5 2 0 1 0 -3.0 0M12 11.5c-2.6 0-5 3-5 5.4 0 1.6 1.2 2.6 2.7 2.6 1 0 1.500-.5 2.300-.5s1.300.5 2.300.5c1.500 0 2.700-1 2.700-2.600 0-2.400-2.400-5.400-5-5.400z',
  book: 'M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14',
  leaf: 'M5 19C4 10 9 5 20 4c0 11-5 16-13 14M5 19l8-8',
  pen: 'M5 19l1-4L16.500 4.500a1.800 1.800 0 0 1 2.600 0l.4.400a1.800 1.800 0 0 1 0 2.600L9 18zM14.500 6.500l3 3', erase: 'M9 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-6-6zM11.500 9.500l5 5M16.500 9.500l-5 5', back: 'M14.500 5.500L8 12l6.500 6.500', grid: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z', add: 'M12 5v14M5 12h14',
  check: 'M5 12.500l4.500 4.500L19 7.500', trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M9 17h6v3H9z', help: c0(12, 12, 9) + 'M9.500 9.500a2.500 2.500 0 1 1 3.600 2.300c-.8.400-1.100.900-1.100 1.700M12 16.500h.01', bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4',
};
/* Diese Symbole stehen zur Auswahl; check, trophy, help und bell gehören nur zur Oberfläche. */
const PICK = Object.keys(GLYPH).filter(k => !['check', 'trophy', 'help', 'bell', 'pen', 'erase', 'back', 'grid', 'add'].includes(k));
const ICON_OF = Object.fromEntries([
  ['cat', ['home', 'basket', 'car', 'shield', 'ticket', 'bank', 'doc', 'tag']],
  ['sub-0', ['home', 'bolt', 'tv', 'wifi', 'sofa']], ['sub-1', ['basket', 'bottle', 'scissors', 'plus']], ['sub-2', ['doc', 'shield', 'fuel', 'train', 'wrench']],
  ['sub-3', ['shield', 'plus', 'tooth', 'shield']], ['sub-4', ['food', 'ticket', 'suitcase']], ['sub-5', ['chart', 'suitcase', 'bank', 'percent', 'coins', 'shield', 'leaf']],
  ['sub-6', ['phone', 'gym', 'play', 'repeat']], ['sub-7', ['shirt', 'gift', 'tag']],
  ['src', ['wallet', 'briefcase', 'star']], ['evc', ['bed', 'food', 'train', 'ticket', 'compass', 'bag', 'tag']],
].flatMap(([k, l]) => l.map((g, i) => [`${k}-${i}`, g])).concat([['cat-save', 'coins']]));
const glyph = g => `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPH[g] || GLYPH.tag}"/></svg>`;
/* Selbst angelegte Unterkategorien bekommen ein Symbol, das zum Namen passt. */
const NAMES = [[/kaffee|café|coffee|\btee\b|matcha/i, 'coffee'], [/baby|kind(er)?\b|windel/i, 'heart'], [/gaming|games?\b|konsole|spiele/i, 'play'], [/uni\b|schule|studium|buch|bücher|book|school/i, 'book'], [/haustier|hund|katze|\bpets?\b|\b(dog|cat)\b/i, 'paw'], [/technik|elektronik|computer|tech\b/i, 'phone'], [/snack|kiosk|bäcker|bakery|döner/i, 'food'], [/kosmetik|beauty|nägel/i, 'bottle'], [/garten|garden|pflanze/i, 'leaf'], [/musik|music|instrument/i, 'music']];
const byName = n => NAMES.find(([r]) => r.test(n || ''))?.[1];
/* Eigene Wahl, sonst das mitgelieferte Symbol, sonst das der Kategorie */
function iconOf(i) {
  if (!i) return 'tag';
  const own = Object.hasOwn(GLYPH, i.icon || '') && i.icon;
  return own || ICON_OF[i.id] || (i.pot ? 'suitcase' : i.t === 'sub' && byName(i.name) ? byName(i.name) : i.t === 'sub' ? iconOf(DB.get(i.cat)) : i.t === 'src' ? 'wallet' : 'tag');
}
const tile = (g, color, cls = '') => `<span class="ic ${cls}" style="--k:${color}">${glyph(g)}</span>`;

/* Flaggen der Sprachauswahl: echte Farben, 3:2, als SVG statt Emoji */
const FLAG = {
  de: '<path fill="#000" d="M0 0h60v14H0z"/><path fill="#d00" d="M0 13.33h60v14H0z"/><path fill="#ffce00" d="M0 26.67h60V40H0z"/>',
  en: '<path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="M0 0l60 40M60 0L0 40"/><path stroke="#c8102e" stroke-width="2.8" d="M-1 1.4l30 20M31 18.6L61-1.4M61 38.6l-30-20M29 21.4l-30 20"/><path fill="#fff" d="M23.3 0h13.4v13.3H60v13.4H36.7V40H23.3V26.7H0V13.3h23.3z"/><path fill="#c8102e" d="M26 0h8v16h26v8H34v16h-8V24H0v-8h26z"/>'
};
const flag = k => `<svg class="flag" viewBox="0 0 60 40" aria-hidden="true">${FLAG[k]}</svg>`;
