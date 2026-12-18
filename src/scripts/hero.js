// Hero figure: a schematic colour–mass diagram. On load, a population of
// galaxies quenches from the blue cloud across the green valley to the red sequence.
(() => {
  const plot = document.querySelector('.plot');
  const svg = plot.querySelector('svg');
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = getComputedStyle(document.documentElement);
  const rgb = v => { const h = css.getPropertyValue(v).trim().slice(1); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const BLUE = rgb('--blue'), GREEN = rgb('--green'), RED = rgb('--red');
  const INK = css.getPropertyValue('--ink').trim();
  const X = [7.5, 12], Y = [0.6, 3.2];  // log stellar mass, u−r colour

  // Seeded RNG so the figure is identical on every visit
  let seed = 2027;
  const rand = () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // Truncated normal, by rejection (clamping would pile points up at the limits)
  const normal = (mu, sd, lo, hi) => { let v; do v = mu + sd * gauss(); while (v < lo || v > hi); return v; };
  const blueCloud = m => 1.25 + 0.22 * (m - 9);
  const redSeq = m => 2.45 + 0.08 * (m - 10.5);

  // Each galaxy moves from (m0, c0) to (m1, c1); q is the tint, 0 = blue, 1 = red
  const gals = [];
  const still = (m, c, q, agn) => gals.push({ m0: m, c0: c, m1: m, c1: c, q0: q, q1: q, agn });
  for (let i = 0; i < 430; i++) {
    const m = 7.6 + 3.4 * rand() ** 1.4;
    still(m, blueCloud(m) + 0.17 * gauss(), 0, rand() < 0.03);
  }
  for (let i = 0; i < 180; i++) {
    const m = normal(10.95, 0.35, 9.6, 11.8);
    still(m, redSeq(m) + 0.07 * gauss(), 1, rand() < 0.04);
  }
  for (let i = 0; i < 45; i++) {
    const m = normal(10.5, 0.35, 9.6, 11.4), q = 0.3 + 0.4 * rand();
    still(m, blueCloud(m) + q * (redSeq(m) - blueCloud(m)) + 0.06 * gauss(), q, rand() < 0.35);
  }
  for (let i = 0; i < 110; i++) {
    const m0 = normal(10.4, 0.3, 9.8, 11.1), m1 = m0 + 0.2 * rand();
    gals.push({ m0, c0: blueCloud(m0) + 0.12 * gauss(), m1, c1: redSeq(m1) + 0.07 * gauss(),
                q0: 0, q1: 1, agn: rand() < 0.15, mover: true, delay: rand() });
  }

  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const tint = q => `rgb(${(q < 0.5 ? mix(BLUE, GREEN, q * 2) : mix(GREEN, RED, q * 2 - 1)).join()})`;
  const ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  const el = (name, attrs, parent) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return parent.appendChild(n);
  };

  let raf = 0, size = '';
  function render(animate) {
    cancelAnimationFrame(raf);
    const box = plot.getBoundingClientRect(), w = box.width, h = box.height;
    if (!w || !h) return;
    size = `${w}x${h}`;
    const ps = getComputedStyle(plot), px_ = p => parseFloat(ps.getPropertyValue(p));
    const ml = px_('--ml'), mr = px_('--mr'), mt = px_('--mt'), mb = px_('--mb');
    const pw = w - ml - mr, ph = h - mt - mb;
    const sx = m => ml + (m - X[0]) / (X[1] - X[0]) * pw;
    const sy = c => mt + (1 - (c - Y[0]) / (Y[1] - Y[0])) * ph;

    // Leave room for the title and caption overlaid on the plot
    const keep = [...document.querySelectorAll('[data-keepout]')].map(e => e.getBoundingClientRect())
      .map(r => [r.left - box.left - 12, r.right - box.left + 12, r.top - box.top - 12, r.bottom - box.top + 12]);
    const free = (x, y) => x > ml + 4 && x < ml + pw - 4 && y > mt + 4 && y < mt + ph - 4
      && !keep.some(([x0, x1, y0, y1]) => x > x0 && x < x1 && y > y0 && y < y1);

    svg.replaceChildren();
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    // Axes: boxed, inward ticks on all four sides
    const ax = el('g', { stroke: INK, 'stroke-width': 1 }, svg);
    const labels = el('g', {}, svg);
    el('rect', { x: ml, y: mt, width: pw, height: ph, fill: 'none' }, ax);
    for (let i = 30; i <= 48; i++) {
      const x = sx(i / 4), major = i % 4 === 0, L = major ? 8 : 4;
      el('line', { x1: x, x2: x, y1: mt + ph, y2: mt + ph - L }, ax);
      el('line', { x1: x, x2: x, y1: mt, y2: mt + L }, ax);
      if (major) el('text', { x, y: mt + ph + 20, 'text-anchor': 'middle' }, labels).textContent = i / 4;
    }
    for (let i = 6; i <= 32; i++) {
      const y = sy(i / 10), major = i % 5 === 0, L = major ? 8 : 4;
      el('line', { x1: ml, x2: ml + L, y1: y, y2: y }, ax);
      el('line', { x1: ml + pw, x2: ml + pw - L, y1: y, y2: y }, ax);
      if (major) el('text', { x: ml - 8, y: y + 5, 'text-anchor': 'end' }, labels).textContent = (i / 10).toFixed(1);
    }
    el('text', { x: ml + pw / 2, y: h - 8, 'text-anchor': 'middle', class: 'axis-title' }, labels).innerHTML =
      'log <tspan font-style="italic">M</tspan><tspan baseline-shift="sub" font-size="70%">⋆</tspan>' +
      ' / M<tspan baseline-shift="sub" font-size="70%">☉</tspan>';
    el('text', { transform: `translate(${ml - 42} ${mt + ph / 2}) rotate(-90)`, 'text-anchor': 'middle', class: 'axis-title' }, labels).innerHTML =
      '<tspan font-style="italic">u</tspan> − <tspan font-style="italic">r</tspan>';

    // Galaxies
    const r = clamp(w / 400, 2, 3.1);
    const dots = el('g', { 'fill-opacity': 0.8 }, svg);
    const rings = el('g', { fill: 'none', stroke: INK, 'stroke-width': 1 }, svg);
    const nodes = [];
    for (const g of gals) {
      const x0 = sx(g.m0), y0 = sy(g.c0), x1 = sx(g.m1), y1 = sy(g.c1);
      if (!free(x0, y0) || !free(x1, y1) || !free((x0 + x1) / 2, (y0 + y1) / 2)) continue;
      const dot = el('circle', { r }, dots);
      const ring = (g.agn || g.mover) ? el('circle', { r: r * 2.3 }, rings) : null;
      nodes.push({ g, dot, ring, x0, y0, x1, y1 });
    }
    const draw = (n, t) => {
      const x = n.x0 + (n.x1 - n.x0) * t, y = n.y0 + (n.y1 - n.y0) * t;
      n.dot.setAttribute('cx', x); n.dot.setAttribute('cy', y);
      n.dot.setAttribute('fill', tint(n.g.q0 + (n.g.q1 - n.g.q0) * t));
      if (!n.ring) return;
      n.ring.setAttribute('cx', x); n.ring.setAttribute('cy', y);
      // Movers light up as AGN while crossing the green valley
      const o = n.g.mover ? Math.max(Math.sin(Math.PI * t), n.g.agn ? t : 0) : 1;
      n.ring.setAttribute('stroke-opacity', o.toFixed(3));
    };
    nodes.forEach(n => draw(n, animate ? 0 : 1));
    if (!animate) return;

    const movers = nodes.filter(n => n.g.mover);
    const start = performance.now() + 600, dur = 1800, spread = 1800;
    const step = now => {
      let done = true;
      for (const n of movers) {
        const t = clamp((now - start - n.g.delay * spread) / dur, 0, 1);
        if (t < 1) done = false;
        draw(n, ease(t));
      }
      if (!done) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  // Wait briefly for web fonts (they set the title's size); redraw if they arrive late
  let first = true, started = false, timer;
  const start = () => { if (!started) { started = true; render(!reduce); } };
  new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (first) {
      first = false;
      document.fonts.ready.then(() => started ? render(false) : start());
      setTimeout(start, 800);
      return;
    }
    if (`${width}x${height}` === size) return;
    clearTimeout(timer);
    timer = setTimeout(() => render(false), 150);
  }).observe(plot);
})();
