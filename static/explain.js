/* Two small interactive explainers. Both are illustrations; numbers on the page come from the paper. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const C = { ink: '#2b2b2b', old: '#b9b9b9', plan: '#d9731f', naive: '#c0392b', fit: '#d9731f', band: '#f3f1ec', muted: '#8a8a8a' };

  // ---------------- 1. hand-over: naive vs. corrected ----------------
  function handover() {
    const svg = document.getElementById('hx-svg');
    if (!svg) return;
    const slider = document.getElementById('hx-d'), dOut = document.getElementById('hx-dval');
    const modeBtns = document.querySelectorAll('#hx-mode button');
    const offOut = document.getElementById('hx-off');
    let mode = 'naive';

    const W = 680, H = 320, m = { l: 34, r: 24, t: 26, b: 40 };
    const t0 = 5, E = 9, Kmax = t0 + 8 + E;              // request at t0, max d = 8
    const pOld = (k) => 3.2 * k - 0.04 * k * k;            // previous chunk (planned before t0)
    const f = (j) => 2.6 * j - 0.42 * j * j;               // new chunk, relative to the state at t0

    function draw() {
      const d = +slider.value;
      dOut.textContent = d;
      const sT = pOld(t0);
      const hand = t0 + d;
      const gap = (sT + f(d)) - pOld(hand);                 // sum of (planned prefix - sent commands)
      const shift = mode === 'fit' ? gap / 2 : 0;
      const exec = [];                                      // executed positions
      for (let k = 0; k <= hand; k++) exec.push([k, pOld(k)]);
      for (let i = 1; i <= E; i++) exec.push([hand + i, pOld(hand) + shift + f(d + i) - f(d)]);
      const plan = [];
      for (let j = 0; j <= d + E; j++) plan.push([t0 + j, sT + f(j)]);
      const old = [];
      for (let k = 0; k <= Kmax; k++) old.push([k, pOld(k)]);

      const ys = [...exec, ...plan, ...old.slice(0, hand + 4)].map((p) => p[1]);
      const y0 = Math.min(...ys) - 2, y1 = Math.max(...ys) + 2;
      const X = (k) => m.l + (k / Kmax) * (W - m.l - m.r);
      const Y = (v) => H - m.b - ((v - y0) / (y1 - y0)) * (H - m.t - m.b);
      const path = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');

      const endK = hand + E;
      const endPlan = sT + f(d + E), endExec = exec[exec.length - 1][1];
      const offset = Math.abs(endPlan - endExec);
      const col = mode === 'fit' ? C.fit : C.naive;

      let g = '';
      // inference band
      g += `<rect x="${X(t0)}" y="${m.t - 6}" width="${X(hand) - X(t0)}" height="${H - m.b - m.t + 6}" fill="${C.band}"/>`;
      g += `<text class="hx-note" x="${(X(t0) + X(hand)) / 2}" y="${m.t + 6}" text-anchor="middle">${d > 1 ? 'inference' : ''}</text>`;
      // axes
      g += `<line x1="${m.l}" y1="${H - m.b}" x2="${W - m.r}" y2="${H - m.b}" class="hx-axis"/>`;
      g += `<text class="hx-ax" x="${W - m.r}" y="${H - m.b + 26}" text-anchor="end">time (control steps) →</text>`;
      g += `<text class="hx-ax" x="${m.l - 8}" y="${m.t + 4}" text-anchor="start" transform="rotate(-90 ${m.l - 14} ${m.t + 60})">position</text>`;
      // ticks: request and arrival
      [[t0, 'request'], [hand, 'chunk arrives']].forEach(([k, lab], i) => {
        g += `<line x1="${X(k)}" y1="${H - m.b}" x2="${X(k)}" y2="${H - m.b + 5}" class="hx-axis"/>`;
        g += `<text class="hx-ax" x="${X(k)}" y="${H - m.b + 18}" text-anchor="${i ? 'start' : 'end'}" dx="${i ? -4 : 4}">${lab}</text>`;
      });
      // previous chunk (faded after hand-over)
      g += `<path d="${path(old.slice(hand))}" fill="none" stroke="${C.old}" stroke-width="2" stroke-dasharray="2 5"/>`;
      // new plan: skipped prefix (light) + rest (dashed)
      g += `<path d="${path(plan.slice(0, d + 1))}" fill="none" stroke="${C.plan}" stroke-opacity=".35" stroke-width="2" stroke-dasharray="4 4"/>`;
      g += `<path d="${path(plan.slice(d))}" fill="none" stroke="${C.plan}" stroke-width="2" stroke-dasharray="6 5"/>`;
      // executed
      g += `<path d="${path(exec.slice(0, hand + 1))}" fill="none" stroke="${C.ink}" stroke-width="2.4"/>`;
      g += `<path d="${path(exec.slice(hand))}" fill="none" stroke="${col}" stroke-width="2.8"/>`;
      exec.forEach((p, i) => { g += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="${i === hand ? 4.5 : 2.6}" fill="${i > hand ? col : C.ink}"/>`; });
      // planned start vs actual start at hand-over
      g += `<circle cx="${X(hand)}" cy="${Y(sT + f(d))}" r="4.5" fill="#fff" stroke="${C.plan}" stroke-width="2"/>`;
      // offset bracket at the end
      const xo = X(endK) + 8;
      g += `<line x1="${xo}" y1="${Y(endPlan)}" x2="${xo}" y2="${Y(endExec)}" stroke="${col}" stroke-width="1.6"/>`;
      g += `<line x1="${xo - 4}" y1="${Y(endPlan)}" x2="${xo + 4}" y2="${Y(endPlan)}" stroke="${col}" stroke-width="1.6"/>`;
      g += `<line x1="${xo - 4}" y1="${Y(endExec)}" x2="${xo + 4}" y2="${Y(endExec)}" stroke="${col}" stroke-width="1.6"/>`;
      // labels
      g += `<text class="hx-lab" x="${X(t0 + 1)}" y="${Y(sT + f(1)) + 22}" fill="${C.plan}">new plan</text>`;
      g += `<text class="hx-lab" x="${X(t0 + Math.min(d, 6) + 1.5)}" y="${Y(pOld(t0 + Math.min(d, 6) + 1)) - 10}" fill="${C.muted}">previous chunk</text>`;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = g;

      offOut.innerHTML = mode === 'fit'
        ? `The first executed action absorbs half of the gap, so the <b style="color:${C.fit}">offset is halved</b>.`
        : `The executed path runs parallel to the plan but <b style="color:${C.naive}">offset</b> from it; the offset grows with <i>d</i>.`;
    }
    slider.addEventListener('input', draw);
    modeBtns.forEach((b) => b.addEventListener('click', () => {
      mode = b.dataset.mode;
      modeBtns.forEach((x) => x.classList.toggle('on', x === b));
      draw();
    }));
    draw();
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

    function draw() {
      const pts = CURVE.filter((c) => c.n - d >= 2).map((c) => ({ E: c.n - d, p: c.p, se: c.se }));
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
      if (d > 0) {
        CURVE.forEach((c) => {
          if (c.n - d >= 2) g += `<line x1="${X(c.n)}" x2="${X(c.n - d) + 5}" y1="${Y(c.p)}" y2="${Y(c.p)}" stroke="#d9731f" stroke-opacity=".25" stroke-width="1" marker-end="url(#ce-arr)"/>`;
        });
      }
      const ap = pts.map((q) => `${X(q.E)},${Y(q.p)}`).join(' ');
      g += `<polyline points="${ap}" fill="none" stroke="#d9731f" stroke-width="2.6"/>`;
      pts.forEach((q) => {
        g += `<line x1="${X(q.E)}" x2="${X(q.E)}" y1="${Y(q.p - q.se)}" y2="${Y(q.p + q.se)}" stroke="#d9731f" stroke-opacity=".5"/>`;
        g += `<circle cx="${X(q.E)}" cy="${Y(q.p)}" r="${q === pick ? 7 : 3.6}" fill="${q === pick ? '#fff' : '#d9731f'}" stroke="#d9731f" stroke-width="${q === pick ? 3 : 0}"/>`;
      });
      g += `<text class="hx-lab" x="${X(pick.E)}" y="${Y(pick.p) - 16}" text-anchor="middle" fill="#2b2b2b" font-weight="700">E = ${pick.E}</text>`;
      g = `<defs><marker id="ce-arr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8z" fill="#d9731f" fill-opacity=".5"/></marker></defs>` + g;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = g;
      out.innerHTML = `At <i>d</i> = ${d}, FIT executes <b>E = ${pick.E}</b> steps per chunk: the longest length whose predicted success S(${d}+E) stays within one standard error of the best.`;
    }
    btns.forEach((b) => b.addEventListener('click', () => {
      d = +b.dataset.d;
      btns.forEach((x) => x.classList.toggle('on', x === b));
      draw();
    }));
    draw();
  }

  document.addEventListener('DOMContentLoaded', () => { handover(); chooser(); });
})();
