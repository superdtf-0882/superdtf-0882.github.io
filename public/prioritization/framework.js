// What Prioritization for Product Managers knows and decides, apart from the page: the criteria it
// offers, the words for each score, the rule for when weights count as decided, and how the answers
// become the weights of rule 2. No page, no storage: the same file loads in a browser and in Node,
// so the site's self-test checks it in every build.
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SVMFramework = api;
})(typeof self !== "undefined" ? self : this, function () {
"use strict";
// ---------------------------------------------------------------- what the page knows
const SCALE = [[1, "Low"], [3, "Medium"], [9, "High"], [27, "Massive"]];
// Twelve offered; a visitor keeps no more than six, or writes their own. Each is worded so that more of it is better.
const VALUE_IDEAS = [
  ["Strategic Alignment", "Moves a stated company strategy forward."],
  ["Revenue Quantity", "How much new revenue it can bring."],
  ["Revenue Velocity", "How soon that revenue arrives (esp. for SaaS)."],
  ["Portfolio Fit", "Makes your other products stronger, or easier to sell together."],
  ["Tactical Win", "Wins a specific deal, launch or moment that is in front of you now."],
  ["Customer Commitment", "Keeps a promise already made to a customer."],
  ["Customer Retention", "Keeps the customers you have from leaving."],
  ["Innovation / Differentiation", "Gives you something competitors do not have."],
  ["Hygiene / Completeness", "Closes a gap buyers expect any product like yours to have covered."],
  ["Market Reach", "Opens the product to buyers or users it cannot serve today."],
  ["Cost Saved", "Lowers what it costs to build, run or support the product."],
  ["Regulatory Need", "Meets a legal or security requirement."],
];
const VALUE_MAX = 6, VALUE_MIN = 3;
// The cost side. Size and Risk are always in (rule 5 breaks ties on them); up to two more may join.
const EASE_FIXED = [
  ["Size", "How much work it is. The smaller the work, the higher the score."],
  ["Risk", "How likely it is to go wrong or be hard to undo. The safer it is, the higher the score."],
];
const EASE_IDEAS = [
  ["Debt paid", "Pays down technical debt you would otherwise keep carrying."],
  ["Reversibility", "Easy to back out of if it turns out wrong."],
  ["Team readiness", "The team has the skills and the room to do it now."],
  ["Few outside dependencies", "Needs little from other teams, vendors or partners."],
];
const EASE_EXTRA = 2;
const MEANS = new Map(VALUE_IDEAS.concat(EASE_FIXED, EASE_IDEAS));
// What each score says. On the two inverted criteria the words run the other way from the numbers.
const WORDS = { size: { 1: "Huge", 3: "Large", 9: "Small", 27: "Tiny" }, risk: { 1: "High risk", 3: "Some risk", 9: "Low risk", 27: "Safe" } };
const PLAIN = { 1: "Low", 3: "Medium", 9: "High", 27: "Massive" };
const words = (c) => WORDS[c.key] || PLAIN;
const SAME = "The same name scores both halves. That's allowed, but the ranking is stronger when the people who will do the work score the ease.";
const UNITS = ["initiative", "feature", "project", "bet", "epic"];
const STEPS = 6;

// The frame's own sample, carried from svm_sample.yml (version 1.0.0). Examples only: rule 2 says an
// adopter's criteria and weights must be its own.
const SAMPLE = {
  title: "The sample", unit: "initiative", valueShare: 70, valueScorer: "Product", easeScorer: "Engineering",
  value: [["Strategic fit", 43], ["Revenue", 21], ["Reach", 21], ["Differentiation", 15]],
  ease: [["Size", 33], ["Debt paid", 40], ["Risk", 27]],
  weights: { "Strategic fit": 0.30, "Revenue": 0.15, "Reach": 0.15, "Differentiation": 0.10, "Size": 0.10, "Debt paid": 0.12, "Risk": 0.08 },
  items: [
    ["Single sign-on rollout", [27, 9, 27, 3], [3, 3, 3], ["I-02"]],
    ["Identity service migration", [3, 1, 1, 1], [1, 27, 3], []],
    ["Usage analytics pipeline", [9, 1, 3, 3], [3, 9, 3], []],
    ["Customer usage dashboard", [9, 9, 9, 27], [9, 1, 9], ["I-03"]],
    ["Mobile onboarding redesign", [9, 27, 9, 3], [3, 3, 9], []],
    ["Billing export v2", [3, 3, 3, 1], [9, 9, 9], []],
    ["Search relevance tuning", [3, 3, 9, 9], [9, 1, 9], []],
    ["Legacy report retirement", [1, 1, 1, 1], [27, 27, 27], []],
  ],
};
// The frame's conformance cases, carried from svm_conformance.yml (version 1.0.0).
const CASES = [
  { name: "SYN-CHAIN", members: [["SYN-CHAIN-A", 2, 1, 1], ["SYN-CHAIN-B", 5, 3, 3], ["SYN-CHAIN-C", 7, 6, 6], ["SYN-CHAIN-D", 10, 9, 9]], edges: [["SYN-CHAIN-A", "SYN-CHAIN-B"], ["SYN-CHAIN-B", "SYN-CHAIN-C"], ["SYN-CHAIN-C", "SYN-CHAIN-D"]], ties_at: 10, expect_order: ["SYN-CHAIN-A", "SYN-CHAIN-B", "SYN-CHAIN-C", "SYN-CHAIN-D"], r5_silent_required: false, one_hop_control: true },
  { name: "SYN-PAIR", members: [["SYN-PAIR-A", 8, 6, 6], ["SYN-PAIR-B", 3, 6, 6]], edges: [["SYN-PAIR-B", "SYN-PAIR-A"]], ties_at: 8, expect_order: ["SYN-PAIR-B", "SYN-PAIR-A"], r5_silent_required: true },
].map((c) => Object.assign({}, c, { members: c.members.map(([id, merit, s, r]) => ({ id, merit, size_inversion: s, risk_inversion: r })) }));


// A visitor may type the word either way ("portfolio items"): keep one of them, and make the many from it.
const singular = (u) => {
  u = (u || "").trim();
  if (/(^|\s)(series|news)$/.test(u)) return u;
  if (/(movie|cookie)s$/.test(u)) return u.slice(0, -1);
  if (/(analy|cri|hypothe|synthe)ses$/.test(u)) return u.slice(0, -2) + "is";
  if (/ies$/.test(u)) return u.slice(0, -3) + "y";
  if (/(ss|x|ch|sh)es$/.test(u)) return u.slice(0, -2);
  return /(ss|us|is)$/.test(u) ? u : /s$/.test(u) ? u.slice(0, -1) : u;
};
const plural = (u) => (/(^|\s)(series|news)$/.test(u) ? u : /(analy|cri|hypothe|synthe)sis$/.test(u) ? u.slice(0, -2) + "es" : /[^aeiou]y$/.test(u) ? u.slice(0, -1) + "ies" : /(s|x|ch|sh)$/.test(u) ? u + "es" : u + "s");
// The name a criterion's score is kept under. Each character that isn't a plain letter or digit is
// written as its number, so two names that differ, in any alphabet, never share one score.
const keyOf = (name) => (name === "Size" ? "size" : name === "Risk" ? "risk" : "c_" + [...name.toLowerCase()].map((c) => (/[a-z0-9]/.test(c) ? c : c === " " ? "_" : "-" + c.codePointAt(0).toString(16) + "-")).join(""));
// Which side a criterion is already on, so that one can't be counted on both.
const taken = (S, name) => { const on = (half) => S[half].some((c) => c.name.toLowerCase() === name.toLowerCase()); return on("value") ? "value" : on("ease") ? "ease" : ""; };
// What is saved in the visitor's browser: their own matrix, never the sample they opened over it.
const keep = (S, mine) => (S.isSample ? mine : S);
const sumPct = (list) => list.reduce((a, c) => a + (Number(c.pct) || 0), 0);
const evenStart = (n) => { const base = Math.floor(100 / n); return Array.from({ length: n }, (_, i) => base + (i < 100 - base * n ? 1 : 0)); };
const even = (list) => { evenStart(list.length).forEach((p, i) => { list[i].pct = p; }); };

// Next opens only when the points come to 100, every criterion has some, and at least two have moved
// off the even split. One cannot move alone and still come to 100, so this is the test for "decided".
function weightState(list, evenOk) {
  const total = sumPct(list), start = evenStart(list.length);
  const moved = list.filter((c, i) => c.pct !== start[i]).length;
  const some = list.every((c) => c.pct > 0);
  const settled = evenOk || moved >= 2, ok = total === 100 && some && settled;
  const msg = total < 100 ? `${100 - total} points left to give` : total > 100 ? `${total - 100} points too many`
    : !some ? "A criterion with no points decides nothing: give it some or drop it"
    : !settled ? "Still the even split: move at least two weights to go on" : "All 100 points given";
  return { ok, msg };
}

// Size and Risk on their own may stay even: with two, that can be an honest answer.
const easeState = (list) => weightState(list, list.length === EASE_FIXED.length);

// One half's weight, shared in hundredths by the points given. The half keeps the whole of its share,
// every criterion with points gets at least one hundredth, and more points never weigh less.
function hundredths(points, share) {
  const total = points.reduce((a, p) => a + p, 0) || 1;
  const exact = points.map((p) => (p * share) / total);
  const out = exact.map((x, i) => (points[i] > 0 ? Math.max(1, Math.floor(x + 1e-9)) : 0));
  let left = share - out.reduce((a, x) => a + x, 0);
  const byRest = exact.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; left > 0 && k < byRest.length; k++) if (points[byRest[k][1]] > 0) { out[byRest[k][1]]++; left--; }
  while (left < 0) { const top = out.lastIndexOf(Math.max(...out)); if (out[top] <= 1) break; out[top]--; left++; }
  return out;
}

// Rule 2: every weight, value and ease together, summing to 1.00.
function criteriaOf(S) {
  const half = (list, name, share) => { const h = hundredths(list.map((c) => Number(c.pct) || 0), share); return list.map((c, i) => ({ key: keyOf(c.name), name: c.name, half: name, weight: S.weightsOverride ? S.weightsOverride[c.name] : h[i] / 100 })); };
  return half(S.value, "value", S.valueShare).concat(half(S.ease, "ease", 100 - S.valueShare));
}


return { SCALE, VALUE_IDEAS, VALUE_MAX, VALUE_MIN, EASE_FIXED, EASE_IDEAS, EASE_EXTRA, MEANS, WORDS, PLAIN, words, SAME, UNITS, STEPS, SAMPLE, CASES, singular, plural, keyOf, taken, keep, sumPct, evenStart, even, weightState, easeState, criteriaOf };
});
