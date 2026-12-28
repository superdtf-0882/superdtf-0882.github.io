// Self-test for Market Readiness for Product Managers at /marketmodel/: its sums, checked against
// answers worked out by hand, the page's wiring, and where the site lists it (OKF-TOGAF#300).
// Offline; exit 1 on a failing case. Run in prebuild: node scripts/marketmodel-self-test.js
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

let failed = 0;
const say = (ok, what, got) => {
  if (ok) return;
  failed++;
  console.error('FAIL: ' + what + (got === undefined ? '' : ' (got ' + JSON.stringify(got) + ')'));
};
const near = (a, b, tol = 1e-9) => Number.isFinite(a) && Math.abs(a - b) <= tol;
const call = (f) => { try { return f(); } catch (e) { return e; } };

let M;
try { M = require(path.join(root, 'public', 'marketmodel', 'market.js')); } catch (e) { M = null; }
say(!!M, 'the sums load from public/marketmodel/market.js');

if (M) {
  // Stages on the adoption curve.
  say(M.stage(15.9) === 'early' && M.stage(16) === 'majority' && M.stage(49.9) === 'majority' && M.stage(50) === 'mainstream', 'stages break at 16% and 50%');

  // The ladder: level 0 is everyone; a rising share is capped at the level below.
  const lad = M.ladder([80, 90, 30, 40]);
  say(lad.join() === '100,80,80,30,30', 'a harder level is capped at the easier one below it', lad);
  say(M.rises([80, 90, 30, 40]) && !M.rises([80, 50, 30, 10]), 'rising shares are reported, falling ones are not');

  // Moving up the levels: 0.5 a year, level 3 in year 2 reads today's level 2.
  const sh = [85, 50, 25, 10];
  say(near(M.shareAt(sh, 3, 0.5, 2), 50), 'level 3 two years on, at half a level a year, is today\'s level 2: 50%', M.shareAt(sh, 3, 0.5, 2));
  say(near(M.shareAt(sh, 4, 0.5, 3), 37.5), 'level 4 three years on is halfway between levels 2 and 3: 37.5%', M.shareAt(sh, 4, 0.5, 3));
  say(near(M.shareAt(sh, 1, 0.5, 2), 100), 'a level the market has passed is open to everyone');
  say(near(M.shareAt(sh, 2, 0, 3), 50), 'a market that isn\'t moving keeps today\'s shares');

  // Joint share: smallest if capabilities move together, product if unrelated, in between otherwise.
  const j = M.joint([50, 40, 20], 70);
  say(near(j.min, 20) && near(j.prod, 4) && near(j.likely, 0.7 * 20 + 0.3 * 4), 'joint share of 50, 40 and 20: min 20, product 4, likely 15.2 at 70%', j);
  say(near(M.joint([50, 40], 100).likely, 40) && near(M.joint([50, 40], 0).likely, 20), 'fully together is the smallest share; unrelated is the product');

  // A whole model: the example's three capabilities, worked by hand for year 2.
  const dim = (speed, s) => ({ speed, levels: s.map((share) => ({ share })), plan: [1, 2, 3, 4] });
  const model = { together: 70, dims: [dim(0.5, [85, 50, 25, 10]), dim(0.4, [70, 35, 15, 5]), dim(0.3, [60, 30, 12, 5])] };
  const res = call(() => M.evaluate(model));
  const y2 = Array.isArray(res) && res[2];
  say(y2 && near(y2.shares[0], 50) && near(y2.shares[1], 31) && near(y2.shares[2], 22.8), 'year 2 shares: 50, 31 and 22.8', y2 && y2.shares);
  say(y2 && near(y2.min, 22.8) && near(y2.prod, 0.5 * 0.31 * 0.228 * 100) && y2.neck === 2, 'year 2 is held back by the third capability', y2 && [y2.min, y2.prod, y2.neck]);
  say(y2 && y2.lever && y2.lever.dim === 2 && y2.lever.likely > y2.likely, 'the best single change in year 2 is one level less in the third capability', y2 && y2.lever);
  say(Array.isArray(res) && res[0].lever === null, 'nothing is easier than level 1, so today has no lever');
  say(Array.isArray(res) && res[3].stage === 'early' && res[0].stage === 'mainstream', 'the example runs from mainstream today to early adopters only by year 3');

  // The example market, the enterprise architecture sample, pinned so no change drops or alters it unseen.
  const ex = call(() => M.example());
  const want = [
    ['Data readiness', 0.5, [['Standard CRM and ERP connectors, basic schema mapping', 85], ['Automated entity resolution and one shared taxonomy', 50], ['Real-time ontology updates across silos', 25], ['A self-healing semantic layer across the enterprise', 10]]],
    ['Workflow orchestration', 0.4, [['Rule-based triggers and approval routing', 70], ['AI-assisted triage, with a person approving', 35], ['Multi-agent execution across functions', 15], ['An autonomous control plane governed by policy', 5]]],
    ['Governance and observability', 0.3, [['Role-based access and audit logs', 60], ['Real-time unit-cost telemetry and drift alerts', 30], ['Automated compliance and SLA enforcement', 12], ['Predictive risk simulation and continuous policy tuning', 5]]]
  ];
  const same = ex && ex.market === 'Enterprise operations teams' && ex.buyers === 2000 && ex.together === 70 && ex.win === 10 &&
    Array.isArray(ex.dims) && ex.dims.length === 3 && want.every(([name, speed, levels], i) => {
      const d = ex.dims[i];
      return d.name === name && d.speed === speed && d.plan.join() === '1,2,3,4' &&
        levels.every(([text, share], k) => d.levels[k].text === text && d.levels[k].share === share);
    });
  say(same, 'the example is the enterprise architecture sample: three capabilities, twelve levels, their shares and speeds, unchanged');
  const exr = ex && !(ex instanceof Error) && call(() => M.evaluate(ex));
  say(Array.isArray(exr) && exr.map((r) => Math.round(r.likely)).join() === '53,31,17,8', 'the example reads 53%, 31%, 17% and 8% across the four releases', Array.isArray(exr) && exr.map((r) => r.likely));
  say(Array.isArray(exr) && exr[3].neck === 2 && exr[3].lever && exr[3].lever.dim === 2 && Math.round(exr[3].lever.likely) === 14, 'in year 3, governance holds it back, and one level less there widens it to 14%');
  const ex2 = call(() => M.example());
  if (ex && ex2 && ex.dims) { ex.dims[0].name = 'changed'; say(ex2.dims[0].name === 'Data readiness', 'each call gives a fresh copy, so editing the page never changes the example'); }

  // Buyers to customers.
  const b = call(() => M.buyers([{ year: 0, likely: 50 }, { year: 1, likely: 20 }], 2000, 10));
  say(Array.isArray(b) && near(b[0].able, 1000) && near(b[0].won, 100) && near(b[1].perMonth, 400 * 0.1 / 12), '2,000 buyers at 50% is 1,000 able and 100 won; at 20%, 40 won, 3.3 a month', b);
}

