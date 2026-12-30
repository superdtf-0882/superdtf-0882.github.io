// Duck Blind Configurator at /duckblind/: the geometry held to the design it was generalised from and to
// its own rules across every configuration the page can reach, then the three drawings and the PDF sheet, then the
// page itself and where the site lists it (OKF-TOGAF#296).
// Run: node scripts/duckblind-self-test.js
'use strict';
const fs = require('fs');
const path = require('path');
const dir = process.env.DUCKBLIND_DIR || path.join(__dirname, '..', 'public', 'duckblind');
const B = require(path.join(dir, 'blind.js'));
const S = require(path.join(dir, 'sheets.js'));
const { R } = B;
let pass = 0, fail = 0;
const say = (ok, what, got) => { if (ok) pass++; else { fail++; console.log('FAIL  ' + what + (got === undefined ? '' : '  [' + got + ']')); } };
const near = (a, b, tol) => Math.abs(a - b) <= (tol === undefined ? 0.06 : tol);

console.log('--- the reference design: 8 seats, open V, 10 degrees (concept revision 1) ---');
{
  const m = B.compute({ people: 8, dogs: 1, shape: 'v', sweep: 10, popouts: 'both', racks: false, entry: 'stairs' });
  say(m.k === 2 && m.segs.every((g) => g.seats === 4), 'two wings of four seats');
  say(m.segs.every((g) => g.L === 90), 'front wall 7\'-6" per wing', m.segs.map((g) => g.L));
  say(m.dims.frontTotal === 180, '15\'-0" along the front');
  say(m.segs.every((g) => near(g.Lb, 81.54)), 'back wall 6\'-9 1/2" per wing', m.segs[0].Lb);
  say(B.ftin(m.segs[0].Lb) === '6\'-9 1/2"', 'and it reads so', B.ftin(m.segs[0].Lb));
  say(m.dims.insideAngle === 160, '160 degrees inside the apex', m.dims.insideAngle);
  say(B.ftin(m.dims.across) === '14\'-9 1/4"', 'across wing ends 14\'-9 1/4"', B.ftin(m.dims.across));
  say(near(m.F[1][1] - m.F[0][1], 15.63), 'outer front corners 15 5/8" behind the apex', m.F[1][1]);
  say(B.ftin(m.dims.overall) === '21\'-4"', 'overall 21\'-4", dog box to stairwell', B.ftin(m.dims.overall));
  say(near(m.dims.frontToBack, 90, 2.5), 'about 7\'-6" front to back', m.dims.frontToBack);
  say(m.butts.front.length === 9 && m.butts.back.length === 9, '9 front and 9 back buttresses', m.butts.front.length + '/' + m.butts.back.length);
  say(near(m.spacing.front[0], 22.5) && near(m.spacing.back[0], 20.38), 'spaced 22 1/2" in front, 20 3/8" behind', m.spacing.front[0] + ' ' + m.spacing.back[0]);
  const f = m.shelves.filter((q) => q.side === 'front'), b = m.shelves.filter((q) => q.side === 'back');
  say(f.length === 2 && b.length === 2 && m.shelves.every((q) => q.w === 60), 'four 60" shelf boxes, one front and one back per wing');
  say(near(f[0].u0, 15) && near(m.segs[0].L - f[0].u1, 15), 'front shelves 15" from apex and end');
  say(near(b[0].u0 - m.segs[0].lossS, 10.77) , 'back shelves about 10 3/4" from each end', b[0].u0);
  say(f[0].z1 === 48 && f[0].z0 === 36 && b[0].z0 === 30, 'shelf tops 12" below the rim, resting on the buttresses');
  say(m.stairs && m.stairs.treads.length === 4 && near(m.stairs.rise, 9.6) && m.stairs.going === 14, 'four 14" treads, five rises of 9.6"');
  say(m.dogs.length === 1 && m.dogs[0].u1 === 0 && m.dogs[0].across === 24, 'one 24" dog box, on the end opposite the stairs');
  const d = B.describe(m);
  say(d.headline === '8-person open V blind', 'the headline', d.headline);
  say(d.parts.find((p) => p[1] === 'Front shelf boxes')[2].startsWith('60" wide'), 'the list gives the shelf width it drew');
}

