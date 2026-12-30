'use strict';
/* Schriftzug der Start-Animation. Das Video endet bei den zwei Goldzähnen, ab da zeichnet die App selbst:
   Zähne → H → „Hamstify“, zuletzt fällt der i-Punkt als Münze an seinen Platz und wird grün.
   Umrisse auf Basis von Inter Tight (SIL Open Font License 1.1), Abstände von Hand gesetzt. */
const Wordmark = (() => {
  const FROM = 2.08, TO = 4.05, INK = '#F2F5F3', GREEN = '#2FD98A';
  /* [x-Position, Umriss]; Einheit 1000 = Schriftgröße, Grundlinie bei 0 */
  const L = [
    [0, 'M54 0V-728H181V-418H524V-728H651V0H524V-310H181V0Z'],
    [686, 'M205 11Q153 11 112 -8Q70 -27 46 -63Q22 -100 22 -154Q22 -200 39 -230Q57 -260 86 -278Q116 -296 153 -305Q190 -314 230 -319Q278 -324 308 -328Q338 -332 351 -341Q365 -349 365 -368V-370Q365 -411 341 -434Q317 -457 271 -457Q222 -457 194 -436Q166 -414 156 -386L40 -404Q55 -454 88 -487Q121 -520 168 -536Q214 -553 270 -553Q308 -553 346 -544Q385 -535 417 -514Q450 -493 470 -456Q490 -420 490 -365V0H370V-75H366Q354 -53 333 -33Q312 -13 281 -1Q249 11 205 11ZM236 -81Q276 -81 305 -97Q334 -113 350 -139Q366 -165 366 -196V-261Q360 -256 345 -252Q330 -248 312 -244Q294 -241 276 -238Q258 -236 245 -234Q216 -230 193 -221Q169 -212 156 -196Q142 -180 142 -155Q142 -119 169 -100Q195 -81 236 -81Z'],
    [1207, 'M48 0V-546H166V-453H173Q190 -500 230 -526Q269 -553 323 -553Q379 -553 416 -526Q454 -500 470 -453H476Q495 -499 538 -526Q581 -553 640 -553Q715 -553 762 -505Q810 -458 810 -366V0H686V-348Q686 -400 658 -424Q630 -448 590 -448Q543 -448 516 -418Q490 -388 490 -342V0H367V-354Q367 -397 342 -422Q316 -448 275 -448Q246 -448 223 -433Q200 -418 186 -393Q172 -367 172 -333V0Z'],
    [2056, 'M474 -403L361 -390Q354 -417 329 -438Q305 -459 259 -459Q218 -459 191 -441Q163 -423 163 -395Q163 -370 181 -355Q200 -339 242 -330L334 -310Q410 -293 448 -257Q486 -221 486 -163Q486 -111 456 -72Q427 -33 375 -11Q323 11 255 11Q157 11 96 -31Q36 -73 24 -147L144 -160Q153 -122 181 -103Q210 -84 255 -84Q302 -84 330 -103Q359 -123 359 -151Q359 -198 285 -215L192 -235Q114 -252 76 -290Q39 -328 39 -388Q39 -438 67 -475Q94 -512 144 -532Q193 -553 258 -553Q352 -553 406 -512Q461 -471 474 -403Z'],
    [2572, 'M316 -546V-449H6V-546ZM84 -676H208V-163Q208 -130 222 -114Q236 -98 268 -98Q276 -98 286 -100Q297 -101 305 -103L327 -5Q307 1 287 4Q266 7 245 7Q170 7 127 -33Q84 -73 84 -142Z'],
    [2910, 'M48 0V-546H172V0Z'],
    [3128, 'M322 -546V-449H3V-546ZM84 0V-600Q84 -654 107 -690Q130 -726 168 -744Q206 -762 252 -762Q286 -762 311 -756Q337 -751 349 -747L323 -650Q315 -652 303 -655Q291 -658 275 -658Q238 -658 223 -640Q207 -622 207 -589V0Z'],
    [3472, 'M125 204Q99 205 78 201Q56 197 43 191L73 94L79 96Q119 106 146 97Q174 88 191 42L202 11L5 -546H136L264 -131H270L399 -546H531L311 67Q296 111 271 141Q246 172 210 188Q175 204 125 204Z'],
  ].map(([x, d]) => [x, new Path2D(d)]);
  const X0 = 54, X1 = 4003, DOT = [3020, -690, 76];
  /* Zahnumrisse im letzten Videobild (720 × 1280) und ihr Ziel als Balken des H (x 0/1, y 0…1) */
  const TOOTH = [
    [[60, 87, 0, .1], [111, 45, 0, 0], [143, 45, 1, 0], [150, 72, 1, .1], [150, 305, 1, .93], [142, 322, 1, 1], [104, 322, 0, 1], [85, 300, 0, .93], [75, 250, 0, .75]],
    [[265, 47, 0, 0], [308, 47, 1, 0], [332, 72, 1, .06], [353, 81, 1, .12], [343, 200, 1, .5], [330, 285, 1, .87], [306, 322, 1, 1], [270, 322, 0, 1], [263, 300, 0, .93]],
  ].map(p => p.map(([x, y, u, v]) => [x / 1.1667 + 180, y / 1.1667 + 440, u, v]));
  const H = 243 / 728, HX = 360 - 352.5 * H, HY = 721.5;

  const part = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const out = p => 1 - (1 - p) ** 3, both = p => p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
  const mix = (a, b, p) => a + (b - a) * p;
  const gold = (c, y0, y1) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#FFE39A'); g.addColorStop(.55, '#F6BE58'); g.addColorStop(.72, '#E9A93F'); g.addColorStop(1, '#FFD27A'); return g; };

  function coin(c, t) {
    if (t < 3.02) return;
    const [x, y, r] = DOT, fall = part(t, 3.02, 3.24), hop = part(t, 3.24, 3.42), green = both(part(t, 3.4, 3.66)), ring = part(t, 3.42, 3.95);
    const up = fall < 1 ? 1050 * (1 - fall * fall) : 420 * hop * (1 - hop), turn = fall < 1 ? Math.abs(Math.cos(fall * Math.PI * 2)) * .8 + .2 : 1;
    if (ring > 0 && ring < 1) { c.globalAlpha = (1 - ring) * .55; c.strokeStyle = GREEN; c.lineWidth = 16 * (1 - ring) + 2; c.beginPath(); c.arc(x, y, r + 150 * out(ring), 0, 7); c.stroke(); }
    c.globalAlpha = part(t, 3.02, 3.08);
    const disc = f => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y - up, r * turn, r, 0, 0, 7); c.fill(); };
    disc(gold(c, y - up - r, y - up + r)); c.globalAlpha *= green; if (green) disc(GREEN);
    c.globalAlpha = 1;
  }

  /* Zeichnet den Stand zum Zeitpunkt t (Sekunden seit Beginn) auf W × B Bildpunkte. */
  function draw(c, W, B, t) {
    const s = Math.max(W / 720, B / 1280), ox = (W - 720 * s) / 2, oy = (B - 1280 * s) / 2;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, B);
    if (t < FROM) return;
    c.globalAlpha = part(t, FROM - .02, FROM + .06); const k = part(t, 2.5, 3.4);
    c.fillStyle = `rgb(${8 * k},${10 * k},${9 * k})`; c.fillRect(0, 0, W, B);
    if (t < 2.32) { /* Zähne werden zum H */
      const p = both(part(t, FROM, 2.27)), y0 = HY - 728 * H, bar = out(part(t, 2.18, 2.31));
      c.setTransform(s, 0, 0, s, ox, oy); c.fillStyle = gold(c, y0, HY); c.shadowColor = 'rgba(246,190,88,.35)'; c.shadowBlur = 26 * s * p;
      c.beginPath();
      TOOTH.forEach((q, i) => { const l = HX + (i ? 524 : 54) * H; q.forEach(([x, y, u, v], n) => c[n ? 'lineTo' : 'moveTo'](mix(x, l + u * 127 * H, p), mix(y, y0 + v * 728 * H, p))); c.closePath(); });
      if (bar) { const y = HY - 418 * H, w = 172 * H * bar + 1; c.rect(HX + 180 * H, y, w, 108 * H); c.rect(HX + 525 * H - w, y, w, 108 * H); }
      c.fill('nonzero'); c.shadowBlur = 0; c.globalAlpha = 1; return;
    }
    /* Das H rückt nach links, die übrigen Buchstaben folgen */
    const m = both(part(t, 2.4, 2.96)), wide = Math.min(W * .66, B * .5), e = wide / (X1 - X0), z = mix(H * s, e, m);
    const x = mix(ox + HX * s, (W - wide) / 2 - X0 * e, m), y = mix(oy + HY * s, oy + 600 * s + 300 * e, m);
    c.setTransform(z, 0, 0, z, x, y);
    const g = gold(c, -760, 20), edge = mix(-900, X1 + 1000, part(t, 2.74, 3.5)), shine = c.createLinearGradient(edge - 900, 0, edge + 500, 0);
    shine.addColorStop(0, INK); shine.addColorStop(.35, '#C3CBD2'); shine.addColorStop(.58, '#FFFFFF'); shine.addColorStop(.75, 'rgba(255,240,205,.7)'); shine.addColorStop(1, 'rgba(255,224,150,0)');
    const glow = 1 - part(t, 2.4, 3.1);
    L.forEach(([lx, path], i) => {
      const a = i ? out(part(t, 2.48 + i * .055, 2.86 + i * .055)) : 1; if (!a) return;
      c.setTransform(z, 0, 0, z, x + (lx + (1 - a) * 130) * z, y); c.globalAlpha = a;
      if (!i && glow) { c.shadowColor = `rgba(246,190,88,${.35 * glow})`; c.shadowBlur = 26 * s; }
      c.fillStyle = g; c.fill(path); c.shadowBlur = 0;
      c.setTransform(z, 0, 0, z, x, y); c.fillStyle = shine; c.save(); c.translate(lx + (1 - a) * 130, 0); c.clip(path); c.translate(-lx, 0); c.fillRect(lx - 300, -900, 1500, 1200); c.restore();
    });
    c.setTransform(z, 0, 0, z, x, y); c.globalAlpha = 1; coin(c, t);
  }
  return { FROM, TO, draw };
})();
