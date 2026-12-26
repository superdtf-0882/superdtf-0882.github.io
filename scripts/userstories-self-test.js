// Self-test for User Stories for Product Managers at /userstories/: the guesses it finds, the drills
// (pinned, so no change drops or alters them unseen), what it writes out, when an answer left on purpose
// asks again, the page's wiring, and where the site lists it. OKF-TOGAF#285; the amendment after the owner's
// critique of 12/17 is checked line by line against its acceptance lines, AC-1 to AC-10.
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
    ['stop-empty', { stop: [] }, [{ capability: other }], { actor: 'Billing Agent' }],
    ['value-measure-state', { measure: 'Refunds are processed' }, [{ measure: 'Refunds are completed' }], { actor: 'Billing Agent' }],
    ['terms-shape', { terms: ['Prorated'] }, [{ terms: ['Prorated refund'] }], { actor: 'Billing Agent' }],
    ['format', { scope: ['**Partial refunds** for any reason'] }, [{ scope: ['**Partial refunds** for card payments'] }], { actor: 'Billing Agent' }]
  ];
  // What leaving an answer adds to the copied handoff: at least one line that isn't there otherwise, and each with words in it.
  const writes = (s, left) => {
    const before = new Set(T.handoff(s, {}).split('\n'));
    const added = T.handoff(s, left).split('\n').filter((x) => x.trim() && !/^## /.test(x) && !before.has(x));
    return added.length > 0 && added.every((x) => /[a-z]{2}/i.test(x.replace(/^- (\[ \] )?/, '')) && !/undefined|NaN|null|\[object/.test(x));
  };
  LEFT.forEach(([kind, first, changes, elsewhere]) => {
    const s = with_(first);
    const g = T.guesses(s).find((x) => kindOf(x.id) === kind);
    const left = g ? leave(s, {}, g.id) : {};
    say(!!g && !!g.leave && !openKinds(s, left).includes(kind), `"${kind}" can be left on purpose`);
    changes.forEach((c) => say(openKinds(with_(Object.assign({}, first, c)), left).includes(kind), `"${kind}", once left, asks again when the ${Object.keys(c)[0]} it was about changes`));
    say(!openKinds(with_(Object.assign({}, first, elsewhere)), left).includes(kind), `"${kind}", once left, stays left when something else changes`);
    say(writes(s, left), `"${kind}", once left, is written into the copied handoff`);
  });
  // A kind of guess added later can't skip this: every one the logic can raise and leave is in the list above.
  const src = fs.readFileSync(path.join(root, 'public', 'userstories', 'stories.js'), 'utf8');
  const raised = [...new Set([...src.matchAll(/\badd\(['`]([a-z-]+)/g)].map((m) => m[1]))];
  const onlyFix = ['actor-empty', 'capability-empty', 'value-empty', 'criteria-empty'];
  say(raised.length > 0 && raised.filter((k) => !onlyFix.includes(k)).sort().join() === LEFT.map((x) => x[0]).sort().join(), 'every kind of guess that can be left has its case here', raised);
  // An item kept as one is written for each of the five lists, not only the one above.
  T.LISTS.forEach((k) => {
    const s = with_({ [k]: ['**Pasted** words: kept, and never dropped'] });
    const g = T.guesses(s).find((x) => x.id.startsWith('format:' + k + ':'));
    say(!!g && writes(s, leave(s, {}, g.id)), `an item in "${k}" kept as one is written into the copied handoff`);
  });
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
  say(['## Story', 'Measure: Refund disputes a month', '- [ ] AC-2: A refund over $500 cannot be issued without a supervisor.', '## Not in this story', "## Use and don't touch", '## Terms', '## Stop and ask when', '## Bring back'].every((x) => md.includes(x)), 'the handoff carries the story, measure, tests, scope, constraints, terms, stop conditions and what to bring back', md);
  // A builder's note left empty is said to be empty, so the builder can see the gap.
  say(/## Not in this story\n\nNot stated\./.test(T.handoff(with_({ scope: [] }))), 'an empty note nobody has answered reads "Not stated."');

  // The amendment after the owner's critique of 12/17 (DTOG's brief of that date): each check its acceptance line.
  // Written to fail, not to stop, on the page before the amendment: a function it lacks reads as a failed check.
  const fn = (name, fallback) => (typeof T[name] === 'function' ? T[name] : fallback);
  const drillDone = fn('drillDone', () => false), listOf = fn('listOf', (s, k) => s[k] || []), handoffSections = fn('handoffSections', () => []);
  const left1 = (s, id) => { const g = T.guesses(s).find((x) => x.id === id || x.id.startsWith(id + ':')); return g ? T.leave(s, {}, g.id) : {}; };
  // AC-1: a measure written as a state is a guess; the drills' measures are not.
  say(has(with_({ measure: 'The subscription, delivery, and billing are paused' }), 'value-measure-state'), 'AC-1: a measure written as a state ("are paused") is a guess');
  say(!has(with_({ measure: 'Cancellations among subscribers who say they are travelling' }), 'value-measure-state'), 'AC-1: a measure that names what to count is not, even with "are" in it');
  // AC-2: a term that defines nothing is a guess; "term: meaning" is not.
  say(has(with_({ terms: ['Pausing should feel intuitive to the subscriber'] }), 'terms-shape'), 'AC-2: a term that defines nothing is a guess');
  say(!has(with_({ terms: ['Pause: no charges and no deliveries'] }), 'terms-shape') && !has(with_({ terms: ['A pause means no charges'] }), 'terms-shape'), 'AC-2: "term: meaning" and "X means Y" define a term');
  // AC-3: a drill is done only when its story is ready and each harm it lists is ticked as prevented.
  const cd = T.drill('circular');
  const cdLeft = T.leave(cd.model, {}, 'criteria-value');
  say(!drillDone(cd, cd.model, cdLeft, {}) && !drillDone(cd, cd.model, cdLeft, { 0: true, 1: true }) && drillDone(cd, cd.model, cdLeft, { 0: true, 1: true, 2: true }), 'AC-3: a drill is done only when every harm it lists is ticked, and its story is ready');
  say(!drillDone(cd, cd.start, {}, { 0: true, 1: true, 2: true }), 'AC-3: ticks alone never finish a drill');
  // AC-4: every answer left on purpose reaches the handoff.
  const noC = with_({ constraints: [] });
  say(T.handoff(noC, left1(noC, 'constraints-empty')).includes("## Use and don't touch\n\nNone: the approach is the builder's choice."), 'AC-4: "Anything goes" is written into the handoff');
  const noF = with_({ criteria: ['The refund is issued.'] });
  say(T.handoff(noF, left1(noF, 'criteria-failure')).includes('None of these criteria has a failure path'), 'AC-4: "There is no failure path" is written into the handoff');
  const ui = with_({ capability: 'a modal to edit profiles' });
  say(/## Kept as written, by decision\n\n- The design named in "I need" \(modal\) is required/.test(T.handoff(ui, left1(ui, 'capability-ui'))), 'AC-4: a design kept on purpose is written into the handoff as required');
  say(T.handoff(good, T.leave(good, {}, 'criteria-value')).includes('confirmed by the product manager'), 'AC-4: the "so that" check, once confirmed, is written into the handoff');
  const leftKinds = T.guesses(with_({ when: 'the system is running normally', actor: 'user', capability: 'a modal to edit better profiles', value: 'nothing breaks', measure: '', criteria: ['The export is fast.'], scope: [], constraints: [], terms: [], stop: [] })).filter((g) => g.leave);
  const allLeft = leftKinds.reduce((l, g) => Object.assign(l, { [g.id]: g.about }), {});
  const hs = handoffSections(with_({ when: 'the system is running normally', actor: 'user', capability: 'a modal to edit better profiles', value: 'nothing breaks', measure: '', criteria: ['The export is fast.'], scope: [], constraints: [], terms: [], stop: [] }), allLeft);
  const written = hs.reduce((n, sec) => n + sec.notes.length + (sec.key === 'decided' ? sec.items.length : 0), 0);
  say(leftKinds.length > 0 && written === leftKinds.length, 'AC-4: each of ' + leftKinds.length + ' answers left at once is written once', [leftKinds.length, written]);
  // AC-5: a heading line in a note is not an item; a leading bullet is a marker, not words.
  const hd = with_({ stop: ['The customer paid by invoice', '### Elaboration:', '- The card has expired'] });
  say(listOf(hd, 'stop').join('|') === 'The customer paid by invoice|The card has expired' && !T.handoff(hd).includes('###'), 'AC-5: a pasted heading is not counted or handed off, and a bullet is a marker');
  // AC-6: a criterion pasted as several paragraphs is flagged, and goes out on one line.
  const mp = with_({ criteria: ['The refund equals the unused days.\n\n- rounded to the cent\n- shown on the receipt', good.criteria[1]] });
  say(has(mp, 'format') && T.handoff(mp).includes('- [ ] AC-1: The refund equals the unused days. - rounded to the cent - shown on the receipt'), 'AC-6: a pasted criterion is flagged before copying, and its checklist line stays one line');
  say(has(with_({ scope: [Array(42).fill('word').join(' ')] }), 'format') && !has(good, 'format'), 'AC-6: an item over 40 words is flagged; short ones are not');
  // AC-7: criteria carry numbers, and Bring back asks for them.
  say(/- \[ \] AC-1: .*\n- \[ \] AC-2: /.test(T.handoff(good)) && /by its number \(AC-1, AC-2/.test(T.handoff(good)) && /Scenario: AC-1/.test(T.gherkin(good)), 'AC-7: every criterion carries its number, in the handoff and the Gherkin, and Bring back asks for them');
  // AC-8 (as DTOG rewrote it): a vague word passes only beside a measured limit, not beside any number.
  say(has(with_({ criteria: ['Summaries are accurate and helpful for tickets from 2025.', good.criteria[1]] }), 'criteria-subjective'), 'AC-8: "accurate and helpful for tickets from 2025" is a guess: a year is not a limit');
  say(!has(with_({ criteria: ['Pausing is easy within 3 clicks.', good.criteria[1]] }), 'criteria-subjective') && !has(with_({ criteria: ['The export is fast: under 5 seconds.', good.criteria[1]] }), 'criteria-subjective'), 'AC-8: "within 3 clicks" and "under 5 seconds" are limits');
  say(has(with_({ criteria: ['The page loads with no delay.'] }), 'criteria-failure'), 'AC-8: "no delay" says nothing about failure');
  // AC-9: the handoff says what the builder does at a stop condition, every time.
  say(typeof T.STOP_PROTOCOL === 'string' && T.handoff(good).includes(T.STOP_PROTOCOL) && T.handoff(with_({ stop: [] })).includes(T.STOP_PROTOCOL) && /stop, say which condition you met, set out the options you see, and wait for an answer/.test(T.STOP_PROTOCOL), 'AC-9: every handoff says to stop, say which condition was met, give the options and wait');
  // The stop line agrees with the answer above it (998-DT2): "It may decide everything", left on purpose, isn't taken back.
  const FULL = "On meeting any of these, or anything this handoff doesn't settle: stop,", OUTSIDE = 'If anything falls outside this story: stop, say what it is, set out the options you see, and wait for an answer.';
  const noStop = with_({ stop: [] }), all = left1(noStop, 'stop-empty');
  say(T.handoff(noStop, all).includes('the builder may decide everything within this story.\n\n' + OUTSIDE) && !T.handoff(noStop, all).includes(FULL), 'with "It may decide everything" left on purpose, the builder stops only outside this story');
  say(T.handoff(noStop).includes(FULL) && !T.handoff(noStop).includes(OUTSIDE), 'with no stop conditions and no answer, the full stop line stays');
  say(T.handoff(good, all).includes(FULL) && !T.handoff(good, all).includes(OUTSIDE), 'with stop conditions named, the full stop line stays');
  const moved = with_({ stop: [], capability: other });
  say(T.handoff(moved, all).includes(FULL) && !T.handoff(moved, all).includes(OUTSIDE), 'once that answer asks again, the full stop line is back');
  // A measure that counts something is a measure, whatever its verb (998-DT2).
  ['Share of refunds that are processed within one day', 'The percentage of invoices that are paid on time', '% of tickets that are closed in a day', 'Number of orders that are cancelled', 'Average time until a refund is issued', 'Time until the account is fixed'].forEach((m) => say(!has(with_({ measure: m }), 'value-measure-state'), 'a measure that counts something is not questioned: ' + m));
  ['Billing is paused', 'Refunds are processed on time', 'Every invoice is paid at the same time'].forEach((m) => say(has(with_({ measure: m }), 'value-measure-state'), 'a measure written as a state is still questioned: ' + m));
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
say(llms.replace(/\s+/g, ' ').includes('The copied handoff states every answer left on purpose, numbers each criterion, and tells the builder what to do at a stop.'), 'llms.txt says what the copied handoff carries');
say(/<loc>https:\/\/davidfacer\.com\/userstories\/<\/loc>/.test(read('public/sitemap.xml')), 'the sitemap lists it');
say(/'\/userstories\/'/.test(read('next.config.js')), 'the site serves it at its address');
say(/href="\/userstories\/"/.test(read('public/prodmanfinance/index.html')), 'Finance for Product Managers points to it');
let pkg = {};
try { pkg = JSON.parse(read('package.json')); } catch (e) { pkg = {}; }
say(/userstories-self-test\.js/.test((pkg.scripts || {}).prebuild || ''), "the site's build runs this test");

// AC-10: the story form keeps its fields; the page hands off what it shows.
say((page.match(/id="f-[a-z]+"/g) || []).length === 10, 'AC-10: the form has the same ten fields as before');
say(/copyText\(T\.handoff\(W\.story, W\.left\)/.test(page) && /T\.handoffSections\(s, left\)/.test(page), 'the page copies and shows the same handoff, answers left on purpose included');
say(/T\.drillDone\(/.test(page) && /data-tick=/.test(page), 'a drill asks which harms the story prevents');
say(!/Nothing left to guess|Ready to hand off/.test(page) && /Nothing left that this page can see/.test(page), 'the count claims only what the page can see');
if (failed) { console.error(failed + ' of ' + checks + ' check(s) failed.'); process.exit(1); }
console.log('Self-test passed: ' + checks + ' checks.');
