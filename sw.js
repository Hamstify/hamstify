/* Bei jeder Änderung an der App die Versionsnummer erhöhen. */
const V = 'haushaltsbuch-v28';
const FILES = ['./', 'index.html', 'app.css', 'mode.js', 'wordmark.js', 'intro.js', 'intro.mp4', 'lang.js', 'data.js', 'icons.js', 'excel.js', 'plan.js', 'hamster.js', 'target.js', 'tour.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'hamster-satt.jpg', 'hamster-muenze.jpg', 'hamster-jubel.webp', 'hamster-vorrat.webp', 'hamster-koffer.webp', 'hamster-winkt.webp', 'hamster-notiz.webp', 'hamster-ziel1.webp', 'hamster-ziel2.webp', 'hamster-ziel3.webp', 'hamster-ziel4.webp', 'hamster-ziel5.webp', 'hamster-ziel6.webp'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('haushaltsbuch-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
/* Safari lädt Videos nur in Teilstücken; aus dem Speicher müssen wir sie selbst zuschneiden. */
async function part(req, res) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m) return res;
  const b = await res.blob(), from = +m[1], to = Math.min(m[2] ? +m[2] : b.size - 1, b.size - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.size}` } });
  return new Response(b.slice(from, to + 1), { status: 206, headers: { 'Content-Type': res.headers.get('Content-Type'), 'Content-Range': `bytes ${from}-${to}/${b.size}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' } });
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r ? part(e.request, r) : fetch(e.request)));
});
