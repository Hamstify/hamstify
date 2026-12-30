'use strict';
/* Startauswahl: das echte Haushaltsbuch, ein ausgefüllter Testmodus (demo) oder ein Testlauf von null (neu).
   Jeder Modus hat seine eigene Datenbank und eigene Einstellungen, damit Tests die echten Daten nie berühren.
   Gemerkt wird der Modus nur für diese Sitzung: Nach dem Schließen der App fragt sie wieder. */
const PICKED = sessionStorage.getItem('mode');
const MODE = ['demo', 'neu'].includes(PICKED) ? PICKED : 'real', TEST = MODE !== 'real';
const DBNAME = { real: 'haushaltsbuch', demo: 'hamstify-demo', neu: 'hamstify-neu' }[MODE];
const PRE = TEST ? MODE + ':' : '';
const STORE = { getItem: k => localStorage.getItem(PRE + k), setItem: (k, v) => localStorage.setItem(PRE + k, v), removeItem: k => localStorage.removeItem(PRE + k) };
/* Neu füllen oder leeren; gilt nur für den Start direkt nach der Auswahl */
const FILL = TEST && sessionStorage.getItem('fill') === MODE; sessionStorage.removeItem('fill');
const Mode = {
  /* Gefragt wird erst, wenn die App schon eingerichtet ist. */
  ask: () => !PICKED && !!localStorage.getItem('lang') && localStorage.getItem('modeask') !== 'off',
  setAsk: v => localStorage.setItem('modeask', v ? 'on' : 'off'),
  running: () => localStorage.getItem('neu:run') === '1',
  go(mode, fresh) {
    if (mode !== 'real' && fresh) {
      Object.keys(localStorage).filter(k => k.startsWith(mode + ':')).forEach(k => localStorage.removeItem(k));
      if (mode === 'demo') localStorage.setItem('demo:lang', localStorage.getItem('lang') || 'de');
      if (mode === 'neu') localStorage.setItem('neu:run', '1');
      sessionStorage.setItem('fill', mode);
    }
    sessionStorage.setItem('mode', mode);
    /* Von null heißt wirklich von null: mit Start-Animation und Sprachauswahl */
    if (mode !== 'neu' || !fresh) sessionStorage.setItem('nointro', '1');
    location.reload();
  },
};
if (TEST) document.documentElement.classList.add('test');
