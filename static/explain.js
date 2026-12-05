/* Two small interactive explainers. Both are illustrations; numbers on the page come from the paper. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  // ?anim=timer drives the animations with timers (for headless screenshots); browsers use requestAnimationFrame
  const RAF = /[?&]anim=timer/.test(location.search) ? (cb) => setTimeout(() => cb(performance.now()), 33) : (cb) => window.requestAnimationFrame(cb);
  const C = { ink: '#2b2b2b', old: '#b9b9b9', plan: '#d9731f', naive: '#c0392b', fit: '#d9731f', band: '#f3f1ec', muted: '#8a8a8a' };

  // ---------------- 1. hand-over: naive vs. corrected (animated) ----------------
  function handover() {
    const svg = document.getElementById('hx-svg');
    if (!svg) return;
    const slider = document.getElementById('hx-d'), dOut = document.getElementById('hx-dval');
    const modeBtns = document.querySelectorAll('#hx-mode button');
    const offOut = document.getElementById('hx-off');
    const playBtn = document.getElementById('hx-play');
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const W = 680, H = 320, m = { l: 34, r: 24, t: 26, b: 40 };
    const t0 = 5, E = 9, Kmax = t0 + 8 + E;
    const pOld = (k) => 3.2 * k - 0.04 * k * k;            // previous chunk (planned before t0)
    const f = (j) => 2.6 * j - 0.42 * j * j;               // new chunk, relative to the state at t0
    const TOUR = [['naive', 5], ['fit', 5], ['naive', 8], ['fit', 8], ['naive', 3], ['fit', 3]];
    let mode = 'naive', d = 5, k = 0, tour = 0, auto = !reduce, playing = !reduce, visible = false, hold = 0, last = 0;

    function geometry() {
      const sT = pOld(t0), hand = t0 + d;
      const gap = (sT + f(d)) - pOld(hand);
      const shift = mode === 'fit' ? gap / 2 : 0;
      const exec = [];
      for (let q = 0; q <= hand; q++) exec.push([q, pOld(q)]);
      for (let q = 1; q <= E; q++) exec.push([hand + q, pOld(hand) + shift + f(d + q) - f(d)]);
      const plan = [];
      for (let q = 0; q <= d + E; q++) plan.push([t0 + q, sT + f(q)]);
      const old = [];
      for (let q = 0; q <= Kmax; q++) old.push([q, pOld(q)]);
      return { sT, hand, exec, plan, old, endK: hand + E };
    }
    // fixed y-range over all settings so the axes never jump
    const yAll = [];
    for (let dd = 1; dd <= 8; dd++) for (let q = 0; q <= dd + E; q++) yAll.push(pOld(t0) + f(q), pOld(Math.min(t0 + q, Kmax)));
    const y0 = Math.min(...yAll) - 2, y1 = Math.max(...yAll) + 2;
    const X = (q) => m.l + (q / Kmax) * (W - m.l - m.r);
    const Y = (v) => H - m.b - ((v - y0) / (y1 - y0)) * (H - m.t - m.b);
    const path = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
    const at = (pts, x) => {                                // interpolate along a polyline in x
      for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) {
        const a = pts[i - 1], b = pts[i], u = (x - a[0]) / (b[0] - a[0]);
        return [x, a[1] + u * (b[1] - a[1])];
      }
      return pts[pts.length - 1];
    };

    function draw() {
      dOut.textContent = d;
      slider.value = d;
      modeBtns.forEach((x) => x.classList.toggle('on', x.dataset.mode === mode));
      const G = geometry(), { sT, hand, exec, plan, old, endK } = G;
      const kk = Math.min(k, endK);
      const col = mode === 'fit' ? C.fit : C.naive;
      let g = '';
      if (kk > t0) g += `<rect x="${X(t0)}" y="${m.t - 6}" width="${X(Math.min(kk, hand)) - X(t0)}" height="${H - m.b - m.t + 6}" fill="${C.band}"/>`;
      if (kk > t0 + 0.8) g += `<text class="hx-note" x="${(X(t0) + X(Math.min(kk, hand))) / 2}" y="${m.t + 6}" text-anchor="middle">${kk < hand ? 'computing…' : (d > 1 ? 'inference' : '')}</text>`;
      g += `<line x1="${m.l}" y1="${H - m.b}" x2="${W - m.r}" y2="${H - m.b}" class="hx-axis"/>`;
      g += `<text class="hx-ax" x="${W - m.r}" y="${H - m.b + 26}" text-anchor="end">time (control steps) →</text>`;
      const ticks = [];
      if (kk >= t0) ticks.push([t0, 'request', 0]);
      if (kk >= hand) ticks.push([hand, 'chunk arrives', 1]);
      ticks.forEach(([q, lab, i]) => {
        g += `<line x1="${X(q)}" y1="${H - m.b}" x2="${X(q)}" y2="${H - m.b + 5}" class="hx-axis"/>`;
        g += `<text class="hx-ax" x="${X(q)}" y="${H - m.b + 18}" text-anchor="${i ? 'start' : 'end'}" dx="${i ? -4 : 4}">${lab}</text>`;
      });
      // previous chunk ahead of the robot (faint) until the new chunk takes over
      const oldFrom = Math.floor(Math.min(kk, hand));
      g += `<path d="${path(old.slice(oldFrom, kk >= hand ? hand + 5 : Kmax + 1))}" fill="none" stroke="${C.old}" stroke-width="2" stroke-dasharray="2 5"/>`;
      if (kk < hand) g += `<text class="hx-lab" x="${X(Math.min(oldFrom + 3, Kmax - 3))}" y="${Y(pOld(Math.min(oldFrom + 3, Kmax - 3))) - 12}" fill="${C.muted}">previous chunk</text>`;
      // new plan appears when the chunk arrives
      if (kk >= hand) {
        const op = Math.min(1, (kk - hand) / 1.2 + 0.25);
        g += `<g opacity="${op.toFixed(2)}">`;
        g += `<path d="${path(plan.slice(0, d + 1))}" fill="none" stroke="${C.plan}" stroke-opacity=".35" stroke-width="2" stroke-dasharray="4 4"/>`;
        g += `<path d="${path(plan.slice(d))}" fill="none" stroke="${C.plan}" stroke-width="2" stroke-dasharray="6 5"/>`;
        g += `<circle cx="${X(hand)}" cy="${Y(sT + f(d))}" r="4.5" fill="#fff" stroke="${C.plan}" stroke-width="2"/>`;
        g += `<text class="hx-lab" x="${X(hand + 2.5) - 8}" y="${Y(sT + f(d + 2.5)) + 6}" text-anchor="end" fill="${C.plan}">new plan</text>`;
        if (d >= 3) g += `<text class="hx-note" x="${X(t0 + d / 2)}" y="${Y(sT + f(d / 2)) + 18}" text-anchor="middle">skipped prefix</text>`;
        g += `</g>`;
      }
      // executed path up to now
      const head = at(exec, kk);
      const pre = exec.filter((p) => p[0] <= Math.min(kk, hand)).concat(kk <= hand ? [head] : []);
      g += `<path d="${path(pre)}" fill="none" stroke="${C.ink}" stroke-width="2.4"/>`;
      if (kk > hand) {
        const post = exec.filter((p) => p[0] >= hand && p[0] <= kk).concat([head]);
        g += `<path d="${path(post)}" fill="none" stroke="${col}" stroke-width="2.8"/>`;
      }
      exec.filter((p) => p[0] <= kk).forEach((p) => { g += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2.4" fill="${p[0] > hand ? col : C.ink}"/>`; });
      g += `<circle cx="${X(head[0])}" cy="${Y(head[1])}" r="6.5" fill="${kk > hand ? col : C.ink}" stroke="#fff" stroke-width="2"/>`;
      // offset bracket at the end
      if (kk >= endK - 1e-6) {
        const endPlan = sT + f(d + E), endExec = exec[exec.length - 1][1], xo = X(endK) + 10;
        g += `<g stroke="${col}" stroke-width="1.6"><line x1="${xo}" y1="${Y(endPlan)}" x2="${xo}" y2="${Y(endExec)}"/><line x1="${xo - 4}" y1="${Y(endPlan)}" x2="${xo + 4}" y2="${Y(endPlan)}"/><line x1="${xo - 4}" y1="${Y(endExec)}" x2="${xo + 4}" y2="${Y(endExec)}"/></g>`;
        g += `<text class="hx-lab" x="${xo + 2}" y="${Math.min(Y(endPlan), Y(endExec)) - 8}" text-anchor="end" fill="${col}">offset</text>`;
      }
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = g;
      offOut.innerHTML = kk < hand
        ? `The robot keeps executing the previous chunk while the policy computes (<i>d</i> = ${d} steps).`
        : mode === 'fit'
          ? `The first executed action absorbs half of the gap, so the <b style="color:${C.fit}">offset is halved</b>.`
          : `The robot follows the new plan from the wrong start: the path runs <b style="color:${C.naive}">offset</b> from the plan, more so for larger <i>d</i>.`;
    }

    function frame(ts) {
      const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0;
      last = ts;
      if (playing && visible) {
        const endK = t0 + d + E;
        if (k < endK) k = Math.min(endK, k + dt * 6.5);
        else if ((hold += dt) > 1.8) {
          hold = 0; k = 0;
          if (auto) { tour = (tour + 1) % TOUR.length; [mode, d] = TOUR[tour]; }
        }
        draw();
      }
      RAF(frame);
    }
    function takeOver() { auto = false; }
    slider.addEventListener('input', () => { takeOver(); d = +slider.value; k = 0; hold = 0; if (!playing) k = 99; draw(); });
    modeBtns.forEach((b) => b.addEventListener('click', () => { takeOver(); mode = b.dataset.mode; k = playing ? Math.min(k, t0 + d) : 99; draw(); }));
    playBtn.addEventListener('click', () => {
      playing = !playing;
      playBtn.textContent = playing ? '❚❚' : '▶';
      playBtn.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
      if (!playing) k = 99;
      else { k = 0; hold = 0; }
      draw();
    });
    if (!playing) { k = 99; playBtn.textContent = '▶'; }
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => es.forEach((e) => { visible = e.isIntersecting; }), { threshold: 0.2 }).observe(svg);
    else visible = true;
    draw();
    RAF(frame);
  }

  // ---------------- 2. choosing E from the synchronous curve ----------------
  // example curve shipped with the code (examples/example_curve.csv): n -> successes / 200
  const CURVE = [[4, 100], [8, 116], [12, 126], [16, 136], [20, 144], [24, 152], [28, 156], [32, 148]].map(([n, s]) => ({ n, p: s / 200, se: Math.sqrt((s / 200) * (1 - s / 200) / 200) }));

  function chooser() {
    const svg = document.getElementById('ce-svg');
    if (!svg) return;
    const btns = document.querySelectorAll('#ce-d button');
    const out = document.getElementById('ce-out');
    let d = 8;
    const W = 680, H = 320, m = { l: 52, r: 24, t: 20, b: 46 };
    const X = (n) => m.l + ((n - 0) / 34) * (W - m.l - m.r);
    const Y = (p) => H - m.b - ((p - 0.45) / (0.85 - 0.45)) * (H - m.t - m.b);

    function draw(dv, final) {
      if (dv === undefined) { dv = d; final = true; }
      const pts = CURVE.filter((c) => c.n - dv >= 2).map((c) => ({ E: c.n - dv, p: c.p, se: c.se }));
      const best = pts.reduce((a, b) => (b.p > a.p ? b : a));
      const thr = best.p - best.se;
      const pick = pts.filter((q) => q.p >= thr).reduce((a, b) => (b.E > a.E ? b : a));
      let g = '';
      // grid + axes
      [0.5, 0.6, 0.7, 0.8].forEach((v) => {
        g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" class="ce-grid"/>`;
        g += `<text class="hx-ax" x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${Math.round(v * 100)}%</text>`;
      });
      [0, 8, 16, 24, 32].forEach((v) => { g += `<text class="hx-ax" x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${v}</text>`; });
      g += `<line x1="${m.l}" y1="${H - m.b}" x2="${W - m.r}" y2="${H - m.b}" class="hx-axis"/>`;
      g += `<text class="hx-ax" x="${(m.l + W - m.r) / 2}" y="${H - 8}" text-anchor="middle">execution length E (steps per chunk)</text>`;
      // tolerance band
      g += `<rect x="${m.l}" y="${Y(best.p)}" width="${W - m.l - m.r}" height="${Y(thr) - Y(best.p)}" fill="#d9731f" opacity=".10"/>`;
      g += `<text class="hx-ax" x="${m.l + 6}" y="${Y(best.p) - 6}" text-anchor="start">within 1 SE of the best</text>`;
      // synchronous curve S(n), as measured (x = n)
      const sp = CURVE.map((c) => `${X(c.n)},${Y(c.p)}`).join(' ');
      g += `<polyline points="${sp}" fill="none" stroke="#c9c9c9" stroke-width="2"/>`;
      CURVE.forEach((c) => { g += `<circle cx="${X(c.n)}" cy="${Y(c.p)}" r="3" fill="#c9c9c9"/>`; });
      g += `<text class="hx-lab" x="${X(32) + 2}" y="${Y(CURVE[7].p) + 18}" text-anchor="end" fill="#9a9a9a">synchronous S(n)</text>`;
      // predicted async success S(d+E), x = E
      if (dv > 0.05) {
        CURVE.forEach((c) => {
          if (c.n - dv >= 2) g += `<line x1="${X(c.n)}" x2="${X(c.n - d) + 5}" y1="${Y(c.p)}" y2="${Y(c.p)}" stroke="#d9731f" stroke-opacity=".25" stroke-width="1" marker-end="url(#ce-arr)"/>`;
        });
      }
      const ap = pts.map((q) => `${X(q.E)},${Y(q.p)}`).join(' ');
      g += `<polyline points="${ap}" fill="none" stroke="#d9731f" stroke-width="2.6"/>`;
      pts.forEach((q) => {
        g += `<line x1="${X(q.E)}" x2="${X(q.E)}" y1="${Y(q.p - q.se)}" y2="${Y(q.p + q.se)}" stroke="#d9731f" stroke-opacity=".5"/>`;
        const on = final && q === pick;
        g += `<circle cx="${X(q.E)}" cy="${Y(q.p)}" r="${on ? 7 : 3.6}" fill="${on ? '#fff' : '#d9731f'}" stroke="#d9731f" stroke-width="${on ? 3 : 0}"/>`;
      });
      if (final) g += `<text class="hx-lab" x="${X(pick.E)}" y="${Y(pick.p) - 16}" text-anchor="middle" fill="#2b2b2b" font-weight="700">E = ${pick.E}</text>`;
      g = `<defs><marker id="ce-arr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8z" fill="#d9731f" fill-opacity=".5"/></marker></defs>` + g;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = g;
      if (final) out.innerHTML = `At <i>d</i> = ${d}, FIT executes <b>E = ${pick.E}</b> steps per chunk: the longest length whose predicted success S(${d}+E) stays within one standard error of the best.`;
    }
    // slide the predicted curve from the current delay to the new one, then mark the chosen E
    let dv = d, anim = 0;
    function go(nd) {
      const from = dv, t0 = performance.now(), id = ++anim, dur = 650;
      btns.forEach((x) => x.classList.toggle('on', +x.dataset.d === nd));
      const step = (now) => {
        if (id !== anim) return;
        const u = Math.min(1, (now - t0) / dur), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        dv = from + (nd - from) * e;
        if (u < 1) { draw(dv, false); RAF(step); } else { dv = d = nd; draw(); }
      };
      RAF(step);
    }
    // auto-advance d = 0 → 4 → 8 → 12 while on screen; hover pauses, a click jumps and restarts the clock
    const ORDER = [0, 4, 8, 12], DWELL = 3200;
    const box = svg.closest('.explainer') || svg;
    let seen = false, hover = false, last = performance.now();
    box.addEventListener('mouseenter', () => { hover = true; });
    box.addEventListener('mouseleave', () => { hover = false; last = performance.now(); });
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { seen = es[0].isIntersecting; last = performance.now(); }, { threshold: 0.4 }).observe(box);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setInterval(() => {
      if (!seen || hover || reduce) { last = performance.now(); return; }
      if (performance.now() - last >= DWELL) { last = performance.now(); go(ORDER[(ORDER.indexOf(d) + 1) % ORDER.length]); }
    }, 100);
    btns.forEach((b) => b.addEventListener('click', () => { last = performance.now(); go(+b.dataset.d); }));
    draw();
  }

  document.addEventListener('DOMContentLoaded', () => { handover(); chooser(); });
})();
