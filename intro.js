'use strict';
/* Start-Animation: läuft beim Öffnen einmal, ein Tipp überspringt sie.
   Startet das Video nicht (z. B. im Stromsparmodus), erscheint sofort die App. */
const Intro = {
  on: () => localStorage.getItem('intro') !== 'off',
  set: v => localStorage.setItem('intro', v ? 'on' : 'off'),
  play() {
    const box = document.getElementById('intro'), v = box.querySelector('video');
    let done = false, wait;
    const end = () => {
      if (done) return; done = true; clearTimeout(wait);
      box.classList.add('out');
      setTimeout(() => { box.hidden = true; box.classList.remove('out'); v.pause(); v.removeAttribute('src'); v.load(); }, 350);
    };
    box.hidden = false; v.muted = true; v.src = 'intro.mp4';
    v.onended = v.onerror = box.onclick = end;
    wait = setTimeout(end, 1500);
    v.onplaying = () => { clearTimeout(wait); wait = setTimeout(end, 4600); };
    v.play().catch(end);
  },
};
const again = sessionStorage.getItem('nointro'); sessionStorage.removeItem('nointro');
if (!again && Intro.on() && !matchMedia('(prefers-reduced-motion: reduce)').matches) Intro.play();
