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
    g += `<rect x="${X(fit.v[1])}" y="${Y(fit.v[0])}" width="${W - m.r - X(fit.v[1])}" height="${H - m.b - Y(fit.v[0])}" fill="#d9731f" opacity=".13"/>`;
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

    document.querySelectorAll('#res-list .res-row').forEach((r) => r.classList.toggle('on', +r.dataset.i === idx));
    const why = document.getElementById('res-why'); if (why) why.textContent = NOTES[POLICIES[idx].key] || '';

    document.querySelectorAll('#res-table [data-col]').forEach((c) => {
      c.classList.toggle('col-on', +c.dataset.col === idx);
    });
  }

  const NOTES = {
    smol: 'Flat curve: FIT saves calls; TE and RTC reach higher success.',
    act: 'Curve peaks early: FIT shortens execution.'
  };

  function initExplorer() {
    buildTable();
    const list = document.getElementById('res-list');
    if (!list) return;
    const sgn = (x, d) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
    const fitM = METHODS.find((mm) => mm.kind === 'fit');
    list.innerHTML = POLICIES.map((p, i) => {
      const def = METHODS[0].v[i], f = fitM.v[i];
      const ds = f[0] - def[0], dc = (f[1] - def[1]) / def[1] * 100;
      return `<button class="res-row" data-i="${i}" role="tab"><span class="nm">${p.name}<small>${p.bench}</small></span>` +
        `<span class="ds ${ds >= 0 ? 'up' : 'dn'}">${sgn(ds, 1)}<small> pp</small></span>` +
        `<span class="dc ${dc <= 0 ? 'up' : 'dn'}">${sgn(dc, 0)}<small>%</small></span></button>`;
    }).join('');
    list.querySelectorAll('.res-row').forEach((r) => { const i = document.createElement('i'); i.className = 'bar'; r.appendChild(i); });
    // auto-advance through the six policies while the chart is on screen; a click restarts the clock
    const DWELL = 2800;
    let cur = 0, t0 = performance.now(), visible = false, hover = false;
    const box = list.closest('.row') || list;
    const show = (i) => {
      cur = i; t0 = performance.now(); box.dataset.el = 0;
      list.querySelectorAll('.bar').forEach((x) => { x.style.width = '0'; });
      const svg = document.getElementById('res-chart');
      svg.classList.add('swap');
      setTimeout(() => { drawChart(i); svg.classList.remove('swap'); }, 160);
    };
    list.addEventListener('click', (e) => {
      const b = e.target.closest('.res-row');
      if (b) show(+b.dataset.i);
    });
    box.addEventListener('mouseenter', () => { hover = true; });
    box.addEventListener('mouseleave', () => { hover = false; t0 = performance.now() - (+box.dataset.el || 0); });
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; t0 = performance.now(); }, { threshold: 0.4 }).observe(box);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => {
      const el = performance.now() - t0;
      if (hover || !visible || reduce) { t0 = performance.now() - (+box.dataset.el || 0); }
      else {
        box.dataset.el = el;
        const bar = list.querySelector('.res-row.on .bar');
        if (bar) bar.style.width = Math.min(100, el / DWELL * 100) + '%';
        if (el >= DWELL) show((cur + 1) % POLICIES.length);
      }
      setTimeout(tick, 50);
    };
    drawChart(0); tick();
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
    // every section maps to one nav item; sections without their own item belong to the one before
    const secs = [...document.querySelectorAll('main section[id]')];
    const hrefs = new Set(links.map((a) => a.getAttribute('href').slice(1)));
    const owner = {};
    let last = null;
    secs.forEach((s) => { if (hrefs.has(s.id)) last = s.id; owner[s.id] = last; });
    const onScroll = () => {
      if (!bar) return;
      bar.classList.toggle('scrolled', window.scrollY > 8);
      let cur = null;
      const line = Math.min(window.innerHeight * 0.4, 320);
      secs.forEach((s) => { if (s.getBoundingClientRect().top < line) cur = owner[s.id]; });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = owner[secs[secs.length - 1].id];
      links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + cur));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const copy = document.getElementById('copy-bib');
    if (copy) copy.addEventListener('click', () => {
      const txt = document.getElementById('bibtex-text').innerText;
      navigator.clipboard.writeText(txt).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); });
    });
  }


  // ---------- simulation clip viewer: advances on its own ----------
  function initViewer() {
    const v = document.getElementById('sim-video'), cap = document.getElementById('sim-cap');
    if (!v) return;
    const thumbs = [...document.querySelectorAll('.thumbs .thumb')];
    thumbs.forEach((b) => { const bar = document.createElement('i'); bar.className = 'bar'; b.appendChild(bar); });
    let cur = 0, visible = false;
    const select = (n, play) => {
      cur = (n + thumbs.length) % thumbs.length;
      const b = thumbs[cur], key = b.dataset.clip;
      thumbs.forEach((x) => { x.classList.toggle('on', x === b); x.querySelector('.bar').style.width = '0'; });
      v.poster = 'static/img/' + key + '.jpg';
      v.querySelector('source').src = 'static/video/' + key + '.mp4';
      v.load();
      cap.innerHTML = b.dataset.cap;
      if (play) v.play().catch(() => {});
    };
    thumbs.forEach((b, n) => b.addEventListener('click', () => select(n, true)));
    let advancing = false;
    const next = () => { if (advancing) return; advancing = true; select(cur + 1, visible); setTimeout(() => { advancing = false; }, 800); };
    v.addEventListener('ended', next);
    v.addEventListener('timeupdate', () => {
      if (!v.duration) return;
      thumbs[cur].querySelector('.bar').style.width = (100 * v.currentTime / v.duration).toFixed(1) + '%';
      if (v.duration - v.currentTime < 0.12 && !v.paused) next();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => es.forEach((e) => {
        visible = e.isIntersecting;
        if (visible) { if (v.preload === 'none') v.preload = 'auto'; v.play().catch(() => {}); } else v.pause();
      }), { threshold: 0.3 }).observe(v);
    }
  }

  document.addEventListener('DOMContentLoaded', () => { initExplorer(); initVideos(); initUI(); initViewer(); });
})();

