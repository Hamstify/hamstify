'use strict';
/* Startauswahl: das echte Haushaltsbuch, ein ausgefüllter Testmodus (demo) oder ein Testlauf von null (neu).
   tour ist die Übung in der Einführung.
   Jeder Modus hat seine eigene Datenbank und eigene Einstellungen, damit Tests die echten Daten nie berühren.
   Gemerkt wird der Modus nur für diese Sitzung: Nach dem Schließen der App fragt sie wieder. */
const PICKED = sessionStorage.getItem('mode');
const MODE = ['demo', 'neu', 'tour'].includes(PICKED) ? PICKED : 'real', TEST = MODE !== 'real';
const DBNAME = { real: 'haushaltsbuch', demo: 'hamstify-demo', neu: 'hamstify-neu', tour: 'hamstify-tour' }[MODE];
const PRE = TEST ? MODE + ':' : '';
const STORE = { getItem: k => localStorage.getItem(PRE + k), setItem: (k, v) => localStorage.setItem(PRE + k, v), removeItem: k => localStorage.removeItem(PRE + k) };
/* Neu füllen oder leeren; gilt nur für den Start direkt nach der Auswahl */
const FILL = TEST && sessionStorage.getItem('fill') === MODE; sessionStorage.removeItem('fill');
/* Nach der Einführung beginnt das Haushaltsbuch leer, ohne die Einführung noch einmal zu zeigen. */
const BEGIN = MODE !== 'tour' && sessionStorage.getItem('begin') === '1'; if (BEGIN) sessionStorage.removeItem('begin');
/* Auswahl und Start-Animation kommen höchstens einmal am Tag. Beim nächsten Öffnen ist man sofort drin. */
const DAY = new Date().toDateString();
const Mode = {
  real: () => localStorage.setItem('realday', DAY),
  /* Gefragt wird erst, wenn die App schon eingerichtet ist. */
  ask: () => !PICKED && !!localStorage.getItem('lang') && localStorage.getItem('begun') !== '0' && localStorage.getItem('modeask') !== 'off' && localStorage.getItem('realday') !== DAY,
  setAsk: v => localStorage.setItem('modeask', v ? 'on' : 'off'),
  running: () => localStorage.getItem('neu:run') === '1',
  go(mode, fresh) {
    if (mode !== 'real' && fresh) {
      const lang = STORE.getItem('lang') || localStorage.getItem('lang') || 'de';
      Object.keys(localStorage).filter(k => k.startsWith(mode + ':')).forEach(k => localStorage.removeItem(k));
      if (mode !== 'neu') localStorage.setItem(mode + ':lang', lang);
      if (mode === 'neu') localStorage.setItem('neu:run', '1');
      sessionStorage.setItem('fill', mode);
    }
    if (mode !== 'real') localStorage.removeItem('realday');
    sessionStorage.setItem('mode', mode);
    /* Von null heißt wirklich von null: mit Start-Animation und Sprachauswahl */
    if (mode !== 'neu' || !fresh) sessionStorage.setItem('nointro', '1');
    location.reload();
  },
};
if (TEST) document.documentElement.classList.add('test');
