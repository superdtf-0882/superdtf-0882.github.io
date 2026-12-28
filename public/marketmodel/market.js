// Market Readiness -- the page's sums, in one file the page and its self-test both load. Shares are
// in percent of the target buyers, years count from today (0) to year 3, levels from 1 (easiest) to 4.
// Pure: no page, no storage, nothing sent.
(function (root) {
  'use strict';

  const YEARS = [0, 1, 2, 3];
  const LEVELS = 4;

  const clamp = (v, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : 0));

  // Adoption stage of a share of buyers, on the adoption curve's cumulative bands: innovators and early
  // adopters are the first 16% of a market, the early majority takes it to 50%, the rest is mainstream.
  function stage(pct) {
    if (pct < 16) return 'early';
    if (pct < 50) return 'majority';
    return 'mainstream';
  }

  // The share able to work at each level today, made non-increasing (a harder level can't have more buyers
  // able than an easier one), with level 0 (nothing asked) at 100%. Returns [100, L1, L2, L3, L4].
  function ladder(shares) {
    const out = [100];
    let m = 100;
    for (let i = 0; i < LEVELS; i++) { m = Math.min(m, clamp(shares[i])); out.push(m); }
    return out;
  }

  // Whether the entered shares rise anywhere from one level to the next (the page warns; ladder() caps them).
  const rises = (shares) => shares.some((s, i) => i > 0 && clamp(s) > clamp(shares[i - 1]));

  // The share able to work at a level in a given year. The market moves up `speed` levels a year, so
  // in year y the share able at level L is today's share at level L - speed * y, read between levels
  // in a straight line.
  function shareAt(shares, level, speed, year) {
    const lad = ladder(shares);
    const x = level - Math.max(0, speed) * year;
    if (x <= 0) return 100;
    if (x >= LEVELS) return lad[LEVELS];
    const i = Math.floor(x);
    return lad[i] + (x - i) * (lad[i + 1] - lad[i]);
  }

  // The share able to use a product that needs every dimension at once. If buyers' maturity moved together
  // perfectly, it's the smallest share; if it were independent, the product of the shares. `together` (0-100)
  // sets the point between them in a straight line: the likely share. All in percent.
  function joint(shares, together) {
    if (!shares.length) return { min: 0, prod: 0, likely: 0 };
    const min = Math.min(...shares);
    const prod = shares.reduce((p, s) => p * (s / 100), 1) * 100;
    const t = clamp(together) / 100;
    return { min, prod, likely: t * min + (1 - t) * prod };
  }

  // Each year's result for a model: {dims: [{name, levels: [{text, share}], speed, plan: [level by year]}], together}.
  // Per year: each dimension's share at the planned level, the joint share, its stage, the dimension that
  // holds it back, and the best single change: asking one level less in one dimension.
  function evaluate(model) {
    const dims = model.dims || [];
    return YEARS.map((y) => {
      const shares = dims.map((d) => shareAt(d.levels.map((l) => l.share), d.plan[y], d.speed, y));
      const j = joint(shares, model.together);
      let neck = -1;
      shares.forEach((s, i) => { if (neck < 0 || s < shares[neck]) neck = i; });
      let lever = null;
      dims.forEach((d, i) => {
        if (d.plan[y] <= 1) return;
        const alt = shares.slice();
        alt[i] = shareAt(d.levels.map((l) => l.share), d.plan[y] - 1, d.speed, y);
        const gain = joint(alt, model.together).likely - j.likely;
        if (gain > 1e-9 && (!lever || gain > lever.gain)) lever = { dim: i, gain, likely: j.likely + gain };
      });
      return { year: y, shares, ...j, stage: stage(j.likely), neck, lever };
    });
  }

  // For each year's release: the target buyers who can put it to work, the customers it could win at a
  // win rate, and those customers spread evenly over twelve months, the form the finance page's onboarding
  // model asks for ("customers starting onboarding each month").
  function buyers(results, count, winPct) {
    const n = Math.max(0, +count || 0), w = clamp(winPct) / 100;
    return results.map((r) => {
      const able = (n * r.likely) / 100, won = able * w;
      return { year: r.year, able, won, perMonth: won / 12 };
    });
  }

  // The example market: the enterprise architecture sample, from the owner's first draft of this tool.
  // A fresh copy on every call, so the page can edit it freely. Pinned by the self-test.
  function example() {
    const dim = (name, basis, speed, levels) => ({ name, basis, speed, levels: levels.map(([text, share]) => ({ text, share })), plan: [1, 2, 3, 4] });
    return {
      market: 'Enterprise operations teams',
      buyers: 2000, together: 70, win: 10,
      dims: [
        dim('Data readiness', '', 0.5, [
          ['Standard CRM and ERP connectors, basic schema mapping', 85],
          ['Automated entity resolution and one shared taxonomy', 50],
          ['Real-time ontology updates across silos', 25],
          ['A self-healing semantic layer across the enterprise', 10]]),
        dim('Workflow orchestration', '', 0.4, [
          ['Rule-based triggers and approval routing', 70],
          ['AI-assisted triage, with a person approving', 35],
          ['Multi-agent execution across functions', 15],
          ['An autonomous control plane governed by policy', 5]]),
        dim('Governance and observability', '', 0.3, [
          ['Role-based access and audit logs', 60],
          ['Real-time unit-cost telemetry and drift alerts', 30],
          ['Automated compliance and SLA enforcement', 12],
          ['Predictive risk simulation and continuous policy tuning', 5]])
      ]
    };
  }


  const Market = { YEARS, LEVELS, clamp, stage, ladder, rises, shareAt, joint, evaluate, buyers, example };
  if (typeof module !== 'undefined' && module.exports) module.exports = Market;
  else root.Market = Market;
})(typeof window !== 'undefined' ? window : this);
