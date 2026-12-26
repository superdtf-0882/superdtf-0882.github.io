// User Stories for Product Managers: what a builder, a person or an AI agent, would have to guess from a
// story, the handoff it receives, and the drills. Pure: no page, no storage. Loaded by
// /userstories/index.html as window.Stories and by scripts/userstories-self-test.js through require.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Stories = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Where each guess belongs. The first four are the story people decide on; the rest is what a builder needs.
  const SECTIONS = [
    { id: 'when', label: 'When' },
    { id: 'actor', label: 'As a' },
    { id: 'capability', label: 'I need' },
    { id: 'value', label: 'So that' },
    { id: 'criteria', label: 'Done when' },
    { id: 'scope', label: 'Not in this story' },
    { id: 'constraints', label: 'Use and don\'t touch' },
    { id: 'terms', label: 'Terms' },
    { id: 'stop', label: 'Stop and ask when' }
  ];
  const LISTS = ['criteria', 'scope', 'constraints', 'terms', 'stop'];
  const VERBS = ['I want', 'I need', 'I require'];
  const BRING_BACK = 'Each criterion, by its number (AC-1, AC-2 and so on), matched to the test that checks it, and that test\'s result.';
  // What the builder does at a stop condition, said once under every handoff's stop conditions.
  const STOP_PROTOCOL = 'On meeting any of these, or anything this handoff doesn\'t settle: stop, say which condition you met, set out the options you see, and wait for an answer.';

  // When the product manager says the builder may decide everything in the story, only what falls outside it is a stop.
  const STOP_OUTSIDE = 'If anything falls outside this story: stop, say what it is, set out the options you see, and wait for an answer.';

  // ---------- word lists, kept short and specific ----------
  // A list word only ever raises a guess; the product manager decides whether it applies.
  const GENERIC_ACTOR = /^(?:an?\s+|the\s+|any\s+|end\s+)?(?:users?|customers?|admins?|administrators?|someone|anyone|people|persons?|clients?|employees?|system|the system|stakeholders?)$/i;
  const FILLER_TRIGGER = ['system is running', 'running normally', 'always', 'every day', 'everyday', 'all the time', 'using the app', 'using the system', 'logged in', 'at any time', 'whenever'];
  // Interface and technology words. Words that are also everyday nouns (page, screen, form, table, tab)
  // are left out: "screen candidates" and "page the on-call engineer" are needs, not designs.
  const UI_TERMS = ['button', 'dropdown', 'drop-down', 'modal', 'popup', 'pop-up', 'checkbox', 'checkboxes', 'radio button', 'toggle', 'click', 'clicking', 'dialog', 'sidebar', 'menu', 'icon', 'widget', 'drag and drop', 'tooltip', 'carousel', 'react', 'sql', 'api endpoint', 'blue', 'red', 'green'];
  const VAGUE_CAPABILITY = ['better', 'improve', 'improved', 'enhance', 'enhanced', 'optimize', 'optimise', 'streamline', 'thing', 'things', 'stuff', 'properly', 'seamless', 'seamlessly'];
  const HOLLOW_VALUE = ['use the feature', 'it works', 'works properly', 'security is maintained', 'nothing breaks', 'better experience', 'good experience', 'be happy', 'do my job', 'make it easier', 'everything works', 'billing is better', 'work faster', 'be more efficient', 'add value'];
  // Subjective words in a criterion, unless the criterion also gives a measured limit: a comparison with a number
  // ("under 5 seconds", "at least 90%", "within 3 clicks") or a share ("180 of 200"). A number alone, such as a
  // year or a sample's size, is not a limit.
  const SUBJECTIVE = ['fast', 'quick', 'quickly', 'easy', 'easily', 'intuitive', 'seamless', 'seamlessly', 'user-friendly', 'user friendly', 'properly', 'correctly', 'works well', 'smooth', 'smoothly', 'nice', 'good', 'accurate', 'helpful', 'appropriate', 'appropriately', 'reasonable', 'robust', 'securely', 'clean'];
  const LIMIT = /(?:\b(?:under|over|below|above|within|at least|at most|no more than|no fewer than|fewer than|less than|more than|up to)\s+\$?\d)|(?:[<>≤≥]\s*\$?\d)|(?:\d[\d,.]*\s*(?:%|percent\b|ms\b|milliseconds?\b|secs?\b|seconds?\b|mins?\b|minutes?\b|hrs?\b|hours?\b|days?\b|weeks?\b|months?\b|years?\b|clicks?\b|taps?\b|steps?\b|screens?\b|attempts?\b|retries\b))|(?:\b\d[\d,]*\s+(?:of|out of|in)\s+(?:every\s+)?\d)/i;
  // Words that say what happens when something goes wrong. Everyday words such as "no", "not" and "without" are
  // left out: "loads with no delay" says nothing about failure.
  const FAILURE_WORDS = /\b(cannot|can't|can not|never|refuse[sd]?|reject(?:s|ed)?|denie[sd]|deny|block(?:s|ed)?|fail(?:s|ed|ures?)?|invalid|errors?|unless|expire[sd]?|conflicts?|unpaid|declined?|declines|wrong|flag(?:s|ged)?|lacks?|missing|outside|times? out|timeout|unavailable|duplicates?|over the limit|too (?:many|large|long|old)|not (?:allowed|permitted|accepted|charged|saved|sent|shown)|(?:is|are) told why)\b/i;
  // A measure written as a state ("billing is paused") rather than something to count or time.
  const STATE = /\b(?:is|are|was|were|be|been|gets?|got)\s+(?:\w+ly\s+)?(?:\w+ed|\w+en|done|complete|live|in place|working|fixed|set|sent|shut|built|paid|ready|available)\b/i;
  // Words that make a measure something to count or time, whatever its verb. "On time" alone is not one.
  const COUNTED = /%|\b(?:shares?|percent(?:ages?)?|numbers?|rates?|averages?|time (?:to|until|from|between|taken|spent))\b/i;
  // Text that looks pasted from a document: markdown, or more than one line in a criterion.
  const PASTED = /\n|\*\*|__|`|^\s*(?:[-*+•]|\d+[.)])\s|^#{1,6}\s/m;
  const STOP_WORDS = new Set(['a', 'an', 'the', 'to', 'of', 'in', 'for', 'on', 'with', 'at', 'by', 'from', 'as', 'is', 'are', 'be', 'can', 'will', 'that', 'this', 'it', 'i', 'my', 'we', 'our', 'so', 'and', 'or', 'not', 'no', 'all', 'any', 'have', 'do', 'want', 'need', 'their', 'they', 'them']);
  // Actions named in a capability. Two or more, joined by a comma, "and" or "or", suggests several stories.
  const ACTIONS = ['create', 'edit', 'update', 'delete', 'remove', 'void', 'add', 'view', 'export', 'import', 'approve', 'reject', 'cancel', 'pause', 'resume', 'search', 'filter', 'sort', 'share', 'invite', 'assign', 'reassign', 'issue', 'send', 'download', 'upload', 'print', 'schedule', 'track', 'configure', 'archive', 'restore', 'merge', 'review', 'compare', 'pay', 'refund', 'publish', 'book', 'rename', 'copy', 'move'];

  const clean = (s) => String(s == null ? '' : s).trim();
  const lower = (s) => clean(s).toLowerCase();
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hasWord = (text, w) => new RegExp('(^|[^a-z0-9-])' + esc(w).replace(/\s+/g, '\\s+') + '($|[^a-z0-9-])', 'i').test(text);
  const words = (s) => lower(s).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  const items = (list) => (Array.isArray(list) ? list : []).map(clean).filter(Boolean);
  // A part's items as the builder receives them. The four builder notes are one item per line: a line that is
  // only a heading isn't an item, and a leading bullet is the line's marker, not its words.
  function listOf(s, k) {
    if (k === 'criteria') return items(s.criteria);
    return items(s[k]).map((x) => x.replace(/^(?:[-*+•]|\d+[.)])\s+/, '').trim()).filter((x) => x && !/^#{1,6}(\s|$)/.test(x));
  }
  const oneLine = (t) => clean(t).replace(/\s*\n+\s*/g, ' ');
  const wordCount = (t) => clean(t).split(/\s+/).filter(Boolean).length;
  const short = (c) => (c.length > 60 ? c.slice(0, 57).trim() + '…' : c);
  function countActions(cap) {
    if (!/,|\s(and|or)\s/i.test(' ' + cap + ' ')) return 1;
    return Math.max(1, ACTIONS.filter((v) => hasWord(cap, v)).length);
  }

  function blank() {
    return { standing: false, when: '', actor: '', verb: 'I need', capability: '', value: '', measure: '', criteria: [''], scope: [], constraints: [], terms: [], stop: [] };
  }

  // A story with every field present and of the right type, from anything (a drill, a pasted copy).
  function normalize(s) {
    const b = blank();
    if (!s || typeof s !== 'object') return b;
    const str = (k) => (typeof s[k] === 'string' ? s[k] : '');
    const list = (k) => (Array.isArray(s[k]) ? s[k].filter((x) => typeof x === 'string') : []);
    const out = {
      standing: !!s.standing, when: str('when'), actor: str('actor'),
      verb: VERBS.includes(s.verb) ? s.verb : b.verb,
      capability: str('capability'), value: str('value'), measure: str('measure'),
      criteria: list('criteria'), scope: list('scope'), constraints: list('constraints'), terms: list('terms'), stop: list('stop')
    };
    if (!out.criteria.length) out.criteria = [''];
    return out;
  }

  // ---------- what the builder would have to guess ----------
  // Each guess has a stable id, and `about`, the words it was raised on. One the product manager has chosen to
  // leave isn't raised again while those words stay as they were; once they change, it asks again. `leave` is
  // the label for leaving it, or null where the only answer is to fill it in. `act` names a one-step fix the
  // page can offer.
  // A part left blank has no words of its own, so its answer is about another part: the builder's four notes and
  // an empty When are about what they can do once it ships, and a missing measure is about the "so that".
  const ABOUT = {
    'when-empty': ['capability'], 'when-filler': ['when'], 'when-actor': ['when'], 'when-or': ['when'],
    'actor-generic': ['actor'], 'actor-two': ['actor'],
    'capability-ui': ['capability'], 'capability-vague': ['capability'], 'capability-several': ['capability'],
    'value-circular': ['value', 'capability'], 'value-hollow': ['value'], 'value-measure': ['value'],
    'criteria-failure': ['criteria'], 'criteria-many': ['criteria'], 'criteria-value': ['criteria', 'value'],
    'scope-empty': ['capability'], 'constraints-empty': ['capability'], 'terms-empty': ['capability'], 'stop-empty': ['capability'],
    'value-measure-state': ['measure']
  };
  function guesses(input) {
    const s = normalize(input);
    const g = [];
    const wordsOf = (k) => (LISTS.includes(k) ? listOf(s, k) : clean(s[k]));
    const add = (id, part, text, leave, act, about) => g.push({
      id, part, text, leave: leave === undefined ? 'Leave it' : leave, act: act || null,
      about: JSON.stringify(about === undefined ? (ABOUT[id.split(':')[0]] || [part]).map(wordsOf) : about)
    });
    const when = lower(s.when), actor = clean(s.actor), cap = lower(s.capability), val = lower(s.value);
    const crit = listOf(s, 'criteria');

    // When
    if (!s.standing) {
      if (!when) add('when-empty', 'when', 'when this applies, so it may apply it everywhere.', 'It always applies', 'standing');
      const filler = FILLER_TRIGGER.find((f) => hasWord(when, f));
      if (filler) add('when-filler:' + filler, 'when', `that "${filler}" is an event to wait for. If the rule holds all the time, make it a standing rule.`, undefined, 'standing');
      if (/\b(i am an?|i'm an?|as an?)\s/i.test(when)) add('when-actor', 'when', 'who is acting from a role written into the When. Move the role to "As a".');
      if (/\sor\s/i.test(' ' + when + ' ')) add('when-or', 'when', 'that both events belong in one change, and build them together.', 'They are one event', 'split');
    }
    // As a
    if (!actor) add('actor-empty', 'actor', 'whose need this is, and what they are allowed to do.', null);
    else if (GENERIC_ACTOR.test(actor)) add('actor-generic:' + lower(actor), 'actor', `that any ${lower(actor).replace(/^(an?|the|any|end)\s+/, '')} may do this. Name the role.`);
    else if (/\s(and|or)\s|\s\/\s/i.test(' ' + actor + ' ')) add('actor-two', 'actor', `that "${actor}" need the same thing, and merge their needs into one feature.`, 'It is one role', 'split');
    // I need
    if (!cap) add('capability-empty', 'capability', 'what to build. There is nothing here yet.', null);
    else {
      const ui = [...new Set(UI_TERMS.filter((t) => hasWord(cap, t)))];
      if (ui.length) add('capability-ui:' + ui.join(','), 'capability', `that you want the "${ui.join('", "')}" you named, and build it even where something better exists.`);
      const vague = VAGUE_CAPABILITY.filter((t) => hasWord(cap, t));
      if (vague.length) add('capability-vague:' + vague.join(','), 'capability', `what "${vague.join('", "')}" means.`);
      const n = countActions(cap);
      if (n > 1) add('capability-several', 'capability', `that ${n} actions ship as one change, so review is all or nothing.`, 'They ship together', 'split');
    }
    // So that
    if (!val) add('value-empty', 'value', 'which option to take when choices come up. The "so that" is how it breaks ties.', null);
    else {
      const vt = words(val), ct = new Set(words(cap));
      const shared = vt.filter((t) => ct.has(t)).length;
      if (vt.length >= 2 && ct.size && shared / vt.length >= 0.55) add('value-circular', 'value', 'what matters here: the "so that" repeats the "I need". Say what is different once they can.');
      const hollow = HOLLOW_VALUE.find((h) => hasWord(val, h));
      if (hollow) add('value-hollow:' + hollow, 'value', `what "${hollow}" means for this story. Say what gets better, and for whom.`);
      if (clean(s.measure) && STATE.test(s.measure) && !COUNTED.test(s.measure)) add('value-measure-state', 'value', `what to count: "${short(clean(s.measure))}" describes a state, not something that can be counted or timed. Name what should move.`);
      if (!clean(s.measure)) add('value-measure', 'value', 'whether it worked, and so will you. Name the measure it should move.', 'No measure for this one');
    }
    // Done when
    if (!crit.length) add('criteria-empty', 'criteria', 'its own tests, and they will pass.', null);
    crit.forEach((c, i) => {
      if (LIMIT.test(c)) return;
      const subj = [...new Set(SUBJECTIVE.filter((w) => hasWord(c, w)))];
      if (subj.length) add(`criteria-subjective:${i}:${subj.join(',')}`, 'criteria', `what "${subj.join('", "')}" means in "${short(c)}", and test that. Give the number or the behaviour.`, undefined, null, c);
    });
    if (crit.length && !crit.some((c) => FAILURE_WORDS.test(c))) add('criteria-failure', 'criteria', 'what happens when it goes wrong, and build only the path where everything goes right.', 'There is no failure path');
    if (crit.length > 6) add('criteria-many', 'criteria', `that ${crit.length} criteria fit in one change, which is too big to review well.`, 'Keep them together', 'split');
    if (crit.length && val) add('criteria-value', 'criteria', 'it is done when these pass. If they all pass, is the "so that" true?', 'Yes, it is');
    // For the builder
    if (!listOf(s, 'scope').length) add('scope-empty', 'scope', 'where this story ends, and keep going into what looks nearby.', 'Nothing nearby');
    if (!listOf(s, 'constraints').length) add('constraints-empty', 'constraints', 'its own approach, and may build a second version of something you already have.', 'Anything goes');
    if (!listOf(s, 'terms').length) add('terms-empty', 'terms', 'what your product\'s own words mean.', 'No special terms');
    if (!listOf(s, 'stop').length) add('stop-empty', 'stop', 'everything itself, including what it should not decide alone.', 'It may decide everything');
    // A term the builder can use says what it means.
    listOf(s, 'terms').forEach((t, i) => {
      if (/^[^:]{1,80}:\s*\S/.test(t) || /\s(?:means|is defined as|refers to)\s/i.test(t) || /\s[—–=]\s/.test(t)) return;
      add(`terms-shape:${i}`, 'terms', `what "${short(t)}" defines. Write it as "term: what it means".`, undefined, null, t);
    });
    // One item, one instruction: text pasted from a document reaches the builder as a single item.
    LISTS.forEach((k) => listOf(s, k).forEach((x, i) => {
      if (!PASTED.test(x) && wordCount(x) <= 40) return;
      add(`format:${k}:${i}`, k, `that "${short(oneLine(x))}" is one instruction, though it looks pasted from a document. Split it, one item per line.`, 'Keep it as one', null, x);
    }));
    return g;
  }

  // The guesses still open: raised, and not left by the product manager on the words as they now stand.
  function open(story, left) {
    const l = left || {};
    return guesses(story).filter((x) => l[x.id] !== x.about);
  }
  // Leave a guess on purpose: the answers so far, with this one kept against the words it was about.
  function leave(story, left, id) {
    const g = guesses(story).find((x) => x.id === id && x.leave);
    return Object.assign({}, left, g ? { [id]: g.about } : {});
  }
  // Ready to hand off when every part of the story is written and nothing is left to guess.
  function ready(story, left) {
    const s = normalize(story);
    const written = (s.standing || clean(s.when)) && clean(s.actor) && clean(s.capability) && clean(s.value) && listOf(s, 'criteria').length > 0;
    return !!written && open(s, left).length === 0;
  }
  // A drill is done when its story is ready and each harm an agent might cause from its first version is
  // ticked as one the product manager's story now prevents: a judgment the page asks for, not one it makes.
  function drillDone(drill, story, left, ticks) {
    const t = ticks || {};
    return !!drill && ready(story, left) && drill.built.every((_, i) => !!t[i]);
  }

  // ---------- splitting ----------
  const PATTERNS = [
    { id: 'event', name: 'One event at a time', how: 'Each event that starts the story is its own slice. Build the most common one first.', ex: 'Void a disputed invoice now; editing an unsent one is another story.' },
    { id: 'role', name: 'One role at a time', how: 'Each role gets its own story, written for what that role needs and may do.', ex: 'The approver\'s story and the requester\'s story, not one for both.' },
    { id: 'workflow', name: 'Workflow steps', how: 'Build the thinnest path through the whole flow first, then add the steps around it.', ex: 'Publish an article straight away; add editor review next.' },
    { id: 'operations', name: 'Create, change, remove', how: 'Adding, changing and removing are often separate stories.', ex: 'Invite a team member now; removing one can follow.' },
    { id: 'rules', name: 'One business rule at a time', how: 'One rule per story, starting with the one most customers hit.', ex: 'Percentage discounts first; buy-one-get-one later.' },
    { id: 'happy', name: 'Main path, then failures', how: 'Ship the main path with a safe default, then handle each failure as its own story.', ex: 'A card payment that succeeds; then declined cards.' },
    { id: 'data', name: 'Kinds of data', how: 'Handle the kind that covers most cases, then the others.', ex: 'US addresses first, then international.' },
    { id: 'simple', name: 'Simple, then complex', how: 'The simplest version that still delivers the value, then the hard cases.', ex: 'Search by exact name; then fuzzy matching.' },
    { id: 'spike', name: 'Find out first', how: 'If nobody can estimate it, a short, time-boxed investigation comes first.', ex: 'Two days to see whether the bank\'s feed has the fields we need.' }
  ];
  const SPLIT_BY = { 'when-or': ['event'], 'actor-two': ['role'], 'capability-several': ['operations', 'workflow'], 'criteria-many': ['rules', 'happy'] };
  // The patterns that fit what the story shows, in order, without repeats.
  function splitFor(input) {
    const ids = guesses(input).filter((x) => x.act === 'split').flatMap((x) => SPLIT_BY[x.id] || []);
    return [...new Set(ids)].map((id) => PATTERNS.find((p) => p.id === id));
  }

  // ---------- writing it out ----------
  const cap1 = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
  const noEnd = (t) => clean(t).replace(/[.\s]+$/, '');
  function article(actor) {
    if (!actor) return 'a …';
    if (/^(an?|the)\s/i.test(actor)) return actor;
    return (/^[aeiou]/i.test(actor) ? 'an ' : 'a ') + actor;
  }
  function sentence(input) {
    const s = normalize(input);
    const head = s.standing ? 'Always' : 'When ' + (noEnd(s.when) || '…');
    return `${head}, as ${article(noEnd(s.actor))}, ${s.verb} ${noEnd(s.capability) || '…'}, so that ${noEnd(s.value) || '…'}.`;
  }
  // What a guess left on purpose tells the builder. Every answer left on purpose reaches the handoff, so the builder
  // can tell a decision from an omission.
  function keptLine(g, s) {
    const [kind, a, b] = g.id.split(':');
    const n = (k) => listOf(s, k).length;
    switch (kind) {
      case 'when-empty': return 'There is no triggering event: this holds all the time.';
      case 'when-filler': return `The When is meant as written: "${noEnd(s.when)}".`;
      case 'when-actor': return 'The role named in the When is meant as written.';
      case 'when-or': return 'The When is one event, not several.';
      case 'actor-generic': return `"${noEnd(s.actor)}" is meant as written: any ${a} may do this.`;
      case 'actor-two': return `"${noEnd(s.actor)}" is one role.`;
      case 'capability-ui': return `The design named in "${s.verb}" (${a.split(',').join(', ')}) is required, not a suggestion.`;
      case 'capability-vague': return `"${a.split(',').join('", "')}" in "${s.verb}" is kept as written.`;
      case 'capability-several': return 'The actions in this story ship together, by decision.';
      case 'value-circular': case 'value-hollow': return 'The "so that" is kept as written.';
      case 'value-measure': return 'No measure is named for this story, by decision.';
      case 'value-measure-state': return 'The measure is kept as written.';
      case 'criteria-subjective': return `In AC-${+a + 1}, "${b.split(',').join('", "')}" is kept as written.`;
      case 'criteria-failure': return 'None of these criteria has a failure path: the product manager states this story has none.';
      case 'criteria-many': return `These ${n('criteria')} criteria ship together, by decision.`;
      case 'criteria-value': return 'If every criterion passes, the "so that" is true: confirmed by the product manager.';
      case 'scope-empty': return 'Nothing is ruled out: the product manager sees nothing nearby this could spill into.';
      case 'constraints-empty': return 'None: the approach is the builder\'s choice.';
      case 'terms-empty': return 'None: the story\'s words carry their everyday meaning.';
      case 'stop-empty': return 'None named: the builder may decide everything within this story.';
      case 'terms-shape': return `"${short(listOf(s, 'terms')[+a] || '')}" is kept as written.`;
      case 'format': return `${{ criteria: 'AC-' + (+b + 1), scope: 'Not in this story, item ' + (+b + 1), constraints: 'Use and don\'t touch, item ' + (+b + 1), terms: 'Terms, item ' + (+b + 1), stop: 'Stop and ask when, item ' + (+b + 1) }[a]} is kept as one item.`;
      default: return '';
    }
  }
  // The handoff, section by section, for the page and for Markdown alike. Each section has its items, its notes
  // (answers left on purpose that belong to it) and, where a builder note is empty and unanswered, says so.
  const IN_PLACE = ['when-empty', 'value-measure', 'criteria-failure', 'criteria-many', 'criteria-value', 'scope-empty', 'constraints-empty', 'terms-empty', 'stop-empty'];
  function handoffSections(input, left) {
    const s = normalize(input);
    const l = left || {};
    const kept = guesses(s).filter((g) => l[g.id] === g.about);
    const notes = (part) => kept.filter((g) => g.part === part && IN_PLACE.includes(g.id.split(':')[0])).map((g) => keptLine(g, s));
    const out = [];
    const storyNotes = [];
    if (s.standing) storyNotes.push('This is a standing rule: it holds all the time.');
    if (clean(s.measure)) storyNotes.push('Measure: ' + noEnd(s.measure));
    out.push({ key: 'story', title: 'Story', items: [sentence(s)], notes: storyNotes.concat(notes('when'), notes('value')) });
    const crit = listOf(s, 'criteria').map((c, i) => `AC-${i + 1}: ${oneLine(c)}`);
    out.push({ key: 'criteria', title: 'Done when (each one is a test)', items: crit, notes: notes('criteria'), box: true, empty: 'No criteria yet.' });
    [['scope', 'Not in this story'], ['constraints', 'Use and don\'t touch'], ['terms', 'Terms'], ['stop', 'Stop and ask when']].forEach(([k, title]) => {
      out.push({ key: k, title, items: listOf(s, k).map(oneLine), notes: notes(k), empty: 'Not stated.' });
    });
    out[out.length - 1].fixed = kept.some((g) => g.id === 'stop-empty') ? STOP_OUTSIDE : STOP_PROTOCOL;
    const decided = kept.filter((g) => !IN_PLACE.includes(g.id.split(':')[0])).map((g) => keptLine(g, s));
    if (decided.length) out.push({ key: 'decided', title: 'Kept as written, by decision', items: decided, notes: [] });
    out.push({ key: 'bring', title: 'Bring back', items: [], notes: [], fixed: BRING_BACK });
    return out;
  }
  // The handoff as Markdown: what a person or an agent would be given to build from.
  function handoff(input, left) {
    const out = [];
    handoffSections(input, left).forEach((sec, n) => {
      if (n) out.push('');
      out.push('## ' + sec.title, '');
      if (sec.key === 'story') out.push(sec.items[0]);
      else sec.items.forEach((x) => out.push((sec.box ? '- [ ] ' : '- ') + x));
      if (sec.key !== 'story' && !sec.items.length && !sec.notes.length && sec.empty) out.push(sec.empty);
      sec.notes.forEach((x) => out.push('', x));
      if (sec.fixed) out.push('', sec.fixed);
    });
    return out.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
  }
  function lowerFirst(t) { return t && /^[A-Z](?![A-Z])/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
  // "pause my subscription" said of the actor: "pause their subscription".
  function third(t) { return t.replace(/\bmy\b/gi, 'their').replace(/\bI am\b/g, 'they are').replace(/\bI\b/g, 'they').replace(/\bme\b/gi, 'them'); }
  function gherkin(input) {
    const s = normalize(input);
    const capText = noEnd(s.capability) || '…';
    const title = cap1(third(capText.replace(/^to\s+/i, '')));
    const lines = ['# A starting point: each scenario still needs its own Given details.', 'Feature: ' + title, '  As ' + article(noEnd(s.actor)), '  ' + s.verb + ' ' + capText, '  So that ' + (noEnd(s.value) || '…'), ''];
    const crit = listOf(s, 'criteria').map(oneLine);
    const list = crit.length ? crit : ['…'];
    if (s.standing) {
      lines.push('  Rule: ' + title, '');
      list.forEach((c, i) => lines.push('    Example: AC-' + (i + 1), '      Then ' + lowerFirst(noEnd(c)), ''));
    } else {
      const who = lower(noEnd(s.actor)).replace(/^(an?|the)\s+/, '') || '…';
      const wants = { 'I want': 'wants', 'I need': 'needs', 'I require': 'requires' }[s.verb];
      list.forEach((c, i) => lines.push('  Scenario: AC-' + (i + 1), '    Given ' + lowerFirst(noEnd(s.when) || '…'), '    And the ' + who + ' ' + wants + ' ' + third(capText), '    Then ' + lowerFirst(noEnd(c)), ''));
    }
    return lines.join('\n').replace(/\n+$/, '\n');
  }

  // ---------- the drills ----------
  // Drills 2, 3 and 5 start from the owner's own stories (Contextual Story Lab, drills 02, 03 and 05),
  // word for word; their model answers say in behaviour what his said in status codes. `built` is what
  // an agent might build from the starting story: the cost of each guess, made concrete. No agent was run.
  const DRILLS = [
    {
      id: 'one-story', code: 'Drill 1', title: 'One story or three?', domain: 'B2B billing', lesson: 'One event, one role.',
      mission: 'Three events and two roles behind a vague promise. Rewrite it as the one slice worth building first.',
      start: { when: 'an invoice is created, edited or voided', actor: 'Finance Manager and Approver', verb: 'I want', capability: 'invoices to be handled properly in one place', value: 'billing is better', criteria: ['invoicing works quickly and easily.'] },
      built: ['One screen for creating, editing and voiding invoices, shipped as a single change.', 'Both roles can do everything, since nothing said otherwise.', 'A test that the page loads in under a second: its reading of "quickly".', 'Voided invoices deleted, to keep everything "in one place".'],
      model: { when: 'a customer disputes an invoice that has already been sent', actor: 'Accounts Receivable Specialist', verb: 'I need', capability: 'to replace a disputed invoice with a corrected one', value: 'the customer pays the right amount without a credit-note back-and-forth', measure: 'Days from dispute to payment', criteria: ['The voided invoice stays on record, marked void, with who voided it and why.', 'The corrected invoice goes to the same billing contact and refers to the voided one.', 'A paid invoice cannot be voided; the specialist is told to issue a credit note instead.'], scope: ['Credit notes', 'Changing invoices that have not been sent'], constraints: ['Use the existing invoice numbering: the corrected invoice gets a new number', 'Don\'t change how payments are recorded'], terms: ['Void: cancelled and kept on record, never deleted', 'Disputed: the customer has questioned the invoice in writing'], stop: ['The invoice is partly paid', 'Voiding would change a closed accounting period'] },
      points: ['Picks one event: a dispute, not created, edited or voided.', 'Names one role.', 'Says what they can do, not "handled properly".', 'Defines "void", so nothing is deleted.', 'Names what is out: credit notes.']
    },
    {
      id: 'solution', code: 'Drill 2', title: 'A design dressed as a need', domain: 'Internal tools', lesson: 'Say what they can do, not what they click.',
      mission: 'A modal, checkboxes and a blue button have crept into the story, and the role is just "user". Rewrite it around the need, and tell the builder what to reuse.',
      start: { when: 'a regional team reorganizes and 50 employees change cost centers', actor: 'user', verb: 'I want', capability: 'a bulk-edit modal with checkboxes and a blue confirmation button to update profiles', value: 'I do not have to edit each record one by one', criteria: ['the modal is intuitive and fast to use.'] },
      built: ['The modal, checkboxes and blue button, exactly as written.', 'Any user can open it, since the role was just "user".', 'Records updated one at a time, so a failure halfway leaves half of them changed.', 'A test that the modal opens: its reading of "intuitive".'],
      model: { when: 'a regional team reorganizes and dozens of employees change cost centers', actor: 'Subsidiary Tenant Admin', verb: 'I need', capability: 'to reassign the cost center of many employees in one step', value: 'department reports stay accurate within the same billing cycle', measure: 'Department reports correct at month end', criteria: ['Reassigning up to 500 employees updates every record together, in under 3 seconds.', 'If any record fails validation or belongs to another subsidiary, no record changes, and the admin sees which failed and why.'], scope: ['Changing anything other than the cost center', 'Moving employees between subsidiaries'], constraints: ['Use the existing employee update service, so the audit trail stays the same', 'The team decides where this lives on screen'], terms: ['Cost center: the budget an employee\'s costs are charged to', 'Subsidiary: a company under the parent tenant, with its own admins'], stop: ['A change would touch a payroll period that is already closed'] },
      points: ['Drops the modal, checkboxes and button.', 'Names the role allowed to do it.', 'Says all records change together, or none do.', 'Tells the builder which service to reuse.']
    },
    {
      id: 'standing', code: 'Drill 3', title: 'A rule, not an event', domain: 'Enterprise security', lesson: 'Some stories hold all the time.',
      mission: 'Separation of duties holds all the time; nothing triggers it. Make it a standing rule, say what risk it removes, and say what happens to a request nobody approves.',
      start: { when: 'the system is running normally', actor: 'Compliance Officer', verb: 'I require', capability: 'two-person approval for Parent Admin elevation', value: 'security is maintained', criteria: ['admins cannot approve themselves.'] },
      built: ['A check that runs only "while the system is running normally", which nothing ever signals.', 'Self-approval blocked, but unapproved requests left pending forever.', 'Nothing recorded, since "security is maintained" asked for nothing specific.'],
      model: { standing: true, when: '', actor: 'Compliance Officer', verb: 'I require', capability: 'two-person approval for any elevation to Parent Admin', value: 'no single compromised or rogue account can change a tenant\'s security controls alone', measure: 'Elevations approved by one person (target: none)', criteria: ['An admin who requests elevation to Parent Admin cannot approve their own request; the attempt is refused and recorded.', 'A request stays pending until a different Parent Admin approves it, and expires after 24 hours with a record of the expiry.'], scope: ['Elevations to roles other than Parent Admin', 'Emergency access'], constraints: ['Use the existing approval requests; don\'t build a second approval flow'], terms: ['Parent Admin: the highest admin role in a tenant', 'Elevation: a grant of a higher role, temporary or permanent'], stop: ['A tenant has only one Parent Admin, so nobody else can approve', 'A pending request was made before this rule'] },
      points: ['Makes it a standing rule.', 'Replaces "security is maintained" with the risk removed.', 'Says what happens to a request nobody approves.', 'Asks before acting where only one admin exists.']
    },
    {
      id: 'circular', code: 'Drill 4', title: 'So that… what?', domain: 'Consumer subscription', lesson: 'The value is what changes, not the feature again.',
      mission: 'The "so that" repeats the feature, so nobody can tell what it\'s worth or what to protect. Say what changes for the subscriber and the business.',
      start: { when: 'a subscriber is about to travel for a month', actor: 'Subscriber', verb: 'I want', capability: 'to pause my subscription', value: 'I can pause my subscription', criteria: ['pausing is easy.'] },
      built: ['Pausing done by cancelling and re-subscribing, which loses subscribers their discount.', 'A test that the pause button works: its reading of "easy".', 'No charge while paused, but restarted at the current list price.'],
      model: { when: 'a subscriber is about to travel for a month', actor: 'Subscriber', verb: 'I want', capability: 'to pause my subscription', value: 'I keep my account, history and price while I\'m away, instead of cancelling', measure: 'Cancellations among subscribers who say they are travelling', criteria: ['A subscriber can pause for 1 to 3 months, and is not charged while paused.', 'The subscription resumes on the chosen date at the same price, with a reminder 3 days before.', 'A subscriber with an unpaid balance cannot pause until it is settled, and is told why.'], scope: ['Pauses longer than 3 months', 'Refunds for the current month'], constraints: ['Use the billing provider\'s own pause; never cancel and re-subscribe', 'Don\'t change anyone\'s price'], terms: ['Pause: no charges and no deliveries, with the account kept', 'Price: what the subscriber pays now, including any discount'], stop: ['A discount would end during the pause', 'The billing provider can\'t pause this plan'] },
      points: ['The "so that" says what changes: they keep their price instead of cancelling.', 'Names a measure the business watches: cancellations.', 'Protects the price, in a criterion and a constraint.', 'Says what happens to someone who can\'t pause.']
    },
    {
      id: 'machine', code: 'Drill 5', title: 'When a machine is the user', domain: 'Identity integration', lesson: 'Integrations have roles and contracts too.',
      mission: 'The role is hiding in the When, the actor is "system", and the value is "nothing breaks". Separate the event from the role, and say which side wins a conflict.',
      start: { when: 'a nightly SCIM directory sync runs and I am an integrator', actor: 'system', verb: 'I want', capability: 'local revocations to stay intact during sync', value: 'nothing breaks', criteria: ['revoked users stay revoked.'] },
      built: ['A new "system" account with rights to override the sync.', 'Revoked users kept revoked, but suspended ones re-enabled, since only "revoked" was named.', 'Nothing recorded, since "nothing breaks" asked for nothing.'],
      model: { when: 'a directory sync grants group access that conflicts with a local emergency suspension', actor: 'Identity Integrator', verb: 'I need', capability: 'local suspensions to take precedence over access granted by the directory', value: 'automated provisioning never quietly re-enables a suspended or terminated user', measure: 'Suspended users re-enabled by a sync (target: none)', criteria: ['When a sync grants access that conflicts with a local suspension, the user stays disabled with no active sessions.', 'Each conflict is recorded with the user and the sync run, and stays flagged until a Parent Tenant Admin clears it.'], scope: ['How the directory itself is set up', 'Users with no local suspension'], constraints: ['Add the rule inside the existing sync job; no new accounts or services', 'Don\'t change how a suspension is set or lifted'], terms: ['Suspension: a local block on a user, set by an admin', 'Sync run: one pass of the directory sync, with its own id'], stop: ['The directory deletes a user who is suspended locally', 'A suspension has no record of who set it'] },
      points: ['Takes the role out of the When.', 'Names the integrator, not "system".', 'Says which side wins a conflict, and defines "suspension".', 'Rules out a new account with override rights.']
    },
    {
      id: 'ai', code: 'Drill 6', title: 'Done when it feels right', domain: 'AI feature', lesson: 'A feature that is sometimes wrong is accepted on a sample.',
      mission: 'An AI feature tested by "accurate and helpful", for "agents work faster". Name who uses it, turn accuracy into a test on real cases, and say what it must never touch.',
      start: { when: 'a ticket is handed from one agent to another', actor: 'Support Lead', verb: 'I want', capability: 'AI summaries of every ticket', value: 'agents work faster', criteria: ['summaries are accurate and helpful.'] },
      built: ['Summaries of every ticket, shown to the support lead, not the agent picking it up.', 'A test that a summary appears: its reading of "accurate and helpful".', 'Tickets with card numbers sent to the summarizer like any other.'],
      model: { when: 'a ticket is handed from one agent to another', actor: 'Support Agent', verb: 'I need', capability: 'to see a short summary of the ticket\'s history when I pick it up', value: 'I can reply without re-reading the whole thread', measure: 'Minutes from pickup to first reply on handed-off tickets', criteria: ['On a fixed set of 200 past handed-off tickets, reviewers find no factual error in at least 180 summaries.', 'Each summary gives the customer\'s open question and what has been tried, in under 80 words.', 'Tickets with fewer than 3 messages show no summary.', 'An agent can flag a wrong summary, and flags are reviewed weekly.'], scope: ['Tickets that are not handed off', 'Showing summaries to customers'], constraints: ['Use the approved model and the existing ticket data; send nothing to a new provider'], terms: ['Handed off: the ticket\'s owner changed from one agent to another', 'Factual error: a statement the ticket\'s messages don\'t support'], stop: ['A ticket holds card or health details', 'The 200-ticket test set can\'t be built from past tickets'] },
      points: ['Names the person who uses the summary.', 'Turns "accurate" into a test on 200 real tickets.', 'Says when it stays out of the way.', 'Says what it must never send, and when to stop.']
    }
  ];
  const copy = (x) => JSON.parse(JSON.stringify(x));
  function drills() { return copy(DRILLS).map((d) => Object.assign(d, { start: normalize(d.start), model: normalize(d.model) })); }
  function drill(id) { return drills().find((d) => d.id === id) || null; }

  return { SECTIONS, VERBS, LISTS, BRING_BACK, STOP_PROTOCOL, PATTERNS: copy(PATTERNS), blank, normalize, listOf, guesses, open, leave, ready, drillDone, splitFor, sentence, handoffSections, handoff, gherkin, drills, drill };
});
