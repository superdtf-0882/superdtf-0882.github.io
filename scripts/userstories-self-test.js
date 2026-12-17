// Self-test for User Stories for Product Managers at /userstories/: the guesses it finds, the drills
// (pinned, so no change drops or alters them unseen), what it writes out, when an answer left on purpose
// asks again, the page's wiring, and where the site lists it. OKF-TOGAF#285.
// Run: node scripts/userstories-self-test.js
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

let failed = 0;
let checks = 0;
const say = (ok, what, got) => {
  checks++;
  if (ok) return;
  failed++;
  console.error('FAIL: ' + what + (got === undefined ? '' : ' (got ' + JSON.stringify(got) + ')'));
};

let T;
try { T = require(path.join(root, 'public', 'userstories', 'stories.js')); } catch (e) { T = null; }
say(!!T, 'the questions and drills load from public/userstories/stories.js');

if (T) {
  const ids = (s) => T.guesses(s).map((g) => g.id);
  const has = (s, prefix) => ids(s).some((id) => id === prefix || id.startsWith(prefix + ':'));
  const builder = { scope: ['Partial refunds'], constraints: ['Use the billing provider\'s refund'], terms: ['Prorated: by unused days'], stop: ['The customer paid by invoice'] };
  const good = Object.assign({ when: 'a customer cancels and asks for a refund', actor: 'Support Agent', verb: 'I need', capability: 'to issue a prorated refund', value: 'customers are not charged for months they did not use', measure: 'Refund disputes a month', criteria: ['The refund equals unused days times the daily rate, to the cent.', 'A refund over $500 cannot be issued without a supervisor.'] }, builder);
  const with_ = (o) => Object.assign({}, good, o);

  // A sound story leaves the builder one thing to confirm: that passing the criteria makes the "so that" true.
  say(ids(good).join() === 'criteria-value', 'a sound story leaves only the check that its criteria make the "so that" true', ids(good));
  const leave = (s, left, id) => (typeof T.leave === 'function' ? T.leave(s, left, id) : Object.assign({}, left, { [id]: true }));
  say(!T.ready(good, {}) && T.ready(good, leave(good, {}, 'criteria-value')), 'it is ready to hand off once that is confirmed');
  say(T.guesses(good)[0].leave === 'Yes, it is', 'that check is confirmed with "Yes, it is"');

  // The builder's notes: each one left blank is a guess.
  say(['scope-empty', 'constraints-empty', 'terms-empty', 'stop-empty'].every((id) => has(with_({ scope: [], constraints: [], terms: [], stop: [] }), id)), 'a story with nothing for the builder leaves scope, constraints, terms and when to stop to guesswork');
  say(has(with_({ scope: ['', '  '] }), 'scope-empty'), 'blank lines are not a scope');

  // The earlier page's false alarms stay gone.
  say(!has(with_({ actor: 'Recruiter', capability: 'to screen candidates against must-have criteria' }), 'capability-ui'), '"screen candidates" is a need, not a design');
  say(!has(with_({ capability: 'to page the on-call engineer' }), 'capability-ui'), '"page the on-call engineer" is a need, not a design');
  say(!has(good, 'when-or'), 'one event joined by "and" is not two events');
  say(!has(with_({ actor: 'Research & Development lead' }), 'actor-two'), 'a role written with "&" is one role');

  // The earlier page's perfect score for a hollow story stays gone.
  const hollow = { when: 'month end arrives', actor: 'Finance Lead', capability: 'to have the thing done better', value: 'the numbers are right for leadership', criteria: ['Step 1 complete.', 'Step 2 complete.'] };
  say(has(hollow, 'capability-vague') && has(hollow, 'value-measure') && has(hollow, 'criteria-failure') && !T.ready(hollow, {}), 'a hollow story with numbered criteria leaves its capability, measure and failure path to guesswork, and is not ready', ids(hollow));

  // Each kind of guess.
  say(has(with_({ when: 'an invoice is created, edited or voided' }), 'when-or'), 'an "or" in the When leaves the builder to guess whether it is two events');
  say(has(with_({ when: 'the system is running normally' }), 'when-filler') && T.guesses(with_({ when: 'the system is running normally' }))[0].act === 'standing', 'a When with no event offers to make it a standing rule');
  say(!has(with_({ when: '', standing: true }), 'when-empty'), 'a standing rule needs no When');
  say(has(with_({ when: 'a sync runs and I am an integrator' }), 'when-actor'), 'a role in the When is caught');
  say(has(with_({ actor: 'user' }), 'actor-generic') && has(with_({ actor: 'the customer' }), 'actor-generic'), '"user" and "the customer" leave the role to guesswork');
  say(has(with_({ actor: 'Finance Manager and Approver' }), 'actor-two'), 'two roles joined by "and" are caught');
  say(has(with_({ capability: 'a modal with checkboxes and a blue button' }), 'capability-ui'), 'interface words in what they need are caught');
  say(has(with_({ capability: 'to create, edit and archive projects' }), 'capability-several'), 'several actions in one story are caught');
  say(!has(with_({ capability: 'to replace a disputed invoice with a corrected one' }), 'capability-several'), 'one action is one action');
  say(has(with_({ capability: 'to pause my subscription', value: 'I can pause my subscription' }), 'value-circular'), 'a "so that" that repeats the need is caught');
  say(has(with_({ value: 'nothing breaks' }), 'value-hollow'), 'a hollow "so that" is caught');
  say(has(with_({ measure: '' }), 'value-measure'), 'a story without a measure is caught');
  say(has(with_({ criteria: ['The export is fast and accurate.'] }), 'criteria-subjective'), 'a subjective criterion without a number is caught');
  say(!has(with_({ criteria: ['The export is fast: under 5 seconds for 10,000 rows.', 'A request without access is refused.'] }), 'criteria-subjective'), 'a subjective word with a number is a threshold');
  say(has(with_({ criteria: ['The refund is issued.'] }), 'criteria-failure'), 'criteria that never say what must not happen are caught');
  say(has(with_({ criteria: ['a', 'b', 'c', 'd', 'e', 'f', 'g refused'] }), 'criteria-many'), 'seven criteria are caught as too big to review');
  say(has(with_({ criteria: [''] }), 'criteria-empty') && T.guesses(with_({ criteria: [''] })).find((g) => g.id === 'criteria-empty').leave === null, 'no criteria can only be fixed, not left');

  // An answer left on purpose holds only while the words it was about stay as they were. One case for each
  // kind of guess that can be left: the story, what changes the words it was about, and a change elsewhere.
  const kindOf = (id) => id.split(':')[0];
  const openKinds = (s, left) => T.open(s, left).map((g) => kindOf(g.id));
  const other = 'to issue a partial refund';
  const seven = ['a', 'b', 'c', 'd', 'e', 'f', 'g refused'];
  const LEFT = [
    ['when-empty', { when: '' }, [{ capability: other }], { actor: 'Billing Agent' }],
    ['when-filler', { when: 'the system is running normally' }, [{ when: 'the system is running at night' }], { capability: other }],
    ['when-actor', { when: 'a sync runs and I am an integrator' }, [{ when: 'a sync fails and I am an integrator' }], { capability: other }],
    ['when-or', { when: 'an invoice is created or voided' }, [{ when: 'an invoice is created or edited' }], { capability: other }],
    ['actor-generic', { actor: 'user' }, [{ actor: 'the user' }], { capability: other }],
    ['actor-two', { actor: 'Finance Manager and Approver' }, [{ actor: 'Finance Manager and Auditor' }], { capability: other }],
    ['capability-ui', { capability: 'a modal to edit profiles' }, [{ capability: 'a modal to remove every profile' }], { actor: 'Billing Agent' }],
    ['capability-vague', { capability: 'to have better refunds' }, [{ capability: 'to have better invoices' }], { actor: 'Billing Agent' }],
    ['capability-several', { capability: 'to create and edit projects' }, [{ capability: 'to create and delete projects' }], { actor: 'Billing Agent' }],
    ['value-circular', { capability: 'to pause my subscription', value: 'I can pause my subscription' }, [{ value: 'I can pause my subscription today' }, { capability: 'to pause my subscription for a month' }], { actor: 'Billing Agent' }],
    ['value-hollow', { value: 'nothing breaks' }, [{ value: 'nothing breaks on Fridays' }], { actor: 'Billing Agent' }],
    ['value-measure', { measure: '' }, [{ value: 'customers renew more often' }], { actor: 'Billing Agent' }],
    ['criteria-subjective', { criteria: ['The export is fast.', 'A request without access is refused.'] }, [{ criteria: ['The import is fast.', 'A request without access is refused.'] }], { criteria: ['The export is fast.', 'A request without a role is refused.'] }],
    ['criteria-failure', { criteria: ['The refund is issued.'] }, [{ criteria: ['The refund is issued to the card.'] }], { actor: 'Billing Agent' }],
    ['criteria-many', { criteria: seven }, [{ criteria: seven.slice(0, 5).concat('h', 'g refused') }], { actor: 'Billing Agent' }],
    ['criteria-value', {}, [{ criteria: ['The invoice list cannot be empty.'] }, { value: 'customers renew more often' }], { actor: 'Billing Agent' }],
    ['scope-empty', { scope: [] }, [{ capability: other }], { actor: 'Billing Agent' }],
    ['constraints-empty', { constraints: [] }, [{ capability: other }], { actor: 'Billing Agent' }],
    ['terms-empty', { terms: [] }, [{ capability: other }], { actor: 'Billing Agent' }],
    ['stop-empty', { stop: [] }, [{ capability: other }], { actor: 'Billing Agent' }]
  ];
  LEFT.forEach(([kind, first, changes, elsewhere]) => {
    const s = with_(first);
    const g = T.guesses(s).find((x) => kindOf(x.id) === kind);
    const left = g ? leave(s, {}, g.id) : {};
    say(!!g && !!g.leave && !openKinds(s, left).includes(kind), `"${kind}" can be left on purpose`);
    changes.forEach((c) => say(openKinds(with_(Object.assign({}, first, c)), left).includes(kind), `"${kind}", once left, asks again when the ${Object.keys(c)[0]} it was about changes`));
    say(!openKinds(with_(Object.assign({}, first, elsewhere)), left).includes(kind), `"${kind}", once left, stays left when something else changes`);
  });
  // A kind of guess added later can't skip this: every one the logic can raise and leave is in the list above.
  const src = fs.readFileSync(path.join(root, 'public', 'userstories', 'stories.js'), 'utf8');
  const raised = [...new Set([...src.matchAll(/\badd\(['`]([a-z-]+)/g)].map((m) => m[1]))];
  const onlyFix = ['actor-empty', 'capability-empty', 'value-empty', 'criteria-empty'];
  say(raised.length > 0 && raised.filter((k) => !onlyFix.includes(k)).sort().join() === LEFT.map((x) => x[0]).sort().join(), 'every kind of guess that can be left has its case here', raised);
  // The first of two criteria is left, then removed: the one that takes its place was never answered.
  const pair = with_({ criteria: ['The export is fast.', 'The import is fast.', 'A request without access is refused.'] });
  const gone = with_({ criteria: ['The import is fast.', 'A request without access is refused.'] });
  say(openKinds(gone, leave(pair, {}, 'criteria-subjective:0:fast')).includes('criteria-subjective'), 'removing a criterion never passes its answer to the next one');
  say(T.ready(with_({ value: good.value + '  ' }), leave(good, {}, 'criteria-value')), 'a trailing space changes nothing');

  // Splitting appears only for what the story shows.
  say(T.splitFor(good).length === 0, 'a single story is offered no splitting');
  say(T.splitFor(with_({ when: 'an invoice is created or voided', actor: 'Clerk and Approver' })).map((p) => p.id).join() === 'event,role', 'two events and two roles are offered splitting by event and by role');
  say(T.PATTERNS.length === 9 && T.PATTERNS.every((p) => p.name && p.how && p.ex), 'nine splitting patterns, each with how and an example');

  // Writing it out.
  say(T.sentence(good) === 'When a customer cancels and asks for a refund, as a Support Agent, I need to issue a prorated refund, so that customers are not charged for months they did not use.', 'the story reads as one sentence', T.sentence(good));
  const md = T.handoff(good);
  say(['## Story', '**Measure:** Refund disputes a month', '- [ ] A refund over $500 cannot be issued without a supervisor.', '## Not in this story', "## Use and don't touch", '## Terms', '## Stop and ask when', '## Bring back'].every((x) => md.includes(x)), 'the handoff carries the story, measure, tests, scope, constraints, terms, stop conditions and what to bring back', md);
  say(!T.handoff(with_({ scope: [] })).includes('## Not in this story'), 'an empty section is left out of the handoff');
  const gk = T.gherkin(good);
  say(/Feature: Issue a prorated refund/.test(gk) && (gk.match(/Scenario:/g) || []).length === 2, 'the Gherkin has a scenario for each criterion', gk);
  say(/Rule:/.test(T.gherkin(with_({ standing: true }))), 'a standing rule is written as a Gherkin Rule');

  // The drills, pinned.
  const D = T.drills();
  say(D.map((d) => d.id).join() === 'one-story,solution,standing,circular,machine,ai', 'six drills, in order', D.map((d) => d.id));
  const owner = {
    solution: { when: 'a regional team reorganizes and 50 employees change cost centers', actor: 'user', verb: 'I want', capability: 'a bulk-edit modal with checkboxes and a blue confirmation button to update profiles', value: 'I do not have to edit each record one by one', criteria: ['the modal is intuitive and fast to use.'] },
    standing: { when: 'the system is running normally', actor: 'Compliance Officer', verb: 'I require', capability: 'two-person approval for Parent Admin elevation', value: 'security is maintained', criteria: ['admins cannot approve themselves.'] },
    machine: { when: 'a nightly SCIM directory sync runs and I am an integrator', actor: 'system', verb: 'I want', capability: 'local revocations to stay intact during sync', value: 'nothing breaks', criteria: ['revoked users stay revoked.'] }
  };
  Object.entries(owner).forEach(([id, want]) => {
    const st = (D.find((d) => d.id === id) || {}).start || {};
    say(Object.keys(want).every((k) => JSON.stringify(st[k]) === JSON.stringify(want[k])), `drill "${id}" starts from the owner's story, word for word`, st);
  });
  D.forEach((d) => {
    say(d.code && d.title && d.domain && d.lesson && d.mission && d.points.length >= 4 && d.built.length >= 3, `drill "${d.id}" has its mission, what an agent built, and at least four points`);
    say(T.guesses(d.start).length >= 8, `drill "${d.id}" starts with at least eight guesses`, T.guesses(d.start).length);
    say(ids(d.model).join() === 'criteria-value', `drill "${d.id}"'s model answer leaves only the one check every story gets`, ids(d.model));
    say(['scope', 'constraints', 'terms', 'stop'].every((k) => d.model[k].length), `drill "${d.id}"'s model answer fills in everything for the builder`);
  });
  say(D.find((d) => d.id === 'standing').model.standing === true, 'the standing-rule drill\'s model answer is a standing rule');
  const again = T.drills(); again[0].title = 'changed';
  say(T.drills()[0].title === 'One story or three?', 'each call gives a fresh copy, so editing a drill on the page never changes it');
}

// The page.
const page = (() => { try { return fs.readFileSync(path.join(root, 'public', 'userstories', 'index.html'), 'utf8'); } catch (e) { return ''; } })();
say(!!page, 'the page exists at /userstories/');
say(/<title>User Stories for Product Managers — David Facer<\/title>/.test(page), 'its tab reads User Stories for Product Managers — David Facer');
say(/<script src="\/userstories\/stories\.js"><\/script>/.test(page), 'it loads its guesses and drills from the tested file');
say(/href="\/prodmanfinance\/"/.test(page), 'it points to Finance for Product Managers');
say(!/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|document\.cookie/.test(page), 'it stores and sends nothing');
say(!/tailwindcss|cdn\.|unpkg|jsdelivr/.test(page), 'it loads no scripts from elsewhere');
say(!/totalScore|\/ ?100\b|Readiness score/i.test(page), 'it gives no score out of 100');

// The drills' results are examples: no agent was run on them.
say(!/What an agent built from this version/.test(page) && /What an agent might build from this version/.test(page), 'a drill says what an agent might build, not what one built');
say(/W\.left = T\.leave\(W\.story, W\.left, b\.dataset\.leave\)/.test(page) && !/W\.left\[[^\]]+\] = true/.test(page), 'the page leaves a guess through the tested logic');
const outside = (page.match(/(?:src|href)="https?:\/\/[^"]+"/g) || []).filter((u) => !/fonts\.googleapis\.com|fonts\.gstatic\.com|davidfacer\.com/.test(u));
say(!!page && outside.length === 0, 'it loads nothing from outside but Google Fonts', outside);
// An input is labelled by aria-label, by a <label for> naming its id, or by sitting inside a <label>.
const inputs = [...page.matchAll(/<(?:input|select|textarea)\b([^>]*)>/g)].map((m) => ({ a: m[1], at: m.index }));
const unlabelled = inputs.filter(({ a, at }) => {
  if (/aria-label="/.test(a)) return false;
  const id = (a.match(/\bid="([^"]+)"/) || [])[1];
  if (id && new RegExp('<label[^>]*for="' + id + '"').test(page)) return false;
  return page.lastIndexOf('<label', at) <= page.lastIndexOf('</label>', at);
});
say(inputs.length > 0 && unlabelled.length === 0, 'every input carries a label', unlabelled.map((x) => x.a));

say(/#h-handoff \{ scroll-margin-top: \d+px; \}/.test(page), '"See the handoff" lands with the heading clear of the fixed name');

// Where the site lists it. The description is the owner's, the same on the page and its card.
const DESCRIPTION = 'A tool for product managers to write user stories an AI agent or a developer can build from, by seeing the guesses the builder would have to make.';
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n'); } catch (e) { return ''; } };
say(page.includes('<meta name="description" content="' + DESCRIPTION + '">'), "the page's description is the owner's, word for word");
const listed = (read('public/sampleprototypes/index.html').match(/<a href="[^"]+"[\s\S]*?<\/a>/g) || []).filter((c) => /<h2/.test(c));
const card = listed[0] || '';
say(/^<a href="\/userstories\/"/.test(card) && !/target="_blank"/.test(card), 'its card comes first on the prototypes page and opens in the same tab');
say(/User Stories for Product Managers/.test(card) && card.replace(/\s+/g, ' ').includes(DESCRIPTION), "the card carries its title and the owner's description, word for word");
const llms = read('public/llms.txt');
say(/\n\/userstories\/\n/.test(llms) && llms.replace(/\s+/g, ' ').includes(DESCRIPTION), 'llms.txt lists /userstories/ with that description');
say(/<loc>https:\/\/davidfacer\.com\/userstories\/<\/loc>/.test(read('public/sitemap.xml')), 'the sitemap lists it');
say(/'\/userstories\/'/.test(read('next.config.js')), 'the site serves it at its address');
say(/href="\/userstories\/"/.test(read('public/prodmanfinance/index.html')), 'Finance for Product Managers points to it');
let pkg = {};
try { pkg = JSON.parse(read('package.json')); } catch (e) { pkg = {}; }
say(/userstories-self-test\.js/.test((pkg.scripts || {}).prebuild || ''), "the site's build runs this test");

if (failed) { console.error(failed + ' of ' + checks + ' check(s) failed.'); process.exit(1); }
console.log('Self-test passed: ' + checks + ' checks.');
