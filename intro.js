'use strict';
/* Start-Animation: läuft beim ersten Öffnen am Tag, ein Tipp überspringt sie.
   Der Hamster ist ein Video bis zu den Goldzähnen, den Schriftzug danach zeichnet wordmark.js gestochen scharf.
   Startet das Video nicht (z. B. im Stromsparmodus), erscheint sofort die App. */
const Intro = {
  on: () => STORE.getItem('intro') !== 'off',
  set: v => STORE.setItem('intro', v ? 'on' : 'off'),
  play() {
    const box = document.getElementById('intro'), v = box.querySelector('video'), cv = box.querySelector('canvas'), c = cv.getContext('2d');
    let done = false, wait, t = 0, last = 0;
    const end = () => {
      if (done) return; done = true; clearTimeout(wait);
      box.classList.add('out');
      setTimeout(() => { box.hidden = true; box.classList.remove('out'); v.pause(); v.removeAttribute('src'); v.load(); cv.width = cv.height = 0; }, 350);
    };
    const step = now => {
      if (done) return;
      if (t) t += Math.min(.05, (now - last) / 1000); /* bei einem Aussetzer warten statt springen */
      else if (v.ended || v.currentTime >= Wordmark.FROM) t = Wordmark.FROM;
      last = now;
      if (t) {
        const d = Math.min(3, devicePixelRatio || 1), W = Math.round(box.clientWidth * d), B = Math.round(box.clientHeight * d);
        if (cv.width !== W || cv.height !== B) { cv.width = W; cv.height = B; }
        Wordmark.draw(c, W, B, t);
        if (t >= Wordmark.TO) return end();
      }
      requestAnimationFrame(step);
    };
    box.hidden = false; v.muted = true; v.src = 'intro.mp4';
    v.onerror = box.onclick = end;
    wait = setTimeout(end, 1500);
    v.onplaying = () => { clearTimeout(wait); wait = setTimeout(end, 5500); };
    v.play().then(() => requestAnimationFrame(step)).catch(end);
  },
};
const again = sessionStorage.getItem('nointro'); sessionStorage.removeItem('nointro');
if (!again && Intro.on() && STORE.getItem('introday') !== DAY && !matchMedia('(prefers-reduced-motion: reduce)').matches) { STORE.setItem('introday', DAY); Intro.play(); }
