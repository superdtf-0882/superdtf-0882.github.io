// Self-test for Prioritization for Product Managers at /prioritization/ (OKF-TOGAF#318): the ranking
// core against the published method's own cases and its sample, the workbook's arithmetic against the
// core, the words and rules the owner settled (pinned, so no change alters them unseen), the workbook
// as built, the page's wiring, and where the site lists it.
// Offline; exit 1 on a failing case. Run in prebuild: node scripts/prioritization-self-test.js
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const dir = path.join(root, 'public', 'prioritization');

let failed = 0, checks = 0;
const say = (ok, what, got) => {
  checks++;
  if (ok) return;
  failed++;
  console.error('FAIL: ' + what + (got === undefined ? '' : ' (got ' + JSON.stringify(got) + ')'));
};
const call = (f) => { try { return f(); } catch (e) { return e; } };
const load = (f) => { try { return require(path.join(dir, f)); } catch (e) { return null; } };
const read = (f) => { try { return fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n'); } catch (e) { return ''; } };
const flat = (s) => s.replace(/\s+/g, ' ');
const sha = (x) => crypto.createHash('sha256').update(x).digest('hex');

const core = load('svm-core.js'), F = load('framework.js'), W = load('svm-workbook.js');
say(!!core, 'the ranking core loads from public/prioritization/svm-core.js');
say(!!F, 'the criteria and the weights rule load from public/prioritization/framework.js');
say(!!W, 'the workbook builder loads from public/prioritization/svm-workbook.js');

// 1. One ranking code on two sites. The shared part is pinned here by its fingerprint, and in
// aimaturitymodels.com's own test of lib/svmCore.js by the same one. Neither test reads the network.
const shared = (() => { const t = read('public/prioritization/svm-core.js'), i = t.indexOf("// The Strategic Value Matrix's ranking core -- rules"), m = t.search(/\nreturn \{ round2/); return i >= 0 && m > i ? t.slice(i, m) : ''; })();
say(sha(shared) === 'efb4c835b86d362ae3fb10aec726ade474fe54690282645e624aeddadb70cb8b', "the ranking code is the one aimaturitymodels.com ranks with (lib/svmCore.js there). If it has to change, change it on both sites, and this fingerprint in both sites' tests", sha(shared).slice(0, 12));

if (core && F && W) {
  // 2. The published method's cases: "A calculator that disagrees with them is not this method."
  const conf = core.runConformance(F.CASES);
  say(conf.length === 3 && conf.every((c) => c.ok), "the core passes the method's conformance cases, the one-step control among them", conf.map((c) => c.name + ':' + c.ok));

  // The method's sample, pinned.
  const named = (list) => list.map(([name, pct]) => ({ name, pct }));
  const crit = F.criteriaOf({ valueShare: F.SAMPLE.valueShare, value: named(F.SAMPLE.value), ease: named(F.SAMPLE.ease), weightsOverride: F.SAMPLE.weights });
  say(crit.map((c) => c.weight).join() === '0.3,0.15,0.15,0.1,0.1,0.12,0.08', "the sample carries the method's seven weights", crit.map((c) => c.weight));
  const vKeys = F.SAMPLE.value.map(([n]) => F.keyOf(n)), eKeys = F.SAMPLE.ease.map(([n]) => F.keyOf(n));
  const items = F.SAMPLE.items.map(([name, v, e, needs], i) => { const scores = {}; vKeys.forEach((k, j) => { scores[k] = v[j]; }); eKeys.forEach((k, j) => { scores[k] = e[j]; }); return { id: 'I-' + String(i + 1).padStart(2, '0'), name, scores, needs }; });
  const rankOf = (cr, its) => core.rank(its.map((it) => ({ id: it.id, merit: core.composites(cr, it.scores, (x) => x || 0).merit, v: (it.scores.size || 0) + (it.scores.risk || 0) })), its.flatMap((it) => it.needs.map((p) => ({ prerequisite: p, dependent: it.id }))));
  const ranked = rankOf(crit, items), line = (rs) => rs.map((r) => r.id + ' ' + r.total.toFixed(2)).join(', ');
  say(line(ranked) === 'I-02 14.70, I-01 14.70, I-03 9.84, I-04 9.84, I-05 9.78, I-08 8.80, I-07 5.34, I-06 4.60', "the sample ranks as the method's own page ranks it", line(ranked));
  say(ranked.filter((r) => r.lifted).map((r) => r.id).join() === 'I-02,I-03', 'the two items others need first are lifted, and nothing else');

  // 3. The workbook's arithmetic (passes, sort key, one-at-a-time placing) against the core.
  for (const c of F.CASES) {
    const ms = c.members.map((m) => ({ id: m.id, merit: m.merit, v: m.size_inversion + m.risk_inversion }));
    const rows = W.emulate(ms, c.edges.map(([prerequisite, dependent]) => ({ prerequisite, dependent })));
    const pos = c.expect_order.map((id) => rows.findIndex((r) => r.id === id));
    say(c.expect_order.every((id) => rows.find((r) => r.id === id).total === c.ties_at) && pos.every((p, i) => i === 0 || pos[i - 1] < p), "the workbook's arithmetic passes " + c.name);
  }
  let s = 7; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  let differ = 0, moved = 0;
  for (let n = 0; n < 1500; n++) {
    const count = 3 + Math.floor(rnd() * 16), ms = [], es = [];
    for (let i = 0; i < count; i++) { const sc = {}; for (const c of crit) sc[c.key] = [1, 3, 9, 27][Math.floor(rnd() * 4)]; ms.push({ id: 'I-' + String(i + 1).padStart(2, '0'), merit: core.composites(crit, sc).merit, v: sc.size + sc.risk }); }
    for (let i = 1; i < count; i++) if (rnd() < 0.45) es.push({ prerequisite: ms[Math.floor(rnd() * i)].id, dependent: ms[i].id });
    const show = (rs) => rs.map((x) => x.id + x.total).join(), want = show(core.rank(ms, es));
    if (want !== show(W.emulate(ms, es))) differ++;
    if (want !== show(W.emulate(ms.slice().reverse(), es))) moved++;
  }
  say(differ === 0, "on 1,500 made-up lists the workbook's order and totals are the core's, tie for tie", differ);
  say(moved === 0, 'and they stay so when the same list is written in another order, as after a sort', moved);

  // 4. What the page offers and decides, in the owner's words of 12/30/2026, pinned.
  say(F.STEPS === 6, 'six questions');
  const VALUE = [
    ['Strategic Alignment', 'Moves a stated company strategy forward.'], ['Revenue Quantity', 'How much new revenue it can bring.'],
    ['Revenue Velocity', 'How soon that revenue arrives (esp. for SaaS).'], ['Portfolio Fit', 'Makes your other products stronger, or easier to sell together.'],
    ['Tactical Win', 'Wins a specific deal, launch or moment that is in front of you now.'], ['Customer Commitment', 'Keeps a promise already made to a customer.'],
    ['Customer Retention', 'Keeps the customers you have from leaving.'], ['Innovation / Differentiation', 'Gives you something competitors do not have.'],
    ['Hygiene / Completeness', 'Closes a gap buyers expect any product like yours to have covered.'], ['Market Reach', 'Opens the product to buyers or users it cannot serve today.'],
    ['Cost Saved', 'Lowers what it costs to build, run or support the product.'], ['Regulatory Need', 'Meets a legal or security requirement.'],
  ];
  const EASE = [['Size', 'How much work it is. The smaller the work, the higher the score.'], ['Risk', 'How likely it is to go wrong or be hard to undo. The safer it is, the higher the score.']];
  const MORE = [['Debt paid', 'Pays down technical debt you would otherwise keep carrying.'], ['Reversibility', 'Easy to back out of if it turns out wrong.'], ['Team readiness', 'The team has the skills and the room to do it now.'], ['Few outside dependencies', 'Needs little from other teams, vendors or partners.']];
  const diff = (want, got) => want.map((w, i) => JSON.stringify(w) === JSON.stringify((got || [])[i]) ? '' : w[0]).filter(Boolean).concat((got || []).length === want.length ? [] : ['count ' + (got || []).length]);
  say(!diff(VALUE, F.VALUE_IDEAS).length, 'the twelve value criteria and their meanings, word for word and in order', diff(VALUE, F.VALUE_IDEAS));
  say(!diff(EASE, F.EASE_FIXED).length, 'Size and Risk are always in, with the reminders the owner approved', diff(EASE, F.EASE_FIXED));
  say(!diff(MORE, F.EASE_IDEAS).length && F.EASE_EXTRA === 2, 'four more are offered on the cost side, and two may join', diff(MORE, F.EASE_IDEAS));
  say(F.VALUE_MIN === 3 && F.VALUE_MAX === 6, 'a visitor keeps three to six value criteria');
  say(JSON.stringify(F.WORDS) === JSON.stringify({ size: { 1: 'Huge', 3: 'Large', 9: 'Small', 27: 'Tiny' }, risk: { 1: 'High risk', 3: 'Some risk', 9: 'Low risk', 27: 'Safe' } }), "the cost side's words run the other way from its numbers");
  say(F.SAME === "The same name scores both halves. That's allowed, but the ranking is stronger when the people who will do the work score the ease.", "one name on both halves gets the owner's words", F.SAME);
  const pts = (a) => a.map((pct) => ({ pct })), ws = (a) => F.weightState(pts(a)).ok, es = (a) => !!F.easeState && F.easeState(pts(a)).ok;
  say(!ws([34, 33, 33]) && !es([34, 33, 33]) && !es([25, 25, 25, 25]), 'weights at the even split do not count as decided');
  say(es([50, 50]) && es([60, 40]), 'but Size and Risk alone may stay even');
  say(!ws([40, 33, 33]) && !ws([40, 40, 30]) && !es([50, 40]), 'weights that miss 100 do not open Next');
  say(!ws([60, 40, 0]) && !es([100, 0]), 'a criterion with no points does not open Next');
  say(ws([40, 30, 30]) && es([40, 30, 30]) && ws([20, 10, 20, 20, 15, 15]), 'two or more moved, coming to 100, does');

  // Rule 2: the weights sum to 1.00, the halves keep the split chosen, none is zero, and none that
  // was given more points weighs less. Every split, with points from 1 up.
  const bad = { sum: 0, zero: 0, half: 0, order: 0 }; let tried = 0;
  const vs = [[40, 30, 30], [98, 1, 1], [17, 17, 17, 17, 16, 16], [95, 1, 1, 1, 1, 1], [20, 10, 20, 20, 15, 15], [55, 25, 20]], eas = [[30, 30, 40], [97, 1, 1, 1], [1, 1, 98], [25, 25, 25, 25]];
  for (let a = 1; a < 100; a++) eas.push([a, 100 - a]);
  for (let split = 50; split <= 95; split += 5) for (const v of vs) for (const e of eas) {
    tried++;
    const c = F.criteriaOf({ valueShare: split, value: v.map((pct, i) => ({ name: 'V' + i, pct })), ease: e.map((pct, i) => ({ name: ['Size', 'Risk', 'E2', 'E3'][i], pct })) });
    const h = c.map((x) => Math.round(x.weight * 100)), hv = h.slice(0, v.length), he = h.slice(v.length), add = (l) => l.reduce((x, y) => x + y, 0);
    if (add(h) !== 100) bad.sum++;
    if (h.some((x) => x < 1)) bad.zero++;
    if (add(hv) !== split) bad.half++;
    if ([[v, hv], [e, he]].some(([p, w]) => p.some((x, i) => p.some((y, j) => x > y && w[i] < w[j])))) bad.order++;
  }
  say(tried > 5000 && !bad.sum && !bad.zero && !bad.half && !bad.order, 'rule 2 holds at every split, down to a criterion given one point', bad);
  say(F.criteriaOf({ valueShare: 80, value: [20, 10, 20, 20, 15, 15].map((pct, i) => ({ name: 'V' + i, pct })), ease: [['Size', 30], ['Risk', 30], ['E', 40]].map(([name, pct]) => ({ name, pct })) }).map((c) => c.weight).join() === '0.16,0.08,0.16,0.16,0.12,0.12,0.06,0.06,0.08', "an 80/20 split gives the weights the owner's second test workbook carries");

  // Every criterion has a score of its own, whatever it is called; and no criterion counts on both sides.
  const names = ['A/B', 'A B', 'A-B', 'A_B', 'AB', '\u4ef7\u503c', '\u98ce\u9669', '\u00d6lpreis', 'Alpreis', 'Olpreis', 'size', 'Size', 'Risk', 'c_size', '!', '?', 'A|B', 'A"B'];
  say(new Set(names.map(F.keyOf)).size === names.length, 'names that differ get scores that differ, in any alphabet', names.map(F.keyOf));
  say(names.every((n) => /^[a-z0-9_-]+$/.test(F.keyOf(n))) && F.keyOf('Size') === 'size' && F.keyOf('Risk') === 'risk', "and each score's key is safe to write into the page");
  const st = { value: [{ name: 'Debt Paid' }], ease: [{ name: 'Size' }] };
  say(!!F.taken && F.taken(st, 'debt paid') === 'value' && F.taken(st, 'SIZE') === 'ease' && F.taken(st, 'Reversibility') === '', "a criterion already on one side can't be put on the other");

  // Words for what is ranked.
  const one = { 'portfolio items': 'portfolio item', processes: 'process', process: 'process', analysis: 'analysis', analyses: 'analysis', releases: 'release', boxes: 'box', branches: 'branch', movies: 'movie', stories: 'story', epics: 'epic', series: 'series', status: 'status' };
  const got1 = Object.entries(one).filter(([m, o]) => F.singular(m) !== o).map(([m]) => m + ' > ' + F.singular(m));
  say(!got1.length, 'a unit typed in the plural is read as one', got1);
  const many = { process: 'processes', analysis: 'analyses', story: 'stories', box: 'boxes', release: 'releases', bet: 'bets', movie: 'movies', series: 'series', branch: 'branches' };
  const got2 = Object.entries(many).filter(([o, m]) => F.plural(o) !== m).map(([o]) => o + ' > ' + F.plural(o));
  say(!got2.length, 'and written back in the plural', got2);

  // Opening the sample leaves the visitor's own work alone.
  const mine = { isSample: false, unit: 'bet', items: [1] }, demo = { isSample: true, unit: 'initiative', items: [2] };
  say(!!F.keep && F.keep(demo, mine) === mine && F.keep(mine, null) === mine && F.keep(demo, null) === null, "what is saved is the visitor's own matrix, never the sample");

  // 5. The workbook as built, with its library beside the page.
  const lib = call(() => fs.readFileSync(path.join(dir, 'exceljs.min.js')));
  say(Buffer.isBuffer(lib) && sha(lib) === '7e49da68588e250dbb8bba190d2caa8ab3787cc0284bda1d8b2f805c4df742c9', "exceljs.min.js is ExcelJS 4.4.0's own dist/exceljs.min.js, byte for byte", Buffer.isBuffer(lib) ? sha(lib).slice(0, 12) : 'not there');
  say(/The MIT License/.test(read('public/prioritization/exceljs.LICENSE.txt')) && /Guyon Roche/.test(read('public/prioritization/exceljs.LICENSE.txt')), 'its licence sits beside it');
  const ExcelJS = load('exceljs.min.js');
  if (ExcelJS && ExcelJS.Workbook) {
    const wb = W.build(ExcelJS, { title: 'Sample', unit: 'initiative', units: 'initiatives', valueScorer: 'Product', easeScorer: 'Engineering', criteria: crit, items: items.map((it) => Object.assign({ note: '', reach: '' }, it)) });
    say(wb.worksheets.map((w) => w.name).join() === 'Start here,Criteria,Items,Ranking,Lift,Order', 'six tabs, the ranking ahead of the two working tabs', wb.worksheets.map((w) => w.name));
    const cells = []; wb.eachSheet((w) => w.eachRow((row) => row.eachCell((c) => { if (c.value && typeof c.value === 'object' && c.value.formula) cells.push({ tab: w.name, at: c.address, f: c.value.formula, r: c.value.result }); })));
    const rk = wb.getWorksheet('Ranking'), got = [], val = (c) => { const x = c.value; return x && typeof x === 'object' ? x.result : x; };
    for (let r = 5; r < 5 + W.ROWS; r++) if (val(rk.getCell(r, 2))) got.push(val(rk.getCell(r, 2)) + ' ' + Number(val(rk.getCell(r, 7))).toFixed(2));
    say(got.join(', ') === line(ranked), "the results stored in the Ranking tab are the core's ranking", got);
    const it = wb.getWorksheet('Items'); let shown = 0;
    for (let r = 5; r < 5 + items.length; r++) for (let c = 1; c <= it.columnCount; c++) { const x = it.getCell(r, c).value; if (x && typeof x === 'object' && x.formula && typeof x.result === 'number') shown++; }
    say(cells.length > 2000 && shown === items.length * 5, 'the figures a reader looks for are stored beside their formulas, so the workbook is not blank where it is opened without recalculating', [cells.length, shown]);
    say(cells.some((c) => /_xlfn\.MAXIFS/.test(c.f)) && !cells.some((c) => /(^|[^.A-Z_])MAXIFS\(/.test(c.f)), 'MAXIFS is written the way a workbook file must name it');
    const dv = Object.keys(it.dataValidations.model);
    say(dv.length === 2 && dv.every((k) => /^[A-Z]+5:[A-Z]+34$/.test(k)), 'two dropdown rules on the Items tab, each one range, none overlapping', dv);
    const a2 = (n) => String(wb.getWorksheet(n).getCell('A2').value || '');
    say(/ignore this tab, but do not delete it/.test(a2('Lift')) && /ignore this tab, but do not delete it/.test(a2('Order')), 'the Lift and Order tabs say they can be ignored but not deleted');

    // People sort, add and delete rows. No other tab may name a row of the Items tab outright, or it
    // follows the row it named when rows move; and no row of Items may name another tab's row.
    // Only the heading's cell, $A$4, is named, to count down from.
    const loose = cells.filter((c) => c.tab !== 'Items' && /Items!/.test(c.f.replace(/Items!\$A\$4/g, '')) && /Items!\$?[A-Z]+\$?\d/.test(c.f.replace(/Items!\$A\$4/g, '')));
    say(loose.length === 0, 'no other tab names a row of the Items tab, so sorting, adding or deleting rows cannot break or cross the ranking', loose.slice(0, 2).map((c) => c.tab + ' ' + c.at + ' ' + c.f));
    const tied = cells.filter((c) => c.tab === 'Items' && /(Lift|Ranking|Order)!\$?[A-Z]+\d/.test(c.f));
    say(tied.length === 0, "and no row of Items is tied to another tab's row", tied.slice(0, 2).map((c) => c.at + ' ' + c.f));
    const full = cells.filter((c) => c.tab === 'Ranking' && /past the 30/.test(c.f));
    say(full.length === 1 && cells.some((c) => c.tab === 'Items' && /Past the 30/.test(c.f)), 'an item past the thirtieth is said to be left out, on the Ranking tab and beside the item');
    const start = []; wb.getWorksheet('Start here').eachRow((r) => start.push(String(r.getCell(1).value || '')));
    say(/sort, add or delete rows/i.test(start.join('\n')), 'the first tab says rows can be sorted, added and deleted');
    const c5 = wb.getWorksheet('Criteria'), mean = []; c5.eachRow((r) => mean.push(String(r.getCell(6).value || '')));
    say(!/inverted/i.test(F.EASE_FIXED.map((x) => x[1]).join()) && c5.getCell('F4').value === 'What it means', 'and the Criteria tab carries what each criterion means');
  }
}

// 6. The page.
const LINE = 'A tool for product managers to build their own prioritization matrix: their criteria, their weights, a ranking that computes itself, and an Excel model to take away.';
const page = read('public/prioritization/index.html'), app = read('public/prioritization/app.js'), all = page + app + read('public/prioritization/framework.js') + read('public/prioritization/svm-workbook.js');
say(/^<!doctype html>/i.test(page) && /<html lang="en">/.test(page) && /<meta name="viewport"/.test(page), 'it is a full document');
say(/<title>Prioritization for Product Managers — David Facer<\/title>/.test(page), 'its tab reads Prioritization for Product Managers — David Facer');
say((page.match(/<h1\b/g) || []).length === 1 && /<h1>Prioritization for Product Managers<\/h1>/.test(page), 'it has one main heading, its title');
say(page.includes('<meta name="description" content="' + LINE + '">'), "its description is the owner's, word for word");
const srcs = (page.match(/<script src="[^"]+"/g) || []).map((x) => x.slice(13, -1));
say(srcs.join() === ['svm-core', 'svm-workbook', 'framework', 'app'].map((x) => '/prioritization/' + x + '.js').join(), 'it loads its four scripts from its own folder, and not the spreadsheet library', srcs);
say(/\/prioritization\/exceljs\.min\.js/.test(app) && /function library\(/.test(app), 'the library is loaded when a visitor asks for the workbook');
say(!!app && !/window\.claude|claude:/.test(all), "nothing is left from the preview's own host");
say(!!app && !/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|document\.cookie/.test(all), 'nothing a visitor types is sent anywhere');
const outside = (all.match(/https?:\/\/[^"'`) <]+/g) || []).filter((u) => !/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|davidfacer\.com|aimaturitymodels\.com)(\/|$)/.test(u) && !/^http:\/\/www\.w3\.org\//.test(u));
say(!!page && outside.length === 0, 'its only outside addresses are the fonts and the two sites it links to', outside);
say(/SVMCore\.runConformance\(CASES\)/.test(app) && /FAILS the/.test(app), 'the page runs the conformance cases on every load and says so if they fail');
say(/SVMCore\.rank\(/.test(app) && !/function lift\(|function order\(/.test(app), 'the page ranks with the core and has no arithmetic of its own');
say(/href="https:\/\/aimaturitymodels\.com\/models\/prioritization\/strategic-value-matrix\/"/.test(page), 'it links to the method it follows');
say(/href="\/sampleprototypes\/"/.test(page) && /<a class="name" href="https:\/\/davidfacer\.com\/"/.test(page), 'it links back to the prototypes and the home page');
say(/keep\(S, MINE\)/.test(app), "it saves only the visitor's own matrix");
say(/h\.focus\(\{ preventScroll: true \}\)/.test(app) && /<h2 tabindex="-1"/.test(app), "after Next, the keyboard's place goes to the new question");
// On a phone: one criterion at a time across all the items, each item's own screen, and the ranking in a bar.
say(/function critHtml\(/.test(app) && /function itemHtml\(/.test(app) && /function rankHtml\(/.test(app) && /function barHtml\(/.test(app), 'the phone has its four parts: a criterion, an item, the ranking and the bar');
say(/\.b4 button \{[^}]*min-height: 44px/.test(page), 'its score buttons are tall enough for a thumb');

// 7. Where the site lists it: fourth of the prototypes, straight below Market Readiness.
const listed = (read('public/sampleprototypes/index.html').match(/<a href="[^"]+"[\s\S]*?<\/a>/g) || []).filter((c) => /<h2/.test(c));
const at = listed.findIndex((c) => /^<a href="\/prioritization\/"/.test(c)), card = listed[at] || '';
say(at === 3 && /^<a href="\/marketmodel\/"/.test(listed[2]) && /^<a href="\/duckblind\/"/.test(listed[4] || ''), 'its card comes fourth, below Market Readiness and above the duck blind', at);
say(!!card && !/target="_blank"/.test(card), 'and opens in the same tab');
say(/Prioritization for Product Managers/.test(card) && flat(card).includes(LINE), "the card carries its title and the owner's description, word for word");
const llms = read('public/llms.txt');
say(/\n\/prioritization\/\n/.test(llms) && flat(llms).includes(LINE), 'llms.txt lists /prioritization/ with that description');
say(/<loc>https:\/\/davidfacer\.com\/prioritization\/<\/loc>/.test(read('public/sitemap.xml')), 'the sitemap lists it');
say(/'\/prioritization\/'/.test(read('next.config.js')), 'the site serves it at its address');
let pkg = {};
try { pkg = JSON.parse(read('package.json')); } catch (e) { pkg = {}; }
say(/prioritization-self-test\.js/.test((pkg.scripts || {}).prebuild || ''), "the site's build runs this test");

if (failed) { console.error(failed + ' of ' + checks + ' check(s) failed.'); process.exit(1); }
console.log('Self-test passed: ' + checks + ' checks.');