console.log('--- every configuration the page can reach ---');
{
  let n = 0;
  const bad = {};
  const mark = (ok, what, cfg) => { if (!ok && !bad[what]) bad[what] = cfg; };
  for (const shape of ['straight', 'v', 'double']) for (let people = 2; people <= 14; people++) for (const sweep of [5, 10, 17, 25])
    for (const dogs of [0, 1, 2]) for (const popouts of ['none', 'front', 'both']) for (const entry of ['stairs', 'ladder']) for (const extras of [false, true]) {
      const cfg = { shape, people, sweep, dogs, popouts, entry, racks: extras };
      const m = B.compute(cfg), s = m.s, code = B.encode(cfg);
      n++;
      mark(m.segs.reduce((t, g) => t + g.seats, 0) === s.people && m.seats.length === s.people, 'every hunter has a seat', code);
      mark(s.people >= B.LIMITS.minPeople[s.shape], 'no shape with fewer hunters than it has sections need', code);
      mark(m.segs.every((g) => g.seats >= 1), 'no section without a seat', code);
      mark(m.k !== 3 || m.segs[0].seats === m.segs[2].seats, 'a double V is symmetric', code);
      mark(m.segs.every((g) => g.Lb >= g.seats * R.SEAT + R.SEAT_SLACK - 1e-6), 'every back wall holds its seats', code);
      mark(m.spacing.front.concat(m.spacing.back).every((x) => x <= R.BUTT_MAX + 1e-9), 'no buttress more than 24" from the next', code);
      mark(m.segs.every((g, j) => near(m.pt(g, g.lossS, R.W)[0], m.oW[j][0], 1e-6) && near(m.pt(g, g.L - g.lossE, R.W)[1], m.oW[j + 1][1], 1e-6)), 'back walls meet at the miters', code);
      mark(m.shelves.every((q) => q.w >= 9 && q.w <= R.SHELF_MAX && Number.isInteger(q.w) && q.u0 >= (q.side === 'back' ? q.g.lossS : 0) - 1e-9 && q.u1 <= q.g.L - (q.side === 'back' ? q.g.lossE : 0) + 1e-9), 'every shelf fits its wall', code);
      mark(m.shelves.filter((q) => q.side === 'front').length === (s.popouts === 'none' ? 0 : m.k) && m.shelves.filter((q) => q.side === 'back').length === (s.popouts === 'both' ? m.k : 0), 'every section gets the shelves that were asked for', code);
      mark(m.shelves.every((q) => q.w === R.SHELF_MAX || Math.min(q.u0 - (q.side === 'back' ? q.g.lossS : 0), q.g.L - (q.side === 'back' ? q.g.lossE : 0) - q.u1) >= R.SHELF_MARGIN - 1e-9), 'a shelf narrower than 60" still stops 6" short of each corner', code);
      {
        // two back shelf boxes either side of a bend stay on their own sides of the miter
        let clear = true;
        const back = m.shelves.filter((q) => q.side === 'back');
        for (let j = 1; j < m.k; j++) {
          const a = back.find((q) => q.g === m.segs[j - 1]), b = back.find((q) => q.g === m.segs[j]);
          if (!a || !b) continue;
          const o = m.o0[j], d = [m.oW[j][0] - o[0], m.oW[j][1] - o[1]], len = Math.hypot(d[0], d[1]);
          const side = (p) => (d[0] * (p[1] - o[1]) - d[1] * (p[0] - o[0])) / len;
          const pa = m.pt(a.g, a.u1, a.v1), pb = m.pt(b.g, b.u0, b.v1);
          if (!(side(pa) * side(pb) < 0 && Math.abs(side(pa)) > 0.4 && Math.abs(side(pb)) > 0.4)) clear = false;
        }
        mark(clear, 'back shelves either side of a bend do not meet', code);
      }
      mark(m.dogs.length === (s.dogs ? 1 : 0) && (!s.dogs || m.dogs[0].across === 24 * s.dogs), 'one dog box at most, twice as wide for two dogs', code);
      mark(m.seats.every((q) => q.u0 >= q.g.lossS && q.u1 <= q.g.L - q.g.lossE), 'every seat is on its back wall', code);
      mark(!!m.stairs !== !!m.ladder, 'stairs or a ladder, never both', code);
      mark(!m.stairs || m.stairs.treads.every((t) => t.z > (m.stairs.panTop * (t.u1 - m.stairs.u0)) / R.STAIR.run + 1), 'every tread clears the pan beneath it', code);
      const faces = B.solids(m);
      mark(faces.length > 10 && faces.every((f) => f.pts.length >= 3 && f.pts.every((p) => p.length === 3 && p.every(Number.isFinite))), 'every face is finite', code);
      mark(faces.every((f) => f.pts.every((p) => p[2] >= -1e-9 && p[2] <= R.DEPTH + 1e-9)), 'nothing below the floor plate or above the rim', code);
      const d = B.describe(m);
      const qty = (name) => { const p = d.parts.find((x) => x[1] === name); return p ? Number(p[0]) : 0; };
      mark(qty('Front buttresses') === m.butts.front.length && qty('Folding seats') === s.people && qty('Gun racks') === m.racks.length && qty('Front shelf boxes') === m.shelves.filter((q) => q.side === 'front').length, 'the list counts what was drawn', code);
      mark(!/NaN|undefined|Infinity/.test(d.text), 'no broken number in the spec', code);
      mark(B.encode(B.decode(code)) === code, 'a configuration survives its own code', code);
    }
  console.log('    ' + n + ' configurations');
  for (const what of ['every hunter has a seat', 'no shape with fewer hunters than it has sections need', 'no section without a seat', 'a double V is symmetric', 'every back wall holds its seats', 'no buttress more than 24" from the next', 'back walls meet at the miters', 'every shelf fits its wall', 'every section gets the shelves that were asked for', 'a shelf narrower than 60" still stops 6" short of each corner', 'back shelves either side of a bend do not meet', 'one dog box at most, twice as wide for two dogs', 'every seat is on its back wall', 'stairs or a ladder, never both', 'every tread clears the pan beneath it', 'every face is finite', 'nothing below the floor plate or above the rim', 'the list counts what was drawn', 'no broken number in the spec', 'a configuration survives its own code'])
    say(!bad[what], what, bad[what]);
}