/* v23: first screen fits the window; reveal on scroll */
(function () {
  const RATIO = 1680 / 632;
  function fitHero() {
    const top = document.querySelector('.top'), demo = top && top.querySelector('.demo'), frame = demo && demo.querySelector('.demo-frame');
    if (!top || !frame) return;
    const maxW = Math.min(1240, document.documentElement.clientWidth - 48);
    if (window.innerWidth <= 700) { demo.style.maxWidth = ''; return; }
    for (let i = 0; i < 2; i++) {            // text may rewrap once the width changes
      const ct = getComputedStyle(top), hero = top.querySelector('.hero');
      const other = (hero ? hero.offsetHeight : 0) + parseFloat(getComputedStyle(demo).marginTop) + demo.offsetHeight - frame.offsetHeight
        + parseFloat(ct.paddingTop) + parseFloat(ct.paddingBottom);
      const w = Math.floor((window.innerHeight - other) * RATIO);
      demo.style.maxWidth = Math.max(520, Math.min(maxW, w)) + 48 + 'px';
    }
  }
  // every band = one screen: shrink its elastic media until the content fits the window
  const ELASTIC = { rollouts: ['.stage-main'], real: ['.real-clip'], why: ['.col-vis video'], handover: ['.explainer.panel'],
    length: ['.explainer.panel'], results: ['.chart-card'], serving: ['.col-vis video'], video: ['.stage-player'] };
  function fitBands() {
    const desk = window.innerWidth > 960;
    Object.keys(ELASTIC).forEach((id) => {
      const band = document.getElementById(id); if (!band) return;
      const els = ELASTIC[id].map((q) => band.querySelector(q)).filter(Boolean);
      els.forEach((e) => { e.style.maxWidth = ''; e.classList.toggle('elastic', desk); });
      if (!desk || !els.length) return;
      const inner = band.querySelector('.inner'), cs = getComputedStyle(band);
      const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      for (let i = 0; i < 6; i++) {
        const over = inner.offsetHeight + pad - window.innerHeight;
        if (over <= 1) break;
        const w = els[0].getBoundingClientRect().width;
        const h = els.reduce((a, e) => a + e.getBoundingClientRect().height, 0);
        if (!w || !h) break;
        const nw = Math.max(380, Math.floor(w - over * (w / h) - 2));
        if (nw >= w - 1) break;
        els.forEach((e) => { e.style.maxWidth = nw + 'px'; });
      }
    });
  }
  function reveal() {
    const sel = ['.intro .row > *', '.band .row > *', '.stage > *:not(.num)', '.stage .num', '.head-row > *', '.r-chart > *', '.real-row > *', '.table-fold'];
    const els = [];
    sel.forEach((s) => document.querySelectorAll(s).forEach((el) => { if (!els.includes(el)) els.push(el); }));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    els.forEach((el) => {
      const sib = el.parentElement ? [...el.parentElement.children].filter((c) => els.includes(c)) : [el];
      el.classList.add('reveal');
      el.style.transitionDelay = Math.min(sib.indexOf(el), 3) * 0.12 + 's';
    });
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach((el) => io.observe(el));
  }
  document.addEventListener('DOMContentLoaded', () => {
    let touched = false;
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((ev) => window.addEventListener(ev, () => { touched = true; }, { once: true, passive: true }));
    const jump = () => {                    // re-align a #hash target once the hero has its final height
      if (touched || !location.hash) return;
      const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
    };
    const refit = () => { fitHero(); fitBands(); jump(); };
    // a "next page" arrow at the foot of every full-screen section, like the one on the first screen
    const bands = [...document.querySelectorAll('main > section.band')];
    bands.forEach((b, i) => {
      const nx = bands[i + 1];
      if (!nx || !nx.id || nx.id === 'cite') return;
      const a = document.createElement('a');
      a.className = 'cue'; a.href = '#' + nx.id; a.setAttribute('aria-label', 'Next section');
      a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
      b.appendChild(a);
    });
    refit(); reveal();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
    window.addEventListener('load', () => { refit(); setTimeout(jump, 120); });
    let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { fitHero(); fitBands(); }, 60); });
  });
})();