// The page.
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n'); } catch (e) { return ''; } };
const flat = (s) => s.replace(/\s+/g, ' ');
// The description is the owner's (1030-DT2), held to one text on the page, its card and llms.txt.
const LINE = 'A tool for product professionals to see when and how their roadmap is outrunning their market, and by which capabilities.';
const page = read('public/marketmodel/index.html');
say(!!page, 'the page exists at /marketmodel/');
say(/^<!doctype html>/i.test(page) && /<html lang="en">/.test(page) && /<meta name="viewport"/.test(page), 'it is a full document');
say(/<title>Market Readiness for Product Managers — David Facer<\/title>/.test(page), 'its tab reads Market Readiness for Product Managers — David Facer');
say((page.match(/<h1\b/g) || []).length === 1 && /<h1>Market Readiness for Product Managers<\/h1>/.test(page), 'it has one main heading, its title');
say(page.includes('<meta name="description" content="' + LINE + '">'), "its description is the owner's, word for word");
say(/<script src="\/marketmodel\/market\.js"><\/script>/.test(page), 'it loads its sums from the tested file');
say(/const example = \(\) => M\.example\(\);/.test(page) && /adopt\(example\(\)\);\s*rebuild\(\);\s*\}\)\(\);/.test(page), 'it opens on the pinned example');
say(/href="\/prodmanfinance\/"/.test(page), 'it points to Finance for Product Managers');
say(/href="\/sampleprototypes\/"/.test(page) && /<a class="name" href="https:\/\/davidfacer\.com\/"/.test(page), 'it links back to the prototypes and the home page');
const scripts = page + read('public/marketmodel/market.js');
say(!!page && !/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|document\.cookie/.test(scripts), 'it stores and sends nothing');
const outside = (page.match(/(?:src|href)="https?:\/\/[^"]+"/g) || []).filter((u) => !/"https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|davidfacer\.com)[/"]/.test(u));
say(!!page && outside.length === 0, 'it loads nothing from outside but Google Fonts', outside);
say(!!page && !/Delighter|CAC/.test(page), 'it uses the adoption curve\'s stages, not borrowed labels');
say(!!page && !/marketready/i.test(scripts), 'nothing on it names its first address');
// An input is labelled by aria-label or by a <label for> naming its id, written out or built by the page.
const inputs = page.match(/<(?:input|select|textarea)\b[^>]*>/g) || [];
const bare = inputs.filter((a) => !/aria-label="/.test(a) && !page.includes('for="' + ((a.match(/\bid="([^"]+)"/) || [])[1] || '?') + '"'));
say(inputs.length > 0 && bare.length === 0, 'every input carries a label', bare);

// On a phone: the roadmap is one release under another, not a table running off the side; the chart is drawn
// at the width it has, so its lettering keeps its size; and the name scrolls away, as on the home page.
const phone = (page.match(/@media \(max-width: 720px\) \{ \/\* the roadmap, stacked \*\/[\s\S]*?\n\}/) || [''])[0];
say(/table\.plan \{[^}]*min-width: 0/.test(phone) && /content: attr\(data-when\)/.test(phone), 'on a phone the roadmap is stacked, each choice under its release');
say((page.match(/<td id="pt-\d" data-when="[^"]+">/g) || []).length === 4 && page.includes('<td data-when="${esc(PLAN_HEAD[y])}">'), 'and every cell says which release it is');
say(/\.scroll \{[^}]*position: relative/.test(page), 'the table\'s hidden labels cannot make the page wider than the screen');
say(/new ResizeObserver\(/.test(page) && /setAttribute\('viewBox', `0 0 \$\{W\} \$\{H\}`\)/.test(page), 'the chart is drawn at the width it has');
say(/@media \(max-width: 640px\) \{ \.copyright \{ display: none; \} \.name \{ position: absolute; \} \}/.test(page), 'on a phone the name scrolls away');

// A renamed capability is renamed for everyone: update() renews the hidden label on each of its choices, the
// one a screen reader reads out, with the name on screen (1038-DT2).
const upd = (page.match(/\n  function update\(\) \{[\s\S]*?\n  \}\n/) || [''])[0];
say(page.includes('<label class="sr" id="pq-${d.id}-${y}" for="pl-${d.id}-${y}">') && upd.includes("$(`pq-${d.id}-${y}`).textContent = `${dimName(d, i)}, ${RELEASE[y]}`;"), 'a renamed capability is renamed in the hidden labels of its choices too');
// Opening a saved model: the page's own reader, run here. What it can't use is refused in plain words.
const src = (page.match(/\n  function importModel\(o\) \{[\s\S]*?\n  \}\n/) || [''])[0];
const open = call(() => new Function('M', 'MAX_DIMS', src + '; return importModel;')(M, 6));
const refusal = (o) => { const e = call(() => open(o)); return e instanceof Error ? e.message : ''; };
const WORDS = "That isn't a model saved from this page.";
// The example with every field filled in and none left at its usual value, so a field lost on opening shows.
const full = (() => { const e = M && M.example(); if (e) { e.together = 55; e.win = 12; e.dims.forEach((d, i) => { d.basis = 'Survey ' + (i + 1); d.plan = [1, i + 1, 2, 3]; }); } return e; })();
const saved = (() => { const e = full; return e && { kind: 'market-readiness', version: 1, market: e.market, targetBuyers: e.buyers, movesTogetherPct: e.together, winPct: e.win,
  capabilities: e.dims.map((d) => ({ name: d.name, howWeKnow: d.basis, levelsPerYear: d.speed, levels: d.levels.map((l) => ({ text: l.text, ableTodayPct: l.share })), roadmapLevel: { today: d.plan[0], year1: d.plan[1], year2: d.plan[2], year3: d.plan[3] } })) }; })();
const opened = saved && call(() => open(saved));
say(!!opened && !(opened instanceof Error) && JSON.stringify(opened) === JSON.stringify((({ market, buyers, together, win, dims }) => ({ market, buyers, together, win, dims: dims.map(({ name, basis, speed, levels, plan }) => ({ name, basis, speed, levels, plan })) }))(full)), 'a model saved and opened again is the same model');
const badly = [null, 3, 'x', [], {}, { kind: 'other', capabilities: [] }, ...[null, 3, 'x', []].map((c) => ({ ...saved, capabilities: [c] })), { ...saved, capabilities: [...((saved || {}).capabilities || []), null] }].map(refusal);
say(badly.every((m) => m === WORDS), 'a file it can\'t use, an empty capability included, is refused in plain words', badly.filter((m) => m !== WORDS));

// Where the site lists it: third of the prototypes, straight below Finance for Product Managers.
const listed = (read('public/sampleprototypes/index.html').match(/<a href="[^"]+"[\s\S]*?<\/a>/g) || []).filter((c) => /<h2/.test(c));
const at = listed.findIndex((c) => /^<a href="\/marketmodel\/"/.test(c)), card = listed[at] || '';
say(at === 2 && /^<a href="\/prodmanfinance\/"/.test(listed[1]), 'its card comes third, straight below Finance for Product Managers', at);
say(!!card && !/target="_blank"/.test(card), 'and opens in the same tab');
say(/Market Readiness for Product Managers/.test(card) && flat(card).includes(LINE), "the card carries its title and the owner's description, word for word");
const llms = read('public/llms.txt');
say(/\n\/marketmodel\/\n/.test(llms) && flat(llms).includes(LINE), 'llms.txt lists /marketmodel/ with that description');
say(/<loc>https:\/\/davidfacer\.com\/marketmodel\/<\/loc>/.test(read('public/sitemap.xml')), 'the sitemap lists it');
say(/'\/marketmodel\/'/.test(read('next.config.js')), 'the site serves it at its address');
say(/<a href="\/marketmodel\/">Market Readiness for Product Managers<\/a>/.test(read('public/prodmanfinance/index.html')), 'Finance for Product Managers points to it');
let pkg = {};
try { pkg = JSON.parse(read('package.json')); } catch (e) { pkg = {}; }
say(/marketmodel-self-test\.js/.test((pkg.scripts || {}).prebuild || ''), "the site's build runs this test");

if (failed) { console.error(failed + ' check(s) failed.'); process.exit(1); }
console.log('Self-test passed.');