console.log('--- the answers themselves ---');
say(B.split(8, 3).join() === '3,2,3' && B.split(7, 3).join() === '2,3,2' && B.split(9, 3).join() === '3,3,3', 'three sections share seats evenly');
say(B.normalize({ shape: 'double', people: 2 }).people === 3, 'a double V starts at three hunters');
say(B.normalize({ people: 99 }).people === 14 && B.normalize({ sweep: 1 }).sweep === 5, 'out-of-range answers are held to the limits');
say(B.decode('nonsense') === null && B.decode('#v8-10-d1-pb-r0-es').people === 8 && B.decode('v8-10-d1-pb-c0-r0-es').people === 8, 'a bad code is refused, a good one read');
say(B.inches(22.5) === '22 1/2"' && B.inches(0.5) === '1/2"' && B.ftin(256.05) === '21\'-4"', 'lengths read as a fabricator writes them');
{
  const m = B.compute({ people: 9, shape: 'double', sweep: 10, dogs: 2, entry: 'ladder' });
  say(m.segs.map((g) => g.L).join() === '66,70,66', 'nine in a double V: 5\'-6", 5\'-10", 5\'-6"', m.segs.map((g) => g.L));
  say(m.dogs.length === 1 && m.dogs[0].across === 48 && !m.stairs, 'one 48" box for two dogs, and a ladder');
  const six = B.compute({ people: 6, shape: 'double', sweep: 10 });
  say(six.segs.map((g) => g.seats).join() === '2,2,2' && six.shelves.length === 6, 'two seats a section still gets every shelf', six.shelves.length);
  say(six.shelves.filter((q) => q.side === 'front').map((q) => q.w).join() === '34,38,34', 'its front shelves: 34", 38", 34"', six.shelves.map((q) => q.w));
  const faces = B.solids(B.compute({}));
  say(faces.filter((f) => f.mat === 'shelf').some((f) => f.pts.some((p) => Math.abs(p[1] - B.compute({}).pt(B.compute({}).segs[0], 15, 1)[1]) < 1e-6)), 'a shelf box stands 1" inside the wall');
}

