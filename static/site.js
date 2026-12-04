// FIT project page: results explorer, lazy video playback, small UI touches.
(function () {
  'use strict';

  // ---------- Table 1 of the paper: success (%) and equivalent inference calls per episode,
  // averaged over delays. mid: call-count midpoint (±1 call); adapted: adapted to asynchronous execution.
  const POLICIES = [
    { key: 'xwam', name: 'X-WAM', bench: 'RoboCasa' },
    { key: 'cosmos', name: 'Cosmos Policy', bench: 'LIBERO-10' },
    { key: 'groot', name: 'GR00T N1.5', bench: 'LIBERO-10' },
    { key: 'pi05', name: 'π0.5', bench: 'LIBERO-10' },
    { key: 'smol', name: 'SmolVLA', bench: 'LIBERO-10' },
    { key: 'act', name: 'ACT', bench: 'LIBERO-10' }
  ];
  // kind: def | prior | fit | conc
  const METHODS = [
    { name: 'Official default', short: 'Default', kind: 'def',
      v: [[70.6, 22.8], [92.2, 26.2], [64.9, 32.8], [90.2, 57.5], [30.4, 122], [29.7, 17.4]] },
    { name: 'TE', short: 'TE', kind: 'prior',
      v: [[72.6, 347], [90.9, 278], [65.7, 354], [92.7, 277], [34.8, 442], [28.8, 451]] },
    { name: 'RTC', short: 'RTC', kind: 'prior',
      v: [[68.4, 113], [89.9, 692], [66.7, 236], [92.0, 384], [36.7, 346], null] },
    { name: 'AutoHorizon', short: 'AH', kind: 'prior', mid: true, adaptedX: true,
      v: [[69.4, 16.9], [92.2, 28.4], [70.9, 65.2], [91.8, 37.1], [30.4, 149], null] },
    { name: 'FIT (ours)', short: 'FIT', kind: 'fit',
      v: [[76.9, 18.0], [97.2, 24.7], [72.8, 30.5], [92.8, 35.5], [30.9, 21.7], [51.2, 26.6]] },
    { name: 'ChunkTrust', short: 'CT', kind: 'conc', mid: true, adaptedX: true,
      v: [[70.0, 76.6], [92.9, 176], [68.4, 71.4], [92.5, 125], [22.6, 54.2], null] },
    { name: 'FreeBar', short: 'FB', kind: 'conc', adaptedX: true,
      v: [[71.2, 45.5], [92.8, 37.1], [67.3, 47.4], [92.7, 38.0], [25.4, 35.7], null] }
  ];
  // Best entries in the upper block (official default, prior methods, FIT), as bolded in the paper.
  const BOLD = {
    xwam: { s: 'FIT', c: 'AH' }, cosmos: { s: 'FIT', c: 'FIT' }, groot: { s: 'FIT', c: 'FIT' },
    pi05: { s: 'FIT', c: 'FIT' }, smol: { s: 'RTC', c: 'FIT' }, act: { s: 'FIT', c: 'Default' }
  };

  const fmt = (x) => (x >= 100 ? String(Math.round(x)) : x.toFixed(1));

  function buildTable() {
    const t = document.getElementById('res-table');
    if (!t) return;
    let h = '<thead><tr><th rowspan="2">Method</th>';
    POLICIES.forEach((p, i) => { h += `<th colspan="2" data-col="${i}">${p.name}<span class="bench">${p.bench}</span></th>`; });
    h += '</tr><tr>';
    POLICIES.forEach((p, i) => { h += `<th data-col="${i}">Succ.↑</th><th data-col="${i}">Calls↓</th>`; });
    h += '</tr></thead><tbody>';
    const row = (m) => {
      let r = `<tr class="${m.kind === 'fit' ? 'fit' : m.kind === 'conc' ? 'conc' : ''}"><td>${m.name}</td>`;
      m.v.forEach((v, i) => {
        const b = BOLD[POLICIES[i].key];
        if (!v) { r += `<td class="na" data-col="${i}">n/a</td><td class="na" data-col="${i}">n/a</td>`; return; }
        const sb = m.kind !== 'conc' && b.s === m.short ? ' b' : '';
        const cb = m.kind !== 'conc' && b.c === m.short ? ' b' : '';
        const adapt = m.adaptedX && i === 0 ? '<sup>‡</sup>' : '';
        const mid = m.mid ? '<sup>†</sup>' : '';
        r += `<td class="${sb.trim()}" data-col="${i}">${fmt(v[0])}${adapt}</td><td class="${cb.trim()}" data-col="${i}">${fmt(v[1])}${mid}</td>`;
      });
      return r + '</tr>';
    };
    h += row(METHODS[0]);
    h += `<tr class="grp"><td colspan="13">Prior methods</td></tr>`;
    METHODS.filter((m) => m.kind === 'prior').forEach((m) => { h += row(m); });
    h += row(METHODS.find((m) => m.kind === 'fit'));
    h += `<tr class="grp"><td colspan="13">Concurrent work, for reference</td></tr>`;
    METHODS.filter((m) => m.kind === 'conc').forEach((m) => { h += row(m); });
    t.innerHTML = h + '</tbody>';
  }

  // ---------- scatter: success vs. equivalent calls (log scale) ----------
  const COLORS = { def: '#2f6fd6', prior: '#8a8f98', conc: '#8a8f98', fit: '#d9731f' };

  function niceTicks(lo, hi) {
    const span = hi - lo;
    const step = span > 30 ? 10 : span > 12 ? 5 : span > 6 ? 2 : 1;
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(v);
    return out;
  }

  function drawChart(idx) {
    const svg = document.getElementById('res-chart');
    if (!svg) return;
    const W = 640, H = 400, m = { l: 56, r: 22, t: 18, b: 48 };
    const pts = METHODS.map((mm) => ({ m: mm, v: mm.v[idx] })).filter((p) => p.v);
    const xs = pts.map((p) => p.v[1]), ys = pts.map((p) => p.v[0]);
    const lx0 = Math.log10(Math.min(...xs) / 1.6), lx1 = Math.log10(Math.max(...xs) * 1.6);
    const yPad = Math.max(2.5, (Math.max(...ys) - Math.min(...ys)) * 0.18);
    const y0 = Math.floor(Math.min(...ys) - yPad), y1 = Math.ceil(Math.max(...ys) + yPad);
    const X = (c) => m.l + (Math.log10(c) - lx0) / (lx1 - lx0) * (W - m.l - m.r);
    const Y = (s) => H - m.b - (s - y0) / (y1 - y0) * (H - m.t - m.b);
    let g = '';
    // grid + axes
    const yt = niceTicks(y0, y1);
    g += '<g class="grid">' + yt.map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>`).join('') + '</g>';
    const xt = [10, 20, 30, 50, 100, 200, 300, 500, 1000].filter((v) => Math.log10(v) >= lx0 && Math.log10(v) <= lx1);
    g += '<g class="axis">';
    g += `<line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}"/>`;
    g += `<line x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${H - m.b}"/>`;
    g += yt.map((v) => `<text x="${m.l - 10}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('');
    g += xt.map((v) => `<line x1="${X(v)}" x2="${X(v)}" y1="${H - m.b}" y2="${H - m.b + 5}"/><text x="${X(v)}" y="${H - m.b + 20}" text-anchor="middle">${v}</text>`).join('');
    g += '</g>';
    g += `<text class="axis-title" x="${(m.l + W - m.r) / 2}" y="${H - 8}" text-anchor="middle">equivalent inference calls per episode (log scale) →</text>`;
    g += `<text class="axis-title" transform="translate(16 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">success (%) ↑</text>`;
    // dominated region of FIT: at least as many calls and no higher success
    const fit = pts.find((p) => p.m.kind === 'fit');
    g += `<rect x="${X(fit.v[1])}" y="${Y(fit.v[0])}" width="${W - m.r - X(fit.v[1])}" height="${H - m.b - Y(fit.v[0])}" fill="#d9731f" opacity=".08"/>`;
    g += `<line x1="${X(fit.v[1])}" x2="${W - m.r}" y1="${Y(fit.v[0])}" y2="${Y(fit.v[0])}" stroke="#d9731f" stroke-opacity=".35" stroke-dasharray="3 4"/>`;
    g += `<line x1="${X(fit.v[1])}" x2="${X(fit.v[1])}" y1="${Y(fit.v[0])}" y2="${H - m.b}" stroke="#d9731f" stroke-opacity=".35" stroke-dasharray="3 4"/>`;
    // points
    const placed = [];
    const order = pts.slice().sort((a, b) => (a.m.kind === 'fit') - (b.m.kind === 'fit'));
    order.forEach((p) => {
      const cx = X(p.v[1]), cy = Y(p.v[0]), col = COLORS[p.m.kind];
      if (p.m.kind === 'fit') {
        const R = 11, r = 4.6;
        let d = '';
        for (let k = 0; k < 10; k++) {
          const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r : R;
          d += (k ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1);
        }
        g += `<path d="${d}Z" fill="${col}" stroke="#fff" stroke-width="1.5"><title>FIT: ${p.v[0]}% · ${p.v[1]} calls</title></path>`;
      } else if (p.m.kind === 'conc') {
        g += `<circle cx="${cx}" cy="${cy}" r="6" fill="#fff" stroke="${col}" stroke-width="2"><title>${p.m.name}: ${p.v[0]}% · ${p.v[1]} calls</title></circle>`;
      } else {
        g += `<circle cx="${cx}" cy="${cy}" r="6.2" fill="${col}" stroke="#fff" stroke-width="1.5"><title>${p.m.name}: ${p.v[0]}% · ${p.v[1]} calls</title></circle>`;
      }
      placed.push({ x: cx, y: cy, p });
    });
    // labels with simple collision avoidance
    const boxes = placed.map((q) => ({ x0: q.x - 8, x1: q.x + 8, y0: q.y - 8, y1: q.y + 8 }));
    const overlaps = (b) => boxes.some((o) => !(b.x1 < o.x0 || b.x0 > o.x1 || b.y1 < o.y0 || b.y0 > o.y1));
    placed.sort((a, b) => (b.p.m.kind === 'fit') - (a.p.m.kind === 'fit')).forEach((q) => {
      const label = q.p.m.short;
      const w = label.length * 7.4 + 4, h = 14;
      const cands = [[12, 4, 'start'], [-12, 4, 'end'], [0, -13, 'middle'], [0, 21, 'middle'], [12, -9, 'start'], [-12, -9, 'end'], [12, 17, 'start'], [-12, 17, 'end']];
      let pick = cands[0];
      for (const c of cands) {
        const x0 = c[2] === 'start' ? q.x + c[0] : c[2] === 'end' ? q.x + c[0] - w : q.x - w / 2;
        const b = { x0, x1: x0 + w, y0: q.y + c[1] - 11, y1: q.y + c[1] - 11 + h };
        if (b.x0 < m.l + 2 || b.x1 > W - 2 || b.y0 < 2 || b.y1 > H - m.b - 2) continue;
        if (!overlaps(b)) { pick = c; boxes.push(b); break; }
      }
      const cls = q.p.m.kind === 'fit' ? 'pt-label fit' : q.p.m.kind === 'conc' ? 'pt-label conc' : 'pt-label';
      g += `<text class="${cls}" x="${q.x + pick[0]}" y="${q.y + pick[1]}" text-anchor="${pick[2]}">${label}</text>`;
    });
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = g;

    // summary
    const def = METHODS[0].v[idx];
    const f = METHODS.find((mm) => mm.kind === 'fit').v[idx];
    const ds = f[0] - def[0];
    const dc = (f[1] - def[1]) / def[1] * 100;
    const P = POLICIES[idx];
    const el = (id) => document.getElementById(id);
    el('sum-policy').textContent = `${P.name} · ${P.bench}`;
    el('sum-ds').innerHTML = `${ds >= 0 ? '+' : '−'}${Math.abs(ds).toFixed(1)}<span class="unit"> pp</span>`;
    el('sum-dc').innerHTML = `${dc >= 0 ? '+' : '−'}${Math.abs(dc).toFixed(0)}<span class="unit">%</span>`;
    el('sum-text').innerHTML = NOTES[P.key];

    document.querySelectorAll('#res-table [data-col]').forEach((c) => {
      c.classList.toggle('col-on', +c.dataset.col === idx);
    });
  }

  const NOTES = {
    xwam: 'FIT raises the world action model’s success by 6.3 points over the official default while using 21% fewer inference calls.',
    cosmos: 'FIT reaches the highest success (97.2%) with the fewest equivalent calls.',
    groot: 'FIT reaches the highest success (72.8%) with the fewest equivalent calls.',
    pi05: 'π0.5’s synchronous curve is flat at long windows, so FIT executes longer chunks: equivalent calls fall by 38%.',
    smol: 'SmolVLA’s synchronous curve is flat at long windows; FIT cuts equivalent calls by 82%. Its success is below TE and RTC.',
    act: 'ACT’s synchronous curve peaks below its default window end, so FIT shortens execution: +21.5 points, with more calls.'
  };

  function initExplorer() {
    buildTable();
    const tabs = document.getElementById('res-tabs');
    if (!tabs) return;
    tabs.innerHTML = POLICIES.map((p, i) => `<button class="tab${i ? '' : ' on'}" data-i="${i}" role="tab">${p.name}<small>${p.bench}</small></button>`).join('');
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('.tab');
      if (!b) return;
      tabs.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t === b));
      drawChart(+b.dataset.i);
    });
    drawChart(0);
  }

  // ---------- videos: play only while visible ----------
  function initVideos() {
    const vids = document.querySelectorAll('video[data-auto]');
    if (!('IntersectionObserver' in window)) { vids.forEach((v) => { v.preload = 'auto'; v.play().catch(() => {}); }); return; }
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => {
        const v = e.target;
        if (e.isIntersecting) {
          if (v.preload !== 'auto') { v.preload = 'auto'; }
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      });
    }, { threshold: 0.25 });
    vids.forEach((v) => io.observe(v));
  }

  // ---------- reveal on scroll, nav highlighting, topbar ----------
  function initUI() {
    const rv = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.08 });
      rv.forEach((el) => io.observe(el));
    } else { rv.forEach((el) => el.classList.add('in')); }

    const bar = document.querySelector('.topbar');
    const links = [...document.querySelectorAll('.topnav a')];
    const secs = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    const onScroll = () => {
      bar.classList.toggle('scrolled', window.scrollY > 8);
      let cur = null;
      secs.forEach((s) => { if (s.getBoundingClientRect().top < 140) cur = s.id; });
      links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + cur));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const copy = document.getElementById('copy-bib');
    if (copy) copy.addEventListener('click', () => {
      const txt = document.getElementById('bibtex').innerText;
      navigator.clipboard.writeText(txt).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); });
    });
  }

  document.addEventListener('DOMContentLoaded', () => { initExplorer(); initVideos(); initUI(); });
})();
