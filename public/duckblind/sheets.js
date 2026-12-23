// Duck Blind Configurator: the three dimensioned drawings of a configured blind, as lists of lines, shapes
// and text that the page turns into SVG and the PDF sheet turns into PDF, so both show the same drawing.
// Also the PDF sheet itself, written here with the standard Helvetica fonts and no library.
// Pure: no page, no storage. Loaded by /duckblind/index.html as window.BlindSheets (after blind.js) and by
// scripts/duckblind-self-test.js through require.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./blind.js'));
  else root.BlindSheets = factory(root.Blind);
})(typeof self !== 'undefined' ? self : this, function (B) {
  'use strict';
  const R = B.R;

  // ---------- a sheet: inches in, drawing units out, with y running down the sheet ----------
  function sheet(x0, x1, y0, y1, pad) {
    const w = x1 - x0 + pad.l + pad.r, h = y1 - y0 + pad.t + pad.b;
    const X = (x) => x - x0 + pad.l, Y = (y) => y1 - y + pad.t;
    const fs = Math.max(4.6, w / (pad.fit || 56)), items = [];
    const api = {
      w, h, fs,
      poly: (pts, s) => { items.push({ k: 'poly', pts: pts.map((p) => [X(p[0]), Y(p[1])]), s }); },
      line: (a, b, s) => { items.push({ k: 'line', a: [X(a[0]), Y(a[1])], b: [X(b[0]), Y(b[1])], s }); },
      text: (p, t, o) => { o = o || {}; items.push({ k: 'text', p: [X(p[0]), Y(p[1])], t: String(t), size: fs * (o.scale || 1), anchor: o.anchor || 'middle', rot: o.rot || 0, quiet: !!o.quiet }); },
      // A dimension between a and b, drawn dist away from them along the unit normal n.
      dim: (a, b, n, dist, label) => {
        const a2 = [a[0] + n[0] * dist, a[1] + n[1] * dist], b2 = [b[0] + n[0] * dist, b[1] + n[1] * dist];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
        const ext = (p, q) => api.line([p[0] + n[0] * 2, p[1] + n[1] * 2], [q[0] + n[0] * 2.5, q[1] + n[1] * 2.5], 'dim');
        if (dist > 3) { ext(a, a2); ext(b, b2); }
        api.line(a2, b2, 'dim');
        [a2, b2].forEach((p) => api.line([p[0] - (u[0] + n[0]) * 1.8, p[1] - (u[1] + n[1]) * 1.8], [p[0] + (u[0] + n[0]) * 1.8, p[1] + (u[1] + n[1]) * 1.8], 'tick'));
        let rot = (-Math.atan2(u[1], u[0]) * 180) / Math.PI;
        if (rot > 90.01 || rot < -90.01) rot += 180;
        const off = fs * 0.85;
        api.text([(a2[0] + b2[0]) / 2 + n[0] * off, (a2[1] + b2[1]) / 2 + n[1] * off], label, { rot });
      },
      done: (caption) => ({ w, h, items, caption })
    };
    return api;
  }
  const neg = (v) => [-v[0], -v[1]];

  // ---------- top ----------
  function plan(m) {
    const b = m.bbox, k = m.k, W = R.W;
    const g = sheet(b.x0, b.x1, b.y0, b.y1, { l: m.dogs.length ? 20 : 34, r: 46, t: k > 1 ? 62 : 48, b: 40 });
    const first = m.segs[0], last = m.segs[k - 1];
    g.poly([...m.o0, ...[...m.oF].reverse()], 'flange');
    g.poly([...m.oW, ...[...m.oB].reverse()], 'flange');
    m.butts.front.concat(m.butts.back).forEach((q) => g.line(q.a, q.b, 'butt'));
    g.poly([...m.o0, ...[...m.oW].reverse()], 'shell');
    for (let j = 1; j < k; j++) g.line(m.o0[j], m.oW[j], 'hidden');
    m.shelves.forEach((q) => g.poly(q.poly, 'shelf'));
    m.seats.forEach((q) => g.poly(q.poly, 'seat'));
    m.racks.forEach((q) => g.poly(q.poly, 'rack'));
    if (m.stairs) {
      g.poly(m.stairs.poly, 'box');
      m.stairs.treads.slice(1).forEach((t) => g.line(m.pt(last, t.u0, 0), m.pt(last, t.u0, R.STAIR.w), 'thin'));
      g.dim(m.pt(last, m.stairs.u0, 0), m.pt(last, m.stairs.u1, 0), neg(last.n), 9, B.inches(R.STAIR.run) + ' run');
    }
    if (m.ladder) g.poly(m.ladder.poly, 'box');
    m.dogs.forEach((q) => { g.poly(q.poly, 'box'); g.text(m.pt(q.g, (q.u0 + q.u1) / 2, (q.v0 + q.v1) / 2), m.s.dogs > 1 ? 'dogs' : 'dog', { quiet: true, scale: 0.9, rot: (-q.g.h * 180) / Math.PI }); });

    // A length is written with its word where the wall is long enough to carry it, and bare where it is not.
    // Behind a bend the back dimensions of two sections lean together, so a very short back wall goes
    // unlabelled here; the component list still gives it.
    const fits = (t, room) => t.length * g.fs * 0.6 <= room - 2;
    const backOff = R.FLANGE + (m.shelves.some((q) => q.side === 'back') ? 10 : 8);
    m.segs.forEach((s, j) => {
      const fl = B.ftin(s.L), fw = fl + (k === 1 ? ' front wall' : ' front');
      g.dim(m.o0[j], m.o0[j + 1], neg(s.n), R.FLANGE + 9, fits(fw, s.L) ? fw : fl);
      const room = s.Lb - (backOff * (s.lossS + s.lossE)) / W, bl = B.ftin(s.Lb), bw = bl + (k === 1 ? ' back wall' : ' back');
      if (fits(bw, room)) g.dim(m.oW[j], m.oW[j + 1], s.n, backOff, bw);
      else if (fits(bl, room)) g.dim(m.oW[j], m.oW[j + 1], s.n, backOff, bl);
    });
    g.dim(m.o0[0], m.oW[0], neg(first.d), (m.dogs.length ? R.DOG : 0) + 9, B.inches(W));
    for (let j = 1; j < k; j++) { const p = [m.o0[j][0] + 0.42 * (m.oW[j][0] - m.o0[j][0]), m.o0[j][1] + 0.42 * (m.oW[j][1] - m.o0[j][1])]; g.text([p[0] + 9, p[1]], Math.round(m.dims.insideAngle) + '°', { scale: 0.95 }); }
    // overall dimensions, square to the sheet
    const top = b.y1, up = [0, 1];
    if (k > 1) g.dim([m.F[0][0], top], [m.F[k][0], top], up, 32, B.ftin(m.dims.across) + ' across wing ends');
    g.dim([b.x0, top], [b.x1, top], up, k > 1 ? 46 : 32, B.ftin(m.dims.overall) + ' overall');
    g.dim([b.x1, b.y1], [b.x1, b.y0], [1, 0], 24, B.ftin(m.dims.frontToBack));
    return g.done('Plan, to scale. Front is up: front wall lengths are above the blind and back wall lengths below it.');
  }

  // ---------- front: every part set against the length of the blind, heights true ----------
  // Seen from in front, looking at the front wall, so the plan's right end (the stairs) is on the left.
  // Every plan x is turned round here, once, and the rest of the drawing works in the turned x.
  function front(m) {
    const b = { x0: -m.bbox.x1, x1: -m.bbox.x0 }, k = m.k, D = R.DEPTH, last = m.segs[k - 1], first = m.segs[0];
    const g = sheet(b.x0, b.x1, 0, D, { l: 34, r: 44, t: 18, b: 40 });
    const x = (s, u, v) => -m.pt(s, u, v)[0];
    const box = (xa, xb, z0, z1, s) => g.poly([[xa, z0], [xb, z0], [xb, z1], [xa, z1]], s);
    const xl = -m.o0[k][0], xr = -m.o0[0][0];
    g.line([b.x0 - 14, D], [b.x1 + 14, D], 'grade');
    box(xl, xr, 0, D, 'shell');
    m.shelves.filter((q) => q.side === 'back').forEach((q) => { const xs = [x(q.g, q.u0, q.v1), x(q.g, q.u1, q.v1)]; box(Math.min(...xs), Math.max(...xs), q.z0, q.z1, 'hiddenShelf'); });
    g.line([xl, R.SUBFLOOR], [xr, R.SUBFLOOR], 'hidden');
    for (let j = 1; j < k; j++) g.line([-m.o0[j][0], 0], [-m.o0[j][0], D], 'thin');
    m.butts.front.forEach((q) => g.line([-q.a[0], 0], [-q.a[0], q.h], 'heavy'));
    m.shelves.filter((q) => q.side === 'front').forEach((q) => { const xs = [x(q.g, q.u0, q.v0), x(q.g, q.u1, q.v0)]; box(Math.min(...xs), Math.max(...xs), q.z0, q.z1, 'shelf'); });
    if (m.stairs) {
      const st = m.stairs, xa = x(last, st.u0, 0), xb = x(last, st.u1, 0);
      g.poly([[xa, 0], [xb, st.panTop], [xb, D], [xa, D]], 'box');
      st.treads.forEach((t) => g.line([x(last, t.u0, 0), t.z], [x(last, t.u1, 0), t.z], 'heavy'));
    }
    if (m.ladder) box(x(last, m.ladder.u0, 0), x(last, m.ladder.u1, 0), R.SUBFLOOR, D, 'hiddenBox');
    m.dogs.forEach((q) => box(x(first, q.u0, 0), x(first, q.u1, 0), D - R.DOG, D, 'box'));
    g.text([b.x0 - 14, D + 5], 'grade / rim', { anchor: 'start', quiet: true, scale: 0.9 });
    g.text([xr - 3, R.SUBFLOOR + 4.5], 'floor', { anchor: 'end', quiet: true, scale: 0.9 });
    const dn = [0, -1];
    if (m.dogs.length) g.dim([xr, 0], [b.x1, 0], dn, 10, B.inches(R.DOG));
    g.dim([xl, 0], [xr, 0], dn, 10, B.ftin(m.dims.across));
    if (m.stairs) g.dim([x(last, m.stairs.u1, 0), 0], [xl, 0], dn, 10, B.inches(R.STAIR.run) + ' run');
    g.dim([b.x0, 0], [b.x1, 0], dn, 24, B.ftin(m.dims.overall) + ' overall');
    g.dim([b.x1, D], [b.x1, 0], [1, 0], 22, B.inches(D) + ' deep');
    if (m.shelves.length) g.dim([b.x1, D], [b.x1, D - R.SHELF_DROP], [1, 0], 8, B.inches(R.SHELF_DROP));
    g.dim([b.x0, R.BUTT_FRONT], [b.x0, 0], [-1, 0], 20, B.inches(R.BUTT_FRONT));
    g.dim([b.x0, R.SUBFLOOR], [b.x0, 0], [-1, 0], 7, B.inches(R.SUBFLOOR));
    const bits = ['Heavy bars are the ' + B.inches(R.BUTT_FRONT) + ' front buttresses'];
    if (m.shelves.some((q) => q.side === 'back')) bits.push('dashed boxes are the back shelves, beyond');
    if (m.ladder) bits.push('the dashed strip at the left is the ladder, inside');
    return g.done('Elevation, seen from in front, so the right end of the plan is on the left here. ' + bits.join('; ') + '.' + (k > 1 ? ' Swept sections are drawn slightly short, because they turn away from the sheet; the figures are true lengths.' : ''));
  }

  // ---------- side: a section through one section of the blind ----------
  function side(m) {
    const W = R.W, D = R.DEPTH, F = R.FLANGE, s = m.s, fsh = R.FRONT_SHELF, bsh = R.BACK_SHELF;
    const hasF = m.shelves.some((q) => q.side === 'front'), hasB = m.shelves.some((q) => q.side === 'back');
    const right = W + Math.max(F, hasB ? bsh.out : 0);
    const g = sheet(-F - 2, right + 2, 0, D, { l: 34, r: 40, t: 16, b: 40, fit: 30 });
    const zt = D - R.SHELF_DROP, fl = R.SUBFLOOR, pan = fl + R.SEAT_H;
    g.line([-F - 16, D], [W + F + 24, D], 'grade');
    g.line([-F, 0], [W + F, 0], 'plate');
    g.poly([[0, 0], [W, 0], [W, D], [0, D]], 'shell');
    g.line([0, R.BUTT_FRONT], [-F, 0], 'heavy'); g.line([W, R.BUTT_BACK], [W + F, 0], 'heavy');
    if (hasF) g.poly([[-fsh.out, zt - fsh.h], [fsh.lip, zt - fsh.h], [fsh.lip, zt], [-fsh.out, zt]], 'shelf');
    if (hasB) g.poly([[W - bsh.lip, zt - bsh.h], [W + bsh.out, zt - bsh.h], [W + bsh.out, zt], [W - bsh.lip, zt]], 'shelf');
    g.line([0, fl], [W, fl], 'hidden');
    g.poly([[27, pan - 2], [45, pan - 2], [45, pan], [27, pan]], 'seat');
    g.poly([[45, pan], [47, pan], [47, pan + 20], [45, pan + 20]], 'seatBack');
    if (s.racks) { g.poly([[0.5, D - 9], [5.5, D - 9], [5.5, D - 6], [0.5, D - 6]], 'rack'); g.poly([[0.5, fl], [6.5, fl], [6.5, fl + 2], [0.5, fl + 2]], 'rack'); }
    g.text([W * 0.22, D + 5], 'FRONT', { quiet: true, scale: 0.85 }); g.text([W * 0.78, D + 5], 'BACK', { quiet: true, scale: 0.85 });
    const dn = [0, -1];
    g.dim([-F, 0], [0, 0], dn, 8, B.inches(F)); g.dim([0, 0], [W, 0], dn, 8, B.inches(W)); g.dim([W, 0], [W + F, 0], dn, 8, B.inches(F));
    g.dim([-F, 0], [W + F, 0], dn, 22, B.inches(W + 2 * F) + ' base plate');
    g.dim([right, D], [right, 0], [1, 0], 20, B.inches(D) + ' deep');
    g.dim([right, R.BUTT_BACK], [right, 0], [1, 0], 7, B.inches(R.BUTT_BACK));
    g.dim([-F, R.BUTT_FRONT], [-F, 0], [-1, 0], 8, B.inches(R.BUTT_FRONT));
    if (hasF || hasB) g.dim([-F, D], [-F, zt], [-1, 0], 8, B.inches(R.SHELF_DROP));
    g.dim([14, pan], [14, fl], [-1, 0], 0, B.inches(R.SEAT_H));
    g.dim([22, fl], [22, 0], [-1, 0], 0, B.inches(fl));
    const bits = ['the seat pan sits ' + B.inches(R.SEAT_H) + ' above the floor and its back folds down'];
    if (hasF) bits.push('the front shelf is ' + fsh.h + '" by ' + (fsh.out + fsh.lip) + '"');
    if (hasB) bits.push('the back shelf is ' + bsh.h + '" by ' + (bsh.out + bsh.lip) + '"');
    if (hasF || hasB) bits.push('each shelf box stands ' + fsh.lip + '" inside the wall');
    return g.done('Section through one section of the blind: ' + bits.join('; ') + '. In plan the whole blind measures ' + B.ftin(m.dims.frontToBack) + ' front to back' + (m.k > 1 ? ', because of the sweep.' : '.'));
  }

  // ---------- how each kind of line and shape is drawn, on the dark page and on paper ----------
  const PALETTE = {
    screen: {
      text: '#C9CDD3', quiet: '#868C97',
      shell: { fill: 'rgba(236,238,241,0.045)', stroke: '#ECEEF1', w: 1.8, join: 1 },
      flange: { stroke: '#868C97', w: 0.8, dash: [4, 3] },
      butt: { stroke: '#ECEEF1', w: 2.2 },
      plate: { stroke: '#ECEEF1', w: 2.6, cap: 1 },
      shelf: { fill: 'rgba(184,146,74,0.22)', stroke: '#B8924A', w: 0.9 },
      hiddenShelf: { stroke: '#B8924A', w: 0.8, dash: [3, 2.5] },
      seat: { fill: 'rgba(130,184,148,0.20)', stroke: '#82B894', w: 0.9 },
      seatBack: { stroke: '#82B894', w: 0.8, dash: [2.5, 2] },
      rack: { fill: '#D3826C' },
      box: { fill: 'rgba(255,255,255,0.07)', stroke: '#C9CDD3', w: 1.2, join: 1 },
      hiddenBox: { stroke: '#C9CDD3', w: 0.8, dash: [3, 2.5] },
      thin: { stroke: '#C9CDD3', w: 0.8 },
      heavy: { stroke: '#ECEEF1', w: 1.8, cap: 1 },
      hidden: { stroke: '#868C97', w: 0.8, dash: [4, 3] },
      grade: { stroke: '#868C97', w: 0.8 },
      dim: { stroke: '#868C97', w: 0.6 },
      tick: { stroke: '#C9CDD3', w: 0.8 }
    },
    paper: {
      text: '#1C1C1C', quiet: '#666666',
      shell: { fill: '#F1F2EE', stroke: '#1C1C1C', w: 1.6, join: 1 },
      flange: { stroke: '#555555', w: 0.7, dash: [4, 3] },
      butt: { stroke: '#1C1C1C', w: 2 },
      plate: { stroke: '#1C1C1C', w: 2.4, cap: 1 },
      shelf: { fill: '#E9C98A', stroke: '#7D6226', w: 0.8 },
      hiddenShelf: { stroke: '#7D6226', w: 0.7, dash: [3, 2.5] },
      seat: { fill: '#93CDBC', stroke: '#2F6F5E', w: 0.8 },
      seatBack: { stroke: '#2F6F5E', w: 0.7, dash: [2.5, 2] },
      rack: { fill: '#B5553C' },
      box: { fill: '#DCDCDC', stroke: '#1C1C1C', w: 1.1, join: 1 },
      hiddenBox: { stroke: '#1C1C1C', w: 0.7, dash: [3, 2.5] },
      thin: { stroke: '#1C1C1C', w: 0.7 },
      heavy: { stroke: '#1C1C1C', w: 1.8, cap: 1 },
      hidden: { stroke: '#555555', w: 0.7, dash: [4, 3] },
      grade: { stroke: '#555555', w: 0.7 },
      dim: { stroke: '#555555', w: 0.5 },
      tick: { stroke: '#1C1C1C', w: 0.7 }
    }
  };

  // ---------- a drawing as SVG ----------
  const f1 = (n) => n.toFixed(1);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function svg(d, name) {
    const pal = PALETTE[name || 'screen'];
    const attr = (s) => {
      const st = pal[s] || pal.thin;
      return `fill="${st.fill || 'none'}" stroke="${st.stroke || 'none'}"` + (st.stroke ? ` stroke-width="${st.w}"` : '') + (st.dash ? ` stroke-dasharray="${st.dash.join(' ')}"` : '') + (st.cap ? ' stroke-linecap="round"' : '') + (st.join ? ' stroke-linejoin="round"' : '');
    };
    const html = d.items.map((it) => {
      if (it.k === 'poly') return `<polygon points="${it.pts.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ')}" ${attr(it.s)}/>`;
      if (it.k === 'line') return `<line x1="${f1(it.a[0])}" y1="${f1(it.a[1])}" x2="${f1(it.b[0])}" y2="${f1(it.b[1])}" ${attr(it.s)}/>`;
      const x = f1(it.p[0]), y = f1(it.p[1]);
      return `<text x="${x}" y="${y}" font-size="${f1(it.size)}" text-anchor="${it.anchor}" dominant-baseline="central" fill="${it.quiet ? pal.quiet : pal.text}"${it.rot ? ` transform="rotate(${f1(it.rot)} ${x} ${y})"` : ''}>${esc(it.t)}</text>`;
    }).join('');
    return { viewBox: `0 0 ${f1(d.w)} ${f1(d.h)}`, html };
  }

  // ---------- the PDF sheet ----------
  // Widths of the standard Helvetica fonts for the characters 32 to 126, in thousandths of the font size.
  const WIDTHS = {
    F1: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
    F2: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584]
  };
  // Only what the standard encoding carries: plain characters and the degree sign.
  const plain = (s) => String(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u00D7/g, 'x').replace(/[^\x20-\x7E\u00B0]/g, '?');
  const widthOf = (s, font, size) => { let w = 0; for (const c of plain(s)) w += c === '°' ? 400 : WIDTHS[font][c.charCodeAt(0) - 32]; return (w * size) / 1000; };
  const pdfText = (s) => plain(s).replace(/[\\()]/g, '\\$&').replace(/°/g, '\\260');
  const n2 = (v) => String(Math.round(v * 100) / 100);
  const rgb = (hex) => [1, 3, 5].map((i) => n2(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ');
  function wrap(s, font, size, width) {
    const lines = []; let line = '';
    plain(s).split(/\s+/).forEach((word) => { const next = line ? line + ' ' + word : word; if (line && widthOf(next, font, size) > width) { lines.push(line); line = word; } else line = next; });
    if (line) lines.push(line);
    return lines;
  }

  // model: from Blind.compute. spec: from Blind.describe. opts.date: a line such as "22 December 2026".
  // Returns the file as a string of single-byte characters.
  function pdf(m, spec, opts) {
    opts = opts || {};
    const PW = 612, PH = 792, M = 46, INK = '#1C1C1C', GREY = '#666666', RULE = '#BBBBBB', pal = PALETTE.paper;
    const pages = []; let out = [];
    const text = (x, y, s, size, font, color, align) => {
      const w = align ? widthOf(s, font || 'F1', size) : 0, tx = x - (align === 'right' ? w : align === 'center' ? w / 2 : 0);
      out.push(`BT /${font || 'F1'} ${n2(size)} Tf ${rgb(color || INK)} rg 1 0 0 1 ${n2(tx)} ${n2(PH - y)} Tm (${pdfText(s)}) Tj ET`);
    };
    const rule = (x0, y, x1, color, w) => out.push(`q ${rgb(color || RULE)} RG ${n2(w || 0.5)} w ${n2(x0)} ${n2(PH - y)} m ${n2(x1)} ${n2(PH - y)} l S Q`);
    const footer = () => {
      rule(M, PH - 40, PW - M);
      text(M, PH - 28, 'Concept only. Not for fabrication. The sizing rules come from one custom design and have not been engineered.', 7.5, 'F1', GREY);
      text(PW - M, PH - 28, 'Page ' + (pages.length + 1), 7.5, 'F1', GREY, 'right');
    };
    const endPage = () => { footer(); pages.push(out.join('\n')); out = []; };
    // A drawing placed in a box, scaled to fit and centred across it. Returns the height it took.
    const draw = (d, x, y, w, h) => {
      const s = Math.min(w / d.w, h / d.h), ox = x + (w - d.w * s) / 2;
      const X = (p) => n2(ox + p[0] * s), Y = (p) => n2(PH - (y + p[1] * s));
      d.items.forEach((it) => {
        if (it.k === 'text') {
          const size = it.size * s, th = (-it.rot * Math.PI) / 180, c = Math.cos(th), sn = Math.sin(th), tw = widthOf(it.t, 'F1', size);
          const along = it.anchor === 'middle' ? -tw / 2 : it.anchor === 'end' ? -tw : 0, drop = -0.35 * size;
          const px = ox + it.p[0] * s + along * c - drop * sn, py = PH - (y + it.p[1] * s) + along * sn + drop * c;
          out.push(`BT /F1 ${n2(size)} Tf ${rgb(it.quiet ? pal.quiet : pal.text)} rg ${n2(c)} ${n2(sn)} ${n2(-sn)} ${n2(c)} ${n2(px)} ${n2(py)} Tm (${pdfText(it.t)}) Tj ET`);
          return;
        }
        const st = pal[it.s] || pal.thin, pts = it.k === 'poly' ? it.pts : [it.a, it.b];
        let op = 'q';
        if (st.fill) op += ` ${rgb(st.fill)} rg`;
        if (st.stroke) op += ` ${rgb(st.stroke)} RG ${n2(Math.max(0.3, st.w * s))} w` + (st.dash ? ` [${st.dash.map((v) => n2(v * s)).join(' ')}] 0 d` : '') + (st.cap ? ' 1 J' : '') + (st.join ? ' 1 j' : '');
        op += ' ' + pts.map((p, i) => `${X(p)} ${Y(p)} ${i ? 'l' : 'm'}`).join(' ');
        if (it.k === 'poly') op += ' h ' + (st.fill && st.stroke ? 'B' : st.fill ? 'f' : 'S'); else op += ' S';
        out.push(op + ' Q');
      });
      return d.h * s;
    };
    const caption = (lead, s, x, y, w) => {
      const lines = wrap(lead + ' ' + s, 'F1', 8, w);
      lines.forEach((ln, i) => {
        if (i === 0) { text(x, y, lead, 8, 'F2', INK); text(x + widthOf(lead + ' ', 'F2', 8), y, ln.slice(lead.length + 1), 8, 'F1', GREY); }
        else text(x, y + i * 10.5, ln, 8, 'F1', GREY);
      });
      return lines.length * 10.5;
    };

    // page 1: what it is, the plan and the front elevation
    let y = 62;
    text(M, y, spec.headline.charAt(0).toUpperCase() + spec.headline.slice(1), 20, 'F2');
    y += 16;
    text(M, y, 'Duck Blind Configurator   |   configuration ' + B.encode(m.s) + (opts.date ? '   |   ' + opts.date : ''), 9, 'F1', GREY);
    y += 12; rule(M, y, PW - M, '#4B5A2F', 1);
    y += 22;
    const cell = (PW - 2 * M) / spec.stats.length;
    spec.stats.forEach(([v, l], i) => { text(M + i * cell, y, v, 13, 'F2'); text(M + i * cell, y + 12, l, 7.5, 'F1', GREY); });
    y += 28;
    y += draw(plan(m), M, y, PW - 2 * M, 300) + 8;
    y += caption('Top.', plan(m).caption, M, y, PW - 2 * M) + 14;
    const fr = front(m);
    y += draw(fr, M, y, PW - 2 * M, 170) + 8;
    caption('Front.', fr.caption, M, y, PW - 2 * M);
    endPage();

    // page 2 on: the section, the notes and the parts
    y = 56;
    const sd = side(m), colL = 250, colR = PW - 2 * M - colL - 20;
    const hSide = draw(sd, M, y, colL, 205);
    const hCap = caption('Side.', sd.caption, M, y + hSide + 10, colL);
    let yr = y + 6;
    text(M + colL + 20, yr, 'SIZING NOTES', 8, 'F2', GREY); yr += 14;
    spec.notes.forEach((note) => {
      const lines = wrap(note, 'F1', 9, colR - 10);
      text(M + colL + 20, yr, '-', 9, 'F1', GREY);
      lines.forEach((ln, i) => text(M + colL + 30, yr + i * 11.5, ln, 9));
      yr += lines.length * 11.5 + 4;
    });
    y = Math.max(y + hSide + 10 + hCap, yr) + 18;
    const head = () => { text(M, y, 'COMPONENT LIST', 8, 'F2', GREY); y += 8; rule(M, y, PW - M); y += 13; };
    head();
    const xName = M + 44, xText = M + 170, wText = PW - M - xText;
    spec.parts.forEach(([q, name, t]) => {
      const lines = wrap(t, 'F1', 9, wText), rowH = Math.max(1, lines.length) * 11.5 + 7;
      if (y + rowH > PH - 54) { endPage(); y = 56; head(); }
      text(M, y, q, 9); text(xName, y, name, 9, 'F2');
      lines.forEach((ln, i) => text(xText, y + i * 11.5, ln, 9));
      y += rowH - 9; rule(M, y, PW - M); y += 13;
    });
    endPage();

    // the file
    const objs = [];
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    objs[5] = `<< /Title (${pdfText(spec.headline + ', configuration ' + B.encode(m.s))}) /Creator (Duck Blind Configurator) >>`;
    const kids = [];
    pages.forEach((content, i) => {
      const pid = 6 + 2 * i, cid = pid + 1;
      kids.push(pid + ' 0 R');
      objs[pid] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`;
      objs[cid] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
    });
    objs[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`;
    let file = '%PDF-1.4\n';
    const at = [];
    for (let i = 1; i < objs.length; i++) { at[i] = file.length; file += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
    const xref = file.length;
    file += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + at.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    file += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return file;
  }
  const bytes = (file) => { const b = new Uint8Array(file.length); for (let i = 0; i < file.length; i++) b[i] = file.charCodeAt(i) & 255; return b; };
  const filename = (m) => 'duck-blind-' + B.encode(m.s) + '.pdf';

  return { plan, front, side, svg, pdf, bytes, filename, PALETTE };
});