console.log('--- the drawings and the PDF sheet ---');
{
  const finite = (d) => d.w > 0 && d.h > 0 && d.items.length > 10 && d.items.every((it) => (it.k === 'text' ? it.p.concat([it.size]) : it.k === 'line' ? it.a.concat(it.b) : [].concat(...it.pts)).every(Number.isFinite));
  // The file must be one a reader can open: every object where the table says it is, every stream as long as it says.
  const sound = (f) => {
    if (!f.startsWith('%PDF-1.4\n') || !f.endsWith('%%EOF\n') || /[^\x00-\x7F]/.test(f) || /NaN|undefined|Infinity/.test(f)) return 'head, tail or a broken number';
    const at = Number((/startxref\n(\d+)\n%%EOF\n$/.exec(f) || [])[1]);
    if (!f.startsWith('xref\n', at)) return 'startxref';
    const rows = f.slice(at).split('\n').slice(3).filter((r) => / n $/.test(r)).map((r) => Number(r.slice(0, 10)));
    if (!rows.length || !rows.every((o, i) => f.startsWith((i + 1) + ' 0 obj\n', o))) return 'an object is not where the table says';
    const streams = [...f.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g)];
    if (!streams.length || !streams.every((x) => Number(x[1]) === x[2].length)) return 'a stream length';
    if (streams.length !== Number((/\/Count (\d+)/.exec(f) || [])[1])) return 'the page count';
    if (!streams.every((x) => (x[2].match(/\bBT\b/g) || []).length === (x[2].match(/\bET\b/g) || []).length && (x[2].match(/(^|\s)q(\s|$)/g) || []).length === (x[2].match(/(^|\s)Q(\s|$)/g) || []).length)) return 'unbalanced text or graphics state';
    return '';
  };
  let drawn = '', filed = '', n = 0;
  for (const shape of ['straight', 'v', 'double']) for (const people of [2, 3, 6, 9, 14]) for (const sweep of [5, 25]) for (const dogs of [0, 2]) for (const popouts of ['none', 'both']) for (const entry of ['stairs', 'ladder']) {
    const cfg = { shape, people, sweep, dogs, popouts, entry, racks: dogs === 2 }, m = B.compute(cfg), code = B.encode(cfg);
    n++;
    for (const view of ['plan', 'front', 'side']) { const d = S[view](m); if (!finite(d) || !d.caption || /NaN|undefined/.test(S.svg(d).html)) drawn = drawn || code + ' ' + view; }
    const why = sound(S.pdf(m, B.describe(m), { date: '22 December 2026' }));
    if (why) filed = filed || code + ': ' + why;
  }
  // The front drawing is what someone standing in front sees: the plan's right end, with the stairs, on the left.
  {
    const mid = (it) => { const xs = it.pts.map((p) => p[0]); return (Math.min(...xs) + Math.max(...xs)) / 2; };
    const box = (d, s) => d.items.filter((it) => it.k === 'poly' && it.s === s).map(mid);
    const a = B.compute({ dogs: 1, entry: 'stairs' }), fa = S.front(a), pa = S.plan(a), shell = box(fa, 'shell')[0];
    const [stairs, dog] = box(fa, 'box'), [pStairs, pDog] = box(pa, 'box');
    say(pDog < pStairs && stairs < shell && dog > shell, 'the front drawing is seen from in front: stairs left, dog box right', [stairs, shell, dog]);
    const l = S.front(B.compute({ entry: 'ladder', dogs: 0 }));
    say(box(l, 'hiddenBox')[0] < box(l, 'shell')[0] && /ladder/.test(l.caption) && /at the left is the ladder/.test(l.caption), 'and its ladder is on the left, as its caption says');
    say(/seen from in front, so the right end of the plan is on the left here/.test(fa.caption), 'and its caption says which way it is seen');
  }
  say(!drawn, 'every drawing is whole, on ' + n + ' configurations', drawn);
  say(!filed, 'every PDF sheet is a sound file', filed);
  const m = B.compute({}), d = B.describe(m), f = S.pdf(m, d, { date: '22 December 2026' });
  say(f.includes('(8-person open V blind)') && f.includes('configuration v8-10-d1-pb-r0-es') && f.includes('22 December 2026'), 'the sheet names the blind, its configuration and its date');
  say(d.parts.every((p) => f.includes('(' + p[1] + ')')), 'it lists every component');
  say(f.includes("21'-4\" overall") && f.includes('160\\260'), 'its plan carries the overall length and the angle at the bend');
  say(S.filename(m) === 'duck-blind-v8-10-d1-pb-r0-es.pdf' && S.bytes(f).length === f.length, 'it is saved under its configuration, byte for byte');
  say(S.svg(S.plan(m), 'paper').html !== S.svg(S.plan(m), 'screen').html && S.plan(m).items.length === S.plan(m).items.length, 'the page and the paper draw one drawing in two palettes');
}