/* hero: "Finished" badges appear when each robot completes its task (times read off the clip) */
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const v = document.querySelector('.demo-frame video'), bs = document.querySelectorAll('.demo-frame .done');
    if (!v || !bs.length) return;
    const upd = () => bs.forEach((b) => b.classList.toggle('show', v.currentTime >= +b.dataset.t && v.currentTime < v.duration - 0.15));
    v.addEventListener('timeupdate', upd); v.addEventListener('seeked', upd);
  });
})();

/* hero: official-default tiles light up during each inference (red bands of the trial speed plot); the count accumulates */
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const v = document.querySelector('.demo-frame video'), cs = [...document.querySelectorAll('.demo-frame .stall')];
    if (!v || !cs.length) return;
    const rings = cs.map((c) => document.querySelector(`.demo-frame .inf-ring[data-col="${c.dataset.col}"]`));
    const P = cs.map((c) => c.dataset.p.split(';').map((s) => s.split(',').map(Number)));
    const fin = cs.map((c) => { const d = document.querySelector(`.demo-frame .done[data-row="0"][data-col="${c.dataset.col}"]`); return d ? +d.dataset.t : Infinity; });
    const upd = () => {
      const t = v.currentTime, wrap = v.duration && t >= v.duration - 0.15;
      cs.forEach((c, i) => {
        let n = 0, hit = false;
        for (const [a, b] of P[i]) { if (t >= a) n++; if (t >= a && t < b) hit = true; }
        c.classList.toggle('on', n > 0 && !wrap); c.classList.toggle('hit', hit); c.classList.toggle('end', t >= fin[i]); if (rings[i]) rings[i].classList.toggle('hit', hit && !wrap);
        c.querySelector('b').textContent = '×' + n;
      });
    };
    const loop = () => { upd(); if (!v.paused) (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(loop) : requestAnimationFrame(loop)); };
    v.addEventListener('play', loop); v.addEventListener('seeked', upd); v.addEventListener('timeupdate', upd);
  });
})();

/* real-robot button clip: outcome badges appear at the trial's end */
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const v = document.querySelector('#real .real-clip video'), bs = document.querySelectorAll('#real .rc-badge');
    if (!v || !bs.length) return;
    const upd = () => bs.forEach((b) => b.classList.toggle('show', v.currentTime >= +b.dataset.t && v.currentTime < v.duration - 0.15));
    v.addEventListener('timeupdate', upd); v.addEventListener('seeked', upd);
  });
})();
