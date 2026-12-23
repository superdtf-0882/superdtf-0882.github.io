// Duck Blind Configurator: the geometry of a steel in-ground pit blind from six answers, its parts in
// three dimensions, and its parts list. Pure: no page, no storage. Loaded by /duckblind/index.html as
// window.Blind and by scripts/duckblind-self-test.js through require.
//
// All lengths are inches. Plan axes: x runs along the blind, y points to the FRONT, z is height above
// the underside of the floor plate (z = 0), so the rim, which sits at grade, is z = 60.
// The rules come from one custom design (V-plan steel pit blind, concept revision 1, 20 December 2026).
// They have not been engineered.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Blind = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const R = {
    W: 48,            // inside width, front wall to back wall
    DEPTH: 60,        // rim to underside of floor plate
    SUBFLOOR: 12,     // expanded metal floor above the floor plate
    SEAT: 20,         // back wall taken by one seat
    SEAT_SLACK: 1.5,  // spare back wall per section
    SEAT_H: 18,       // seat pan above the floor
    MIN_SECTION: 24,
    FLANGE: 12,       // base plate beyond the front and back walls; none on the ends
    BUTT_MAX: 24,     // most a buttress may be from the next
    BUTT_FRONT: 36,
    BUTT_BACK: 30,
    SHELF_MAX: 60,
    SHELF_MARGIN: 6,  // a shelf box stops this far short of a corner or a bend (a working value)
    SHELF_DROP: 12,   // shelf top below the rim
    // Enclosed boxes, open only to the blind. The lip is how far a box stands inside the wall, so its
    // edges can be welded in the corner it makes with the wall.
    FRONT_SHELF: { out: 11, lip: 1, h: 12 },
    BACK_SHELF: { out: 17, lip: 1, h: 18 },
    STAIR: { w: 24, run: 56, treads: 4, panDrop: 12 },
    DOG: 24,          // one box: 24" square for one dog, 24" by 48" across the end for two
    DOG_FLOOR: 4,
    STOCK: [120, 180, 240]
  };
  const LIMITS = { people: [2, 14], sweep: [5, 25], minPeople: { straight: 2, v: 2, double: 3 } };
  const DEFAULTS = { people: 8, dogs: 1, shape: 'v', sweep: 10, popouts: 'both', racks: false, entry: 'stairs' };
  const SHAPE_NAME = { straight: 'straight', v: 'open V', double: 'double V' };

  // ---------- numbers as a fabricator reads them ----------
  // Short lengths to the nearest eighth, long ones in feet and inches to the nearest quarter.
  const FRAC = ['', ' 1/4', ' 1/2', ' 3/4'];
  const EIGHTH = ['', ' 1/8', ' 1/4', ' 3/8', ' 1/2', ' 5/8', ' 3/4', ' 7/8'];
  function inches(x) {
    const q = Math.round(x * 8), w = Math.floor(q / 8), r = q % 8;
    return (w === 0 && r ? EIGHTH[r].trim() : w + EIGHTH[r]) + '"';
  }
  function ftin(x) {
    const q = Math.round(x * 4), f = Math.floor(q / 48), rem = q - f * 48;
    return f + "'-" + Math.floor(rem / 4) + FRAC[rem % 4] + '"';
  }

  // ---------- the six answers ----------
  function normalize(input) {
    const s = Object.assign({}, DEFAULTS, input || {});
    if (!SHAPE_NAME[s.shape]) s.shape = DEFAULTS.shape;
    const clamp = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
    s.people = clamp(s.people, Math.max(LIMITS.people[0], LIMITS.minPeople[s.shape]), LIMITS.people[1], DEFAULTS.people);
    s.dogs = clamp(s.dogs, 0, 2, DEFAULTS.dogs);
    s.sweep = clamp(s.sweep, LIMITS.sweep[0], LIMITS.sweep[1], DEFAULTS.sweep);
    if (!['none', 'front', 'both'].includes(s.popouts)) s.popouts = DEFAULTS.popouts;
    delete s.corners;
    s.racks = s.racks === true || s.racks === 'yes';
    if (!['stairs', 'ladder'].includes(s.entry)) s.entry = DEFAULTS.entry;
    return s;
  }

  // A configuration as one short name of letters, digits and hyphens, so a link can carry it.
  function encode(input) {
    const s = normalize(input);
    return [{ straight: 's', v: 'v', double: 'w' }[s.shape] + s.people, s.sweep, 'd' + s.dogs, 'p' + s.popouts[0], 'r' + (s.racks ? 1 : 0), 'e' + s.entry[0]].join('-');
  }
  function decode(code) {
    const m = /^([svw])(\d{1,2})-(\d{1,2})-d([0-2])-p([nfb])(?:-c[01])?-r([01])-e([sl])$/.exec(String(code || '').replace(/^#/, ''));
    if (!m) return null;
    return normalize({
      shape: { s: 'straight', v: 'v', w: 'double' }[m[1]], people: +m[2], sweep: +m[3], dogs: +m[4],
      popouts: { n: 'none', f: 'front', b: 'both' }[m[5]], racks: m[6] === '1', entry: m[7] === 's' ? 'stairs' : 'ladder'
    });
  }

  // Seats per section. Three sections stay symmetric: one spare goes to the centre, two go to the wings.
  function split(n, k) {
    if (k === 1) return [n];
    if (k === 2) return [Math.ceil(n / 2), Math.floor(n / 2)];
    const b = Math.floor(n / 3), r = n % 3;
    return r === 0 ? [b, b, b] : r === 1 ? [b, b + 1, b] : [b + 1, b, b + 1];
  }

  // ---------- the plan ----------
  function compute(input) {
    const s = normalize(input);
    const a = s.shape === 'straight' ? 0 : (s.sweep * Math.PI) / 180;
    const heads = s.shape === 'straight' ? [0] : s.shape === 'v' ? [a, -a] : [a, 0, -a];
    const k = heads.length, W = R.W;
    const seatCount = split(s.people, k);
    // A bend points forward, so the back wall is on the inside of it and loses length at the miter.
    const loss = [];
    for (let i = 0; i < k - 1; i++) loss.push(W * Math.tan((heads[i] - heads[i + 1]) / 2));

    const segs = heads.map((h, i) => {
      const lossS = i > 0 ? loss[i - 1] : 0, lossE = i < k - 1 ? loss[i] : 0;
      const need = Math.max(seatCount[i] * R.SEAT + R.SEAT_SLACK, R.MIN_SECTION);
      const L = Math.ceil(need + lossS + lossE - 1e-9);
      return { i, h, seats: seatCount[i], lossS, lossE, L, Lb: L - lossS - lossE, d: [Math.cos(h), Math.sin(h)], n: [Math.sin(h), -Math.cos(h)] };
    });
    const F = [[0, 0]];
    segs.forEach((g, i) => { g.o = F[i]; F.push([F[i][0] + g.L * g.d[0], F[i][1] + g.L * g.d[1]]); });
    // u runs along a section's front wall from its left end; v runs from the front wall (0) to the back wall (W).
    const pt = (g, u, v) => [g.o[0] + u * g.d[0] + v * g.n[0], g.o[1] + u * g.d[1] + v * g.n[1]];
    const rect = (g, u0, u1, v0, v1) => [pt(g, u0, v0), pt(g, u1, v0), pt(g, u1, v1), pt(g, u0, v1)];
    const offset = (dist) => F.map((p, j) => {
      if (j === 0) return [p[0] + dist * segs[0].n[0], p[1] + dist * segs[0].n[1]];
      if (j === k) return [p[0] + dist * segs[k - 1].n[0], p[1] + dist * segs[k - 1].n[1]];
      const n1 = segs[j - 1].n, n2 = segs[j].n, m = 1 + n1[0] * n2[0] + n1[1] * n2[1];
      return [p[0] + (dist * (n1[0] + n2[0])) / m, p[1] + (dist * (n1[1] + n2[1])) / m];
    });
    const o0 = offset(0), oW = offset(W), oF = offset(-R.FLANGE), oB = offset(W + R.FLANGE);
    const first = segs[0], last = segs[k - 1];

    // Buttresses: one at every corner and bend, then evenly between, never more than BUTT_MAX apart.
    const butts = { front: [], back: [] }, spacing = { front: [], back: [] };
    for (let j = 0; j <= k; j++) {
      butts.front.push({ a: o0[j], b: oF[j], h: R.BUTT_FRONT, corner: true });
      butts.back.push({ a: oW[j], b: oB[j], h: R.BUTT_BACK, corner: true });
    }
    segs.forEach((g) => {
      const nf = Math.ceil(g.L / R.BUTT_MAX - 1e-9), nb = Math.ceil(g.Lb / R.BUTT_MAX - 1e-9);
      spacing.front.push(g.L / nf); spacing.back.push(g.Lb / nb);
      for (let i = 1; i < nf; i++) { const u = (i * g.L) / nf; butts.front.push({ a: pt(g, u, 0), b: pt(g, u, -R.FLANGE), h: R.BUTT_FRONT }); }
      for (let i = 1; i < nb; i++) { const u = g.lossS + (i * g.Lb) / nb; butts.back.push({ a: pt(g, u, W), b: pt(g, u, W + R.FLANGE), h: R.BUTT_BACK }); }
    });

    // Shelf boxes: let into the wall and centred on it, as wide as the wall allows up to SHELF_MAX, in
    // whole inches. Every section gets its shelves, however short.
    const shelves = [];
    const zTop = R.DEPTH - R.SHELF_DROP;
    segs.forEach((g) => {
      if (s.popouts !== 'none') {
        const w = Math.min(R.SHELF_MAX, Math.floor(g.L - 2 * R.SHELF_MARGIN + 1e-9)), c = g.L / 2;
        shelves.push({ side: 'front', g, w, u0: c - w / 2, u1: c + w / 2, v0: -R.FRONT_SHELF.out, v1: R.FRONT_SHELF.lip, z0: zTop - R.FRONT_SHELF.h, z1: zTop, poly: rect(g, c - w / 2, c + w / 2, -R.FRONT_SHELF.out, R.FRONT_SHELF.lip) });
      }
      if (s.popouts === 'both') {
        // Behind a bend the back boxes of two sections lean toward each other, so each keeps clear of the miter.
        const keep = (loss) => Math.max(R.SHELF_MARGIN, (R.BACK_SHELF.out * loss) / W + 1);
        const mS = keep(g.lossS), mE = keep(g.lossE);
        const w = Math.min(R.SHELF_MAX, Math.floor(g.Lb - mS - mE + 1e-9)), c = g.lossS + mS + (g.Lb - mS - mE) / 2;
        shelves.push({ side: 'back', g, w, u0: c - w / 2, u1: c + w / 2, v0: W - R.BACK_SHELF.lip, v1: W + R.BACK_SHELF.out, z0: zTop - R.BACK_SHELF.h, z1: zTop, poly: rect(g, c - w / 2, c + w / 2, W - R.BACK_SHELF.lip, W + R.BACK_SHELF.out) });
      }
    });

    // Seats along the back wall, centred on it, with a gun rack ahead of each on the front wall if asked.
    const seats = [], racks = [];
    segs.forEach((g) => {
      const start = g.lossS + (g.Lb - g.seats * R.SEAT) / 2;
      for (let i = 0; i < g.seats; i++) {
        const u = start + i * R.SEAT;
        seats.push({ g, u0: u + 1, u1: u + R.SEAT - 1, v0: 27, v1: 45, poly: rect(g, u + 1, u + R.SEAT - 1, 27, 45) });
        if (s.racks) racks.push({ g, u0: u + R.SEAT / 2 - 3, u1: u + R.SEAT / 2 + 3, v0: 0.5, v1: 5.5, poly: rect(g, u + R.SEAT / 2 - 3, u + R.SEAT / 2 + 3, 0.5, 5.5) });
      }
    });

    // Entry, on the right end. Stairs sit outboard, flush with the front wall; a ladder stands inside.
    let stairs = null, ladder = null;
    if (s.entry === 'stairs') {
      const rise = (R.DEPTH - R.SUBFLOOR) / (R.STAIR.treads + 1), going = R.STAIR.run / R.STAIR.treads;
      const treads = [];
      for (let t = 1; t <= R.STAIR.treads; t++) treads.push({ u0: last.L + going * (t - 1), u1: last.L + going * t, z: R.SUBFLOOR + rise * t });
      stairs = { g: last, u0: last.L, u1: last.L + R.STAIR.run, v0: 0, v1: R.STAIR.w, rise, going, treads, panTop: R.DEPTH - R.STAIR.panDrop, poly: rect(last, last.L, last.L + R.STAIR.run, 0, R.STAIR.w) };
    } else {
      ladder = { g: last, u0: last.L - 3, u1: last.L - 1.5, v0: 4, v1: 21, poly: rect(last, last.L - 3, last.L - 1.5, 4, 21) };
    }

    // One dog box at grade on the left end, flush with the front wall: 24" square for one dog, and the
    // full 48" of the end wall for two.
    const dogs = [];
    if (s.dogs >= 1) { const across = R.DOG * s.dogs; dogs.push({ g: first, across, u0: -R.DOG, u1: 0, v0: 0, v1: across, poly: rect(first, -R.DOG, 0, 0, across) }); }

    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const grow = (p) => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); };
    [oF, oB].forEach((l) => l.forEach(grow));
    shelves.forEach((q) => q.poly.forEach(grow)); dogs.forEach((q) => q.poly.forEach(grow));
    if (stairs) stairs.poly.forEach(grow);

    const dims = {
      frontTotal: segs.reduce((t, g) => t + g.L, 0),
      backTotal: segs.reduce((t, g) => t + g.Lb, 0),
      across: Math.hypot(F[k][0] - F[0][0], F[k][1] - F[0][1]),
      overall: x1 - x0,
      frontToBack: y1 - y0,
      insideAngle: k === 1 ? 180 : 180 - ((heads[0] - heads[1]) * 180) / Math.PI,
      spread: k === 1 ? 0 : 2 * s.sweep
    };
    return { s, k, heads, segs, F, o0, oW, oF, oB, pt, rect, butts, spacing, shelves, seats, racks, stairs, ladder, dogs, bbox: { x0, x1, y0, y1 }, dims };
  }

  // ---------- the parts in three dimensions ----------
  // Each face is a flat polygon of [x, y, z] points with a material and, for the front of the blind, a tag
  // the page uses to cut it away.
  function solids(m) {
    const faces = [], W = R.W, D = R.DEPTH;
    const P = (g, u, v, z) => { const p = m.pt(g, u, v); return [p[0], p[1], z]; };
    const up = (p, z) => [p[0], p[1], z];
    const face = (mat, tag, pts) => faces.push({ mat, tag, pts });
    const box = (mat, tag, g, u0, u1, v0, v1, z0, z1, skip) => {
      const c = (u, v, z) => P(g, u, v, z), no = skip || '';
      if (!no.includes('b')) face(mat, tag, [c(u0, v0, z0), c(u1, v0, z0), c(u1, v1, z0), c(u0, v1, z0)]);
      if (!no.includes('t')) face(mat, tag, [c(u0, v0, z1), c(u1, v0, z1), c(u1, v1, z1), c(u0, v1, z1)]);
      if (!no.includes('f')) face(mat, tag, [c(u0, v0, z0), c(u1, v0, z0), c(u1, v0, z1), c(u0, v0, z1)]);
      if (!no.includes('k')) face(mat, tag, [c(u0, v1, z0), c(u1, v1, z0), c(u1, v1, z1), c(u0, v1, z1)]);
      if (!no.includes('l')) face(mat, tag, [c(u0, v0, z0), c(u0, v1, z0), c(u0, v1, z1), c(u0, v0, z1)]);
      if (!no.includes('r')) face(mat, tag, [c(u1, v0, z0), c(u1, v1, z0), c(u1, v1, z1), c(u1, v0, z1)]);
    };
    // A wall with the opening a shelf box needs, if there is one.
    const wall = (tag, g, v, ua, ub, hole) => {
      const q = (u0, u1, z0, z1) => { if (u1 - u0 > 1e-6 && z1 - z0 > 1e-6) face('steel', tag, [P(g, u0, v, z0), P(g, u1, v, z0), P(g, u1, v, z1), P(g, u0, v, z1)]); };
      if (!hole) return q(ua, ub, 0, D);
      q(ua, hole.u0, 0, D); q(hole.u1, ub, 0, D); q(hole.u0, hole.u1, 0, hole.z0); q(hole.u0, hole.u1, hole.z1, D);
    };

    m.segs.forEach((g, j) => {
      face('plate', '', [up(m.oF[j], 0), up(m.oF[j + 1], 0), up(m.oB[j + 1], 0), up(m.oB[j], 0)]);
      face('floor', '', [up(m.o0[j], R.SUBFLOOR), up(m.o0[j + 1], R.SUBFLOOR), up(m.oW[j + 1], R.SUBFLOOR), up(m.oW[j], R.SUBFLOOR)]);
      wall('front', g, 0, 0, g.L, m.shelves.find((q) => q.g === g && q.side === 'front'));
      wall('', g, W, g.lossS, g.L - g.lossE, m.shelves.find((q) => q.g === g && q.side === 'back'));
    });
    const first = m.segs[0], last = m.segs[m.k - 1];
    face('steel', '', [P(first, 0, 0, 0), P(first, 0, W, 0), P(first, 0, W, D), P(first, 0, 0, D)]);
    const open = m.stairs ? R.STAIR.w : 0;   // the stairwell opens through the front half of the end wall
    face('steel', '', [P(last, last.L, open, 0), P(last, last.L, W, 0), P(last, last.L, W, D), P(last, last.L, open, D)]);

    m.butts.front.forEach((b) => face('butt', 'front', [up(b.a, 0), up(b.a, b.h), up(b.b, 0)]));
    m.butts.back.forEach((b) => face('butt', '', [up(b.a, 0), up(b.a, b.h), up(b.b, 0)]));

    m.shelves.forEach((q) => {
      const tag = q.side === 'front' ? 'front' : '';
      // enclosed, standing 1" inside the wall, and open only on that inside face
      box('shelf', tag, q.g, q.u0, q.u1, q.v0, q.v1, q.z0, q.z1, q.side === 'front' ? 'k' : 'f');
    });

    const pan = R.SUBFLOOR + R.SEAT_H;
    m.seats.forEach((q) => {
      box('seat', '', q.g, q.u0, q.u1, q.v0, q.v1, pan - 2, pan);
      box('seat', '', q.g, q.u0, q.u1, q.v1, q.v1 + 2, pan, pan + 20);
    });
    m.racks.forEach((q) => {
      box('rack', '', q.g, q.u0, q.u1, q.v0, q.v1, D - 9, D - 6);
      box('rack', '', q.g, q.u0, q.u1, q.v0, q.v1 + 1, R.SUBFLOOR, R.SUBFLOOR + 2);
    });

    if (m.stairs) {
      const st = m.stairs, g = st.g;
      [st.v0, st.v1].forEach((v) => face('box', '', [P(g, st.u0, v, 0), P(g, st.u1, v, st.panTop), P(g, st.u1, v, D), P(g, st.u0, v, D)]));
      face('box', '', [P(g, st.u0, st.v0, 0), P(g, st.u1, st.v0, st.panTop), P(g, st.u1, st.v1, st.panTop), P(g, st.u0, st.v1, 0)]);
      face('box', '', [P(g, st.u1, st.v0, st.panTop), P(g, st.u1, st.v1, st.panTop), P(g, st.u1, st.v1, D), P(g, st.u1, st.v0, D)]);
      st.treads.forEach((t) => face('tread', '', [P(g, t.u0, st.v0, t.z), P(g, t.u1, st.v0, t.z), P(g, t.u1, st.v1, t.z), P(g, t.u0, st.v1, t.z)]));
    }
    if (m.ladder) {
      const l = m.ladder, g = l.g;
      box('ladder', '', g, l.u0, l.u1, l.v0, l.v0 + 1.5, R.SUBFLOOR, D);
      box('ladder', '', g, l.u0, l.u1, l.v1 - 1.5, l.v1, R.SUBFLOOR, D);
      for (let z = R.SUBFLOOR + 10; z < D - 2; z += 10) box('ladder', '', g, l.u0, l.u1, l.v0 + 1.5, l.v1 - 1.5, z, z + 1);
    }
    m.dogs.forEach((q) => {
      // the side shared with the blind's end wall is that wall
      box('box', '', q.g, q.u0, q.u1, q.v0, q.v1, D - R.DOG, D, 'tr');
      face('tread', '', [P(q.g, q.u0, q.v0, D - R.DOG + R.DOG_FLOOR), P(q.g, q.u1, q.v0, D - R.DOG + R.DOG_FLOOR), P(q.g, q.u1, q.v1, D - R.DOG + R.DOG_FLOOR), P(q.g, q.u0, q.v1, D - R.DOG + R.DOG_FLOOR)]);
    });
    return faces;
  }

  // Where the ground is open: over the blind, the stairwell and the dog boxes.
  function openings(m) {
    const out = m.segs.map((g, j) => [m.o0[j], m.o0[j + 1], m.oW[j + 1], m.oW[j]]);
    if (m.stairs) out.push(m.stairs.poly);
    m.dogs.forEach((q) => out.push(q.poly));
    return out;
  }

  // ---------- the parts list ----------
  function describe(m) {
    const s = m.s, k = m.k, d = m.dims, plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    const front = m.shelves.filter((q) => q.side === 'front'), back = m.shelves.filter((q) => q.side === 'back');
    const each = (list, f) => { const v = list.map(f); return v.every((x) => x === v[0]) ? v[0] : v.join(', '); };
    const headline = `${s.people}-person ${SHAPE_NAME[s.shape]} blind`;
    const stats = [
      [ftin(d.frontTotal), k === 1 ? 'front wall' : 'front wall, all sections'],
      [ftin(d.overall), 'overall length'],
      [ftin(d.frontToBack), 'front to back'],
      [s.people + (s.dogs ? ' + ' + s.dogs : ''), s.dogs ? 'hunters + ' + (s.dogs > 1 ? 'dogs' : 'dog') : 'hunters'],
      [String(m.butts.front.length + m.butts.back.length), 'buttresses']
    ];
    const parts = [
      ['1', 'Shell', `${plural(k, 'section')}, ${R.W}" wide, ${R.DEPTH}" deep. Front walls ${each(m.segs, (g) => ftin(g.L))}; back walls ${each(m.segs, (g) => ftin(g.Lb))}.`],
      ['1', 'Base plate', `${R.W + 2 * R.FLANGE}" wide: a ${R.FLANGE}" flange beyond the front and back walls, none on the ends${k > 1 ? ', mitered at each bend' : ''}.`],
      [String(m.butts.front.length), 'Front buttresses', `${R.BUTT_FRONT}" tall, ${each(m.spacing.front, inches)} apart.`],
      [String(m.butts.back.length), 'Back buttresses', `${R.BUTT_BACK}" tall, ${each(m.spacing.back, inches)} apart.`],
      ['1 set', 'Subfloor frame and floor', `Expanded metal floor ${R.SUBFLOOR}" above the floor plate, leaving ${R.DEPTH - R.SUBFLOOR}" from floor to rim.`],
      [String(s.people), 'Folding seats', `${R.SEAT}" each on the back wall, pan ${R.SEAT_H}" above the floor, backs fold down.`]
    ];
    const shelfText = (list, o) => `${each(list, (q) => inches(q.w))} wide, ${o.h}" tall, ${o.out + o.lip}" deep. Enclosed, open only to the blind, standing ${o.lip}" inside the wall. Top ${R.SHELF_DROP}" below the rim.`;
    if (front.length) parts.push([String(front.length), 'Front shelf boxes', shelfText(front, R.FRONT_SHELF)]);
    if (back.length) parts.push([String(back.length), 'Back shelf boxes', shelfText(back, R.BACK_SHELF)]);
    if (m.racks.length) parts.push([String(m.racks.length), 'Gun racks', 'One on the front wall ahead of each seat.']);
    if (m.stairs) parts.push(['1', 'Outboard stairwell', `${R.STAIR.w}" wide, ${R.STAIR.run}" run, ${R.STAIR.treads} expanded metal treads ${inches(m.stairs.going)} deep, ${R.STAIR.treads + 1} rises of ${m.stairs.rise.toFixed(1)}", over a sloped pan that drains to the subfloor.`]);
    else parts.push(['1', 'Ladder', 'Fixed to the right end wall at the front corner.']);
    if (s.dogs) parts.push(['1', 'Dog box', `${s.dogs === 2 ? `One box for two dogs, ${R.DOG}" by ${2 * R.DOG}", across the whole left end` : `${R.DOG}" square, on the left end`}. ${R.DOG}" deep, at grade, open top, closed to the blind, expanded metal floor ${R.DOG_FLOOR}" off the bottom, drain plug.`]);

    const notes = [];
    notes.push(k === 1 ? `All ${s.people} seats sit on one ${ftin(m.segs[0].Lb)} back wall.` : `Seats per section, left to right: ${m.segs.map((g) => g.seats).join(', ')}.`);
    if (k === 2 && s.people % 2) notes.push('An odd number of hunters makes the left wing one seat longer than the right.');
    if (k > 1) notes.push(`The inside angle at each bend is ${Math.round(d.insideAngle)}°, and each bend takes ${inches(m.segs[0].lossE)} off the back wall of the sections it joins.`);
    if (k > 1) notes.push(`The outer sections face ${d.spread}° apart. More sweep widens the view to the sides and adds depth front to back.`);
    notes.push(m.stairs ? `Outboard stairs add ${R.STAIR.run}" to the length and keep the whole back wall for seats.` : 'A ladder adds no length, but it lands inside the blind at the front corner by the end seat.');
    if (m.shelves.some((q) => q.w < R.SHELF_MAX)) notes.push(`Shelf boxes are ${R.SHELF_MAX}" wide where the wall allows. On a shorter wall they stop at least ${R.SHELF_MARGIN}" short of each corner or bend.`);
    if (m.racks.length && front.length) notes.push('Gun racks stand in front of the front shelf openings. Whether both fit that wall is a question for the fabricator.');
    const stock = R.STOCK.reduce((p, c) => (Math.abs(c - d.frontTotal) < Math.abs(p - d.frontTotal) ? c : p));
    notes.push(`The nearest common stock length is ${stock / 12} ft. This layout needs ${ftin(d.frontTotal)} of front wall.`);

    const text = [headline.toUpperCase(), 'Configuration ' + encode(s), '', ...stats.map(([v, l]) => `${l}: ${v}`), '', 'Components', ...parts.map(([q, n, t]) => `${/^\d+$/.test(q) ? q + ' x' : q + ' of'} ${n}: ${t}`), '', 'Notes', ...notes.map((t) => '- ' + t), '', 'Concept only. Not for fabrication. The sizing rules come from one custom design and have not been engineered.'].join('\n');
    return { headline, stats, parts, notes, text };
  }

  return { R, LIMITS, DEFAULTS, SHAPE_NAME, inches, ftin, normalize, encode, decode, split, compute, solids, openings, describe };
});