console.log('--- what leaves the page says what it is ---');
{
  const m = B.compute({}), d = B.describe(m), f = S.pdf(m, d, { date: '22 December 2026' });
  const pages = [...f.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((x) => x[1]);
  say(pages.length > 1 && pages.every((p) => p.includes('Concept only.') && p.includes('Not for fabrication.') && p.includes('have not been engineered.')), 'every PDF page says concept only, not for fabrication and not engineered');
  // The longest sheet the page can make, so a page added later carries the words too.
  const big = B.compute({ shape: 'double', people: 14, dogs: 2, popouts: 'both', racks: true, entry: 'stairs', sweep: 25 });
  const bigPages = [...S.pdf(big, B.describe(big), {}).matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((x) => x[1]);
  say(bigPages.every((p) => p.includes('Not for fabrication.')), 'and so does every page of the largest blind', bigPages.length);
  say(/Concept only\. Not for fabrication\./.test(d.text) && /have not been engineered/.test(d.text), 'the copied text says so too');
}

console.log('--- the page, and where the site lists it ---');
{
  const root = path.join(__dirname, '..');
  const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n'); } catch (e) { return ''; } };
  const flat = (s) => s.replace(/\s+/g, ' ');
  // The card's line is the owner's (1582-CC), held to one text on the page, its card and llms.txt.
  const LINE = 'A configurator for a custom steel pit duck blind: six questions, and a 3D model, three dimensioned drawings and a parts list redraw.';
  const page = read('public/duckblind/index.html');
  say(!!page, 'the page exists at /duckblind/');
  say(/<title>Duck Blind Configurator — David Facer<\/title>/.test(page), 'its tab reads Duck Blind Configurator — David Facer');
  say(page.includes('<meta name="description" content="' + LINE + '">'), "its description is the owner's line, word for word");
  say(/<script src="\/duckblind\/blind\.js"><\/script>\s*<script src="\/duckblind\/sheets\.js"><\/script>/.test(page), 'it loads its geometry and its drawings from the tested files');
  say(/have not been engineered/.test(page) && /Concept only\./.test(page), 'the page says it is a concept and has not been engineered');
  say(!!page && !/duckblindSave/.test(page), 'it saves its PDF by an ordinary download, with nothing left from the preview');
  const scripts = page + read('public/duckblind/blind.js') + read('public/duckblind/sheets.js');
  say(!!page && !/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|document\.cookie/.test(scripts), 'it stores and sends nothing');
  const outside = (page.match(/(?:src|href)="https?:\/\/[^"]+"/g) || []).filter((u) => !/fonts\.googleapis\.com|fonts\.gstatic\.com|davidfacer\.com/.test(u));
  say(!!page && outside.length === 0, 'it loads nothing from outside but Google Fonts', outside);
  // An input is labelled by aria-label or by a <label for> naming its id; a button by its words or its aria-label.
  const inputs = (page.match(/<(?:input|select|textarea)\b[^>]*>/g) || []);
  const bare = inputs.filter((a) => !/aria-label="/.test(a) && !page.includes('<label for="' + ((a.match(/\bid="([^"]+)"/) || [])[1] || '?') + '"'));
  say(inputs.length > 0 && bare.length === 0, 'every input carries a label', bare);
  const buttons = [...page.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].filter((b) => !/aria-label="/.test(b[1]) && !/[A-Za-z0-9]/.test(b[2].replace(/&\w+;/g, '')));
  say(!!page && buttons.length === 0, 'every button says what it does', buttons.map((b) => b[0]));
  say(/<a class="name" href="(?:https:\/\/davidfacer\.com)?\/"/.test(page), 'it links back to the home page');

  const listed = (read('public/sampleprototypes/index.html').match(/<a href="[^"]+"[\s\S]*?<\/a>/g) || []).filter((c) => /<h2/.test(c));
  const at = listed.findIndex((c) => /^<a href="\/duckblind\/"/.test(c)), card = listed[at] || '';
  // OKF-TOGAF#300: Market Readiness joined the product management tools, so there are three above it.
  say(at === 4 && /^<a href="\/userstories\/"/.test(listed[0]) && /^<a href="\/prodmanfinance\/"/.test(listed[1]) && /^<a href="\/marketmodel\/"/.test(listed[2]) && /^<a href="\/prioritization\/"/.test(listed[3]), 'its card sits straight below the four product management tools', at);
  say(!!card && !/target="_blank"/.test(card), 'and opens in the same tab');
  say(/Duck Blind Configurator/.test(card) && flat(card).includes(LINE), "the card carries its title and the owner's line, word for word");
  const llms = read('public/llms.txt');
  say(/\n\/duckblind\/\n/.test(llms) && flat(llms).includes(LINE), 'llms.txt lists /duckblind/ with that line');
  say(/<loc>https:\/\/davidfacer\.com\/duckblind\/<\/loc>/.test(read('public/sitemap.xml')), 'the sitemap lists it');
  say(/'\/duckblind\/'/.test(read('next.config.js')), 'the site serves it at its address');
  let pkg = {};
  try { pkg = JSON.parse(read('package.json')); } catch (e) { pkg = {}; }
  say(/duckblind-self-test\.js/.test((pkg.scripts || {}).prebuild || ''), "the site's build runs this test");
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
