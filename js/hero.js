/* Scroll-controlled hero: the detective walks in, faces you and tips his hat as you scroll.
   Frames are drawn to a canvas (smoother than scrubbing a <video>), eased toward the scroll position
   and cross-faded between neighbours so motion stays fluid at any scroll speed. */
(() => {
  const sec = document.querySelector('.sh'), cv = document.getElementById('shCanvas');
  if (!sec || !cv) return;
  const ctx = cv.getContext('2d', { alpha: false });
  const N = 192, IW = 1600, IH = 900, CX = window.SH_CX || [], BG = '#e0c7bc';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const src = i => 'img/hero/f' + String(i + 1).padStart(3, '0') + '.webp';
  const imgs = new Array(N), ok = new Array(N).fill(false);
  let need = true;

  // Load coarse frames first so scrubbing works early, then fill in the rest.
  const order = [], seen = new Set();
  [N - 1, 0].forEach(i => { order.push(i); seen.add(i); });
  for (let step = 32; step >= 1; step = step >> 1) for (let i = 0; i < N; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
  if (reduce) order.splice(1);
  order.forEach(i => { const im = new Image(); im.decoding = 'async'; im.onload = () => { ok[i] = true; need = true; }; im.src = src(i); imgs[i] = im; });
  const nearest = i => { if (ok[i]) return i; for (let d = 1; d < N; d++) { if (i - d >= 0 && ok[i - d]) return i - d; if (i + d < N && ok[i + d]) return i + d; } return -1; };

  let W = 0, H = 0, dpr = 1;
  const size = () => { dpr = Math.min(window.devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); need = true; };

  const focusAt = f => { const a = Math.floor(f), b = Math.min(N - 1, a + 1), t = f - a; return (CX[a] ?? .5) * (1 - t) + (CX[b] ?? .5) * t; };
  function paint(f) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    const portrait = H > W * 1.05;
    // Desktop: cover the screen. Portrait phones: show the detective in the lower ~64% so titles have room above him.
    const s = portrait ? Math.max(W / IW, H * .64 / IH) : Math.max(W / IW, H / IH), dw = IW * s, dh = IH * s;
    let dx = (W - dw) / 2;
    if (dw > W + 1) { dx = W / 2 - focusAt(f) * dw; dx = Math.min(0, Math.max(W - dw, dx)); }
    const dy = portrait ? H - dh : (H - dh) * .62;
    const i = nearest(Math.round(f));
    if (i < 0) return;
    ctx.drawImage(imgs[i], dx, dy, dw, dh);
    if (portrait && dy > 0) { const g = ctx.createLinearGradient(0, dy - 2, 0, dy + dh * .14); g.addColorStop(0, BG); g.addColorStop(1, 'rgba(224,199,188,0)'); ctx.fillStyle = g; ctx.fillRect(0, dy - 2, W, dh * .14 + 2); }
  }

  // Text beats fade and rise in step with the frame on screen.
  const ramp = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
  const ease = x => x * x * (3 - 2 * x);
  const beats = [...sec.querySelectorAll('.sh-beat')].map(el => ({ el, i: +el.dataset.in, o: +el.dataset.out, kids: [...el.querySelectorAll('[data-in]')].map(k => ({ k, i: +k.dataset.in })) }));
  const hint = document.getElementById('shHint'), bar = document.getElementById('shBar');
  const F = .045;
  function text(p) {
    beats.forEach(({ el, i, o, kids }) => {
      const v = (i <= 0 ? 1 : ease(ramp(p, i, i + F))) * (o > 1 ? 1 : ease(1 - ramp(p, o - F, o)));
      el.style.opacity = v.toFixed(3); el.style.transform = `translate3d(0,${((1 - v) * 28).toFixed(1)}px,0)`;
      el.style.visibility = v < .005 ? 'hidden' : 'visible';
      kids.forEach(({ k, i: ki }) => { const w = ease(ramp(p, ki, ki + F)); k.style.opacity = w.toFixed(3); k.style.transform = `translate3d(0,${((1 - w) * 22).toFixed(1)}px,0)`; });
    });
    if (hint) hint.style.opacity = (1 - ramp(p, .005, .04)).toFixed(3);
    if (bar) bar.style.transform = `scaleX(${p.toFixed(4)})`;
  }

  const progress = () => { const r = sec.getBoundingClientRect(), total = sec.offsetHeight - window.innerHeight; return total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1; };
  let cur = reduce ? N - 1 : 0, last = -1, running = false;
  function frame() {
    const target = reduce ? N - 1 : progress() * (N - 1);
    const d = target - cur;
    cur = Math.abs(d) < .01 ? target : cur + d * .16;
    if (need || Math.abs(cur - last) > .001) { paint(cur); text(cur / (N - 1)); last = cur; need = false; }
    if (Math.abs(target - cur) > .001 || need) requestAnimationFrame(frame); else running = false;
  }
  const navState = () => document.body.classList.toggle('in-hero', sec.getBoundingClientRect().bottom > 80);
  const kick = () => { navState(); if (!running) { running = true; requestAnimationFrame(frame); } };
  if (reduce) sec.classList.add('sh-static');
  size(); kick();
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => { size(); kick(); });
  const poll = setInterval(() => { if (need) kick(); if (ok.every(Boolean) || (reduce && ok[N - 1])) clearInterval(poll); }, 120);
})();
