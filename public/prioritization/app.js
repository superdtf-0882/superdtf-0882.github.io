"use strict";
// Prioritization for Product Managers: six questions build the framework, then the work is scored
// against it: in a grid on a wide screen, and one criterion at a time on a phone. The ranking comes
// from svm-core.js, the code aimaturitymodels.com ranks with.

const { SCALE, VALUE_IDEAS, VALUE_MAX, VALUE_MIN, EASE_FIXED, EASE_IDEAS, EASE_EXTRA, MEANS, WORDS, words, SAME, UNITS, STEPS, SAMPLE, CASES, singular, plural, keyOf, taken, keep, even, weightState, easeState, criteriaOf } = SVMFramework; // what the page knows and decides: framework.js
const STORE = "prioritization-v1";

const fresh = () => ({
  step: 0, title: "", unit: "initiative",
  value: [], ease: [{ name: "Size", pct: 50 }, { name: "Risk", pct: 50 }],
  valueShare: 70, valueScorer: "", easeScorer: "",
  weightsOverride: null, items: [], isSample: false, typed: { value: false, ease: false },
  ph: { view: "list", k: 0, id: "" }, // where a phone is on the scoring screens
});
let S = fresh();
let MINE = null; // the visitor's own matrix, while the sample is open over it
const OPEN = new Set(); // item rows whose details are showing; not kept between visits
const WIDE = window.matchMedia("(min-width: 700px)"); // the grid above this; one criterion at a time below

// ---------------------------------------------------------------- small helpers
const $ = (sel, el) => (el || document).querySelector(sel);
const app = $("#app");
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const an = (u) => (/^[aeiou]/.test(u) ? "an" : "a");
const itemName = (id) => { const it = S.items.find((x) => x.id === id); return it && it.name.trim() ? it.name.trim() : id; };

function save() {
  const own = keep(S, MINE); if (!own) return;
  try { localStorage.setItem(STORE, JSON.stringify(own)); } catch (e) { /* storage may be unavailable; the page works without it */ }
}

const ord = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const hasWork = (s) => !!s && (s.items.length > 0 || s.value.length > 0);
const stateOf = (half) => (half === "ease" ? easeState(S.ease) : weightState(S.value));

const criteria = () => criteriaOf(S);

function ranking() {
  const crit = criteria();
  const named = S.items.filter((it) => it.name.trim());
  const ids = new Set(named.map((it) => it.id));
  const members = named.map((it) => {
    const k = SVMCore.composites(crit, it.scores, (x) => Number(x) || 0);
    return { id: it.id, merit: k.merit, v: (Number(it.scores.size) || 0) + (Number(it.scores.risk) || 0), bv: k.bv, eoi: k.eoi };
  });
  const edges = [];
  for (const it of named) for (const p of it.needs) if (ids.has(p) && p !== it.id) edges.push({ prerequisite: p, dependent: it.id });
  try {
    const rows = SVMCore.rank(members.map((m) => ({ id: m.id, merit: m.merit, v: m.v })), edges);
    const by = new Map(members.map((m) => [m.id, m]));
    return { rows: rows.map((r) => Object.assign({}, r, { bv: by.get(r.id).bv, eoi: by.get(r.id).eoi })), crit };
  } catch (err) { return { error: err.message, crit }; }
}

// ---------------------------------------------------------------- the six questions
function shell(n, title, why, body, canNext, nextLabel) {
  const dots = Array.from({ length: STEPS }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("");
  return `<section class="card q">
    <div class="progress"><span>Question ${n} of ${STEPS}</span><span class="dots" aria-hidden="true">${dots}</span></div>
    <h2 tabindex="-1">${title}</h2>
    ${why ? `<p class="why">${why}</p>` : ""}
    ${body}
    <div class="nav">
      <button class="btn ghost" data-act="back">${n === 1 ? "Back to the start" : "Back"}</button>
      <span class="row">${backToScoring(n)}<button class="btn" data-act="next" ${canNext ? "" : "disabled"}>${nextLabel || "Next"}</button></span>
    </div>
  </section>`;
}

// Once the visitor has been to the scoring screen, every question offers the way straight back, so
// changing one answer does not mean walking the rest. It opens only while all six answers hold.
function unfinished() {
  if (S.unit.trim().length < 2) return 1;
  if (S.value.length < VALUE_MIN || S.value.length > VALUE_MAX) return 2;
  if (!stateOf("value").ok) return 3;
  if (!stateOf("ease").ok) return 5;
  return 0;
}
function backToScoring(n) {
  if (!S._seeded || n === STEPS) return "";
  const q = unfinished();
  return `<button class="btn ghost" data-act="score" ${q ? "disabled" : ""} title="${q ? `Question ${q} needs finishing first` : ""}">${q ? `Question ${q} needs finishing first` : "Back to scoring"}</button>`;
}
function refreshBackToScoring() {
  const b = $('[data-act="score"]'); if (!b) return;
  const q = unfinished();
  b.disabled = !!q; b.textContent = q ? `Question ${q} needs finishing first` : "Back to scoring"; b.title = q ? b.textContent : "";
}

// Criteria as cards: the name and what it means, so two that sound alike can be told apart.
function criterionCards(half, ideas, chosen, max, fixed) {
  const names = chosen.map((c) => c.name), offered = ideas.map(([n]) => n);
  const all = ideas.concat(names.filter((n) => !offered.includes(n)).map((n) => [n, "Your own."]));
  const full = names.length >= max;
  return (fixed || []).map(([n, d]) => `<button class="pick fixed" aria-pressed="true" disabled><b>${esc(n)} · always in</b><span>${esc(d)}</span></button>`).join("") +
    all.map(([n, d]) => { const on = names.includes(n), other = !on && taken(S, n); return `<button class="pick" data-chip="${esc(n)}" aria-pressed="${on}" ${other || (!on && full) ? "disabled" : ""}><b>${esc(n)}</b><span>${other ? `Already on the ${other} side.` : esc(d)}</span></button>`; }).join("");
}


function weightRows(list, half) {
  const st = stateOf(half);
  return `<div class="weights">${list.map((c, i) => `<div class="wrow">
      <div><div>${esc(c.name)}</div><div class="bar"><b style="width:${Math.max(0, Math.min(100, c.pct))}%"></b></div></div>
      <input type="number" min="0" max="100" step="1" inputmode="numeric" value="${c.pct}" data-w="${half}:${i}" aria-label="Points for ${esc(c.name)}, out of 100">
      <span class="muted">pts</span></div>`).join("")}</div>
    <div class="row"><span class="sum ${st.ok ? "ok" : "bad"}" role="status" data-sum="${half}">${st.msg}</span>
    <button class="linkish" data-act="even:${half}">Back to even</button></div>`;
}

function renderStep() {
  const n = S.step;
  const units = plural(S.unit);
  let html = "";
  if (n === 0) {
    html = `<section class="card q">
      <h2 tabindex="-1">Your criteria, your weights, one ranking</h2>
      <p style="margin-top:10px">A prioritization framework somebody else filled in tells you what they value. This one keeps the rules that make a ranking honest and leaves the judgments to you.</p>
      <div class="row" style="margin:18px 0 20px">
        <button class="btn" data-act="begin">Build mine</button>
        <button class="btn ghost" data-act="sample">Show me the sample first</button>
        ${hasWork(S) ? `<button class="linkish" data-act="resume">Go back to what I had</button>` : ""}
      </div>
      <div class="scale" aria-label="The scale">${SCALE.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join("")}</div>
      <p class="muted">One thing is fixed: every score is 1, 3, 9 or 27. Each step is three times the last, so a 27 is worth twenty-seven 1s. Making that claim is what lets scores be weighted and added. A 1-to-4 scale only puts things in order, so its scores cannot honestly be summed.</p>
    </section>`;
  } else if (n === 1) {
    html = shell(1, "What are you ranking?", "Everything in the ranking has to be the same kind of thing, or the scores will not compare.",
      `<div class="chips">${UNITS.map((u) => `<button class="chip" data-unit="${u}" aria-pressed="${S.unit === u}">${u}s</button>`).join("")}</div>
       <div class="two"><div><label for="unit">Or your own word for one of them</label><input type="text" id="unit" value="${esc(S.unit)}" maxlength="24"></div>
       <div><label for="title">A name for this matrix (optional)</label><input type="text" id="title" value="${esc(S.title)}" maxlength="60" placeholder="Platform team, 2027"></div></div>`,
      S.unit.trim().length > 1);
  } else if (n === 2) {
    const k = S.value.length;
    html = shell(2, `What makes one ${esc(S.unit)} worth more than another?`, `Choose ${VALUE_MIN} to ${VALUE_MAX}. Twelve are offered because companies differ; six is the limit because a criterion with a sliver of the weight decides nothing. Two that always move together are one criterion.`,
      `<div class="picks" data-list="value">${criterionCards("value", VALUE_IDEAS, S.value, VALUE_MAX)}</div>
       <div class="add"><input type="text" id="add" maxlength="40" placeholder="Write in your own" aria-label="Write in your own value criterion" ${k >= VALUE_MAX ? "disabled" : ""}><button class="btn ghost small" data-act="add:value" ${k >= VALUE_MAX ? "disabled" : ""}>Add</button></div><p class="note-warn" id="addnote" role="status"></p>
       <p class="muted" style="margin-top:12px">${k} of ${VALUE_MAX} chosen${k < VALUE_MIN ? `: choose at least ${VALUE_MIN}` : k >= VALUE_MAX ? ". To pick another, drop one first." : ""}</p>`,
      k >= VALUE_MIN && k <= VALUE_MAX);
  } else if (n === 3) {
    html = shell(3, "How much does each one count?", "Spread 100 points across them. Weights are where a framework stops being a list: if everything counts the same, nothing has been decided.",
      weightRows(S.value, "value"), stateOf("value").ok);
  } else if (n === 4) {
    const extra = S.ease.filter((c) => c.name !== "Size" && c.name !== "Risk");
    html = shell(4, `What makes one ${esc(S.unit)} easier to do than another?`, "This is the cost side. Every criterion here is scored so that easier is higher: a tiny, safe item scores 27 and a huge, risky one scores 1. Size and risk are always in, and they also break ties.",
      `<div class="picks" data-list="ease">${criterionCards("ease", EASE_IDEAS, extra, EASE_EXTRA, EASE_FIXED)}</div>
       <div class="add"><input type="text" id="add" maxlength="40" placeholder="Write in your own" aria-label="Write in your own ease criterion" ${extra.length >= EASE_EXTRA ? "disabled" : ""}><button class="btn ghost small" data-act="add:ease" ${extra.length >= EASE_EXTRA ? "disabled" : ""}>Add</button></div><p class="note-warn" id="addnote" role="status"></p>
       <p class="muted" style="margin-top:12px">Up to two more. Word your own so that more of it is easier: "Debt paid", not "Debt".</p>`,
      true);
  } else if (n === 5) {
    html = shell(5, "How much does each part of ease count?", "Spread 100 points again, this time across the cost side.", weightRows(S.ease, "ease"), stateOf("ease").ok);
  } else if (n === 6) {
    const v = S.valueShare, e = 100 - v;
    html = shell(6, "How much does ease count against value?", "This split is the real decision in the matrix. It records how much value you will trade for something quicker and safer.",
      `<label for="split">Value ${v}% · Ease ${e}%</label><input type="range" id="split" min="50" max="95" step="5" value="${v}">
       <div class="split">
         <div class="box"><span class="muted">The most valuable ${esc(S.unit)} possible earns</span><b>${(27 * v / 100).toFixed(2)}</b><span class="muted">from value</span></div>
         <div class="box"><span class="muted">The easiest ${esc(S.unit)} possible earns</span><b>${(27 * e / 100).toFixed(2)}</b><span class="muted">from ease</span></div>
       </div>
       <p class="muted">${e >= 40 ? "At this split, easy work will often outrank valuable work." : e <= 10 ? "At this split, ease only breaks near ties." : "At this split, ease moves close calls and value decides the rest."}</p>
       <h3 style="margin:22px 0 4px">Your framework</h3>
       <p class="muted" style="font-size:13.5px">Every weight, value and ease together. They sum to 1.00.</p>
       <table class="dist"><tbody>${criteria().map((c) => `<tr><td>${esc(c.name)}</td><td class="h">${c.half}</td><td class="b"><i style="width:${Math.round(c.weight * 250)}px;max-width:100%"></i></td><td class="w">${c.weight.toFixed(2)}</td></tr>`).join("")}</tbody></table>`,
      true, `Score my ${esc(units)}`);
  }
  app.innerHTML = html;
}

// ---------------------------------------------------------------- scoring
function newItem() {
  let n = 1; const used = new Set(S.items.map((it) => it.id));
  while (used.has("I-" + String(n).padStart(2, "0"))) n++;
  return { id: "I-" + String(n).padStart(2, "0"), name: "", scores: {}, needs: [], note: "", reach: "" };
}

// What an item may be told it needs first: every other named item. Drawn on its own so that
// typing a name, or picking a need, never rebuilds the rows and takes the cursor away.
function needsHtml(it) {
  const others = S.items.filter((o) => o.id !== it.id && o.name.trim());
  return `<label>Needs first (up to ${SVMWorkbook.NEEDS})</label>` + (others.length
    ? `<div class="chips">${others.map((o) => `<button class="chip" data-need="${it.id}|${o.id}" aria-pressed="${it.needs.includes(o.id)}" ${!it.needs.includes(o.id) && it.needs.length >= SVMWorkbook.NEEDS ? "disabled" : ""} title="${esc(o.name)}">${o.id} ${esc(o.name.length > 22 ? o.name.slice(0, 21) + "…" : o.name)}</button>`).join("")}</div>`
    : `<span class="muted" style="font-size:13px">Name another ${esc(S.unit)} and it can be picked here.</span>`);
}
function renderNeeds(keepFocus) {
  for (const it of S.items) { const el = $(`[data-needs="${it.id}"]`); if (el) el.innerHTML = needsHtml(it); }
  if (keepFocus) { const b = $(`[data-need="${keepFocus}"]`); if (b && !b.disabled) b.focus(); }
}

const cellLabel = (it, c) => { const v = Number(it.scores[c.key]) || 0; return `${c.name} for ${it.name.trim() || it.id}: ${v ? v + ", " + words(c)[v] : "not scored"}`; };
const extras = (it) => `
  <div><label for="note-${it.id}">Why it is lifted (if it is)</label><input type="text" id="note-${it.id}" data-note="${it.id}" value="${esc(it.note)}" maxlength="140"></div>
  <div><label for="reach-${it.id}">Done when it can be seen at</label><input type="text" id="reach-${it.id}" data-reach="${it.id}" value="${esc(it.reach)}" maxlength="140" placeholder="The live page, the report, the release"></div>`;

// Wide screens: items down, criteria across, as on the workbook's Items sheet. Scoring runs down a
// column, one criterion at a time, so every item is judged against the same yardstick together.
function gridHtml(crit) {
  const nv = crit.filter((c) => c.half === "value").length, ne = crit.length - nv;
  const e0 = (i) => (i === nv ? " e0" : "");
  return `<div class="gridwrap"><table class="grid">
    <thead>
      <tr class="groups"><th class="st0"></th><th class="st1"></th><th colspan="${nv}">Value · scored by ${esc(S.valueScorer || "you")}</th><th colspan="${ne}" class="e0">Ease · easier is higher</th><th colspan="3"></th></tr>
      <tr><th class="st0">ID</th><th class="st1">${esc(cap(S.unit))}</th>${crit.map((c, i) => `<th class="ch ${c.half}${e0(i)}" data-col="${c.key}"><span class="vt">${esc(c.name)}</span><small>${c.weight.toFixed(2)}</small></th>`).join("")}<th>Total</th><th>Rank</th><th>Needs first</th></tr>
    </thead>
    ${S.items.map((it) => `<tbody data-item="${it.id}">
      <tr><td class="st0 id">${it.id}</td>
        <td class="st1"><input type="text" data-name="${it.id}" value="${esc(it.name)}" maxlength="80" placeholder="Name this ${esc(S.unit)}" aria-label="Name of ${it.id}"><div class="flag" data-flag="${it.id}"></div></td>
        ${crit.map((c, i) => { const v = Number(it.scores[c.key]) || 0; return `<td class="sc${e0(i)}"><button class="cell v${v}" data-cell="${it.id}|${c.key}" aria-label="${esc(cellLabel(it, c))}">${v || "–"}</button></td>`; }).join("")}
        <td class="num t" data-tot="${it.id}"></td><td class="num" data-rk="${it.id}"></td>
        <td><button class="more" data-act="open:${it.id}" data-more="${it.id}" aria-expanded="${OPEN.has(it.id)}">none</button></td></tr>
      <tr class="detail" data-detail="${it.id}" ${OPEN.has(it.id) ? "" : "hidden"}><td class="st0"></td><td colspan="${crit.length + 4}">
        <div class="dgrid"><div class="needs" data-needs="${it.id}">${needsHtml(it)}</div>${extras(it)}
        <div><button class="linkish" data-act="remove:${it.id}">Remove</button></div></div></td></tr>
    </tbody>`).join("")}
  </table></div>`;
}

// ---------------------------------------------------------------- scoring on a phone
// One criterion at a time, across every item, as the grid is meant to be scored. An item's name
// opens its own screen: all its scores, what it needs first, its notes. The top of the ranking stays
// in a bar at the bottom, and the whole of it is one tap away.
const namedItems = () => S.items.filter((it) => it.name.trim());
const scoreButtons = (it, c) => `<div class="b4" role="group" aria-label="${esc(c.name)} for ${esc(it.name.trim() || it.id)}">${SCALE.map(([v]) => `<button data-score="${it.id}|${c.key}|${v}" aria-pressed="${Number(it.scores[c.key]) === v}"><b>${v}</b> ${esc(words(c)[v])}</button>`).join("")}</div>`;
const reminder = (c) => [MEANS.get(c.name), c.half === "ease" && !WORDS[c.key] ? "The easier it is, the higher the score." : ""].filter(Boolean).join(" ");
function barHtml() { return `<div class="bar2" id="bar"></div>`; }
const setupHtml = (crit) => {
  const vs = crit.filter((c) => c.half === "value").reduce((a, c) => a + c.weight, 0);
  return `<div class="setup">
      <span><b>${esc(S.title || "Your matrix")}</b></span>
      <span>Value <b>${Math.round(vs * 100)}%</b> · Ease <b>${Math.round((1 - vs) * 100)}%</b></span>
      <span>${crit.length} criteria</span>
      ${S.isSample ? `<span style="color:var(--warn)">This is the method's sample: examples, not a recommended set.</span>` : ""}
      <button class="linkish" data-act="edit">${!S.isSample ? "Change the setup" : hasWork(MINE) ? "Go back to mine" : "Build my own"}</button>
    </div>`;
};
const whoHtml = () => `<div class="who">
      <label>Value scored by <input type="text" id="vs" maxlength="60" value="${esc(S.valueScorer)}" placeholder="whoever wants the outcome"></label>
      <label>Ease scored by <input type="text" id="es" maxlength="60" value="${esc(S.easeScorer)}" placeholder="whoever will build it"></label>
      <span class="note-warn" id="same" role="status">${sameScorer() ? SAME : ""}</span>
    </div>`;
const addHtml = () => { const full = S.items.length >= SVMWorkbook.ROWS; return `<div class="row"><button class="btn ghost" data-act="additem" ${full ? "disabled" : ""}>Add ${an(S.unit)} ${esc(S.unit)}</button>
    ${full ? `<span class="muted">The spreadsheet holds ${SVMWorkbook.ROWS}.</span>` : ""}</div>`; };
const downloadHtml = () => `<button class="btn" data-act="download" id="dl">Download the Excel model</button>
        <div class="status muted" id="status" role="status">Every figure in it is a formula, so it keeps ranking as you change it.</div>`;

function listHtml(crit) {
  return setupHtml(crit) + `<h2 tabindex="-1">Your ${esc(plural(S.unit))}</h2>
    <p class="muted" style="margin:6px 0 12px">Name what you are ranking. Then score them all on one criterion at a time.</p>
    ${S.items.map((it) => `<div class="li"><input type="text" data-name="${it.id}" value="${esc(it.name)}" maxlength="80" placeholder="Name this ${esc(S.unit)}" aria-label="Name of ${it.id}"><button class="btn ghost small" data-act="item:${it.id}" aria-label="Open ${esc(it.name.trim() || it.id)}">Open</button></div>`).join("")}
    ${addHtml()}
    <div style="margin-top:20px">${whoHtml()}</div>
    <div class="nav"><span></span><button class="btn" data-act="crit:0" id="toscore" ${namedItems().length ? "" : "disabled"}>Score them</button></div>`;
}
function critHtml(crit, k) {
  const c = crit[k], who = c.half === "value" ? S.valueScorer : S.easeScorer, why = reminder(c);
  return `<div class="pr">Criterion ${k + 1} of ${crit.length} · ${c.half}${who.trim() ? " · scored by " + esc(who.trim()) : ""}</div>
    <h2 tabindex="-1">${esc(c.name)}</h2>${why ? `<p class="why">${esc(why)}</p>` : ""}
    ${namedItems().map((it) => `<div class="cr"><button class="open" data-act="item:${it.id}">${esc(it.name.trim())}</button>${scoreButtons(it, c)}</div>`).join("")}
    <div class="nav"><button class="btn ghost" data-act="${k ? "crit:" + (k - 1) : "list"}">Back</button>
    <button class="btn" data-act="${k + 1 < crit.length ? "crit:" + (k + 1) : "rank"}">${k + 1 < crit.length ? "Next: " + esc(crit[k + 1].name) : "See the ranking"}</button></div>` + barHtml();
}
function itemHtml(crit, it) {
  const i = S.items.indexOf(it), next = S.items[i + 1];
  const half = (h, label) => `<div class="half">${label}</div>` + crit.filter((c) => c.half === h).map((c) => `<div class="cr"><div class="cn">${esc(c.name)}${reminder(c) ? `<em>${esc(reminder(c))}</em>` : ""}</div>${scoreButtons(it, c)}</div>`).join("");
  return `<div class="pr">${esc(cap(S.unit))} ${i + 1} of ${S.items.length} · ${it.id}</div>
    <h2 tabindex="-1" class="sr">${esc(it.name.trim() || it.id)}</h2>
    <input type="text" class="big" data-name="${it.id}" value="${esc(it.name)}" maxlength="80" placeholder="Name this ${esc(S.unit)}" aria-label="Name of ${it.id}">
    <div class="flag" data-flag="${it.id}"></div>
    ${half("value", "Value")}${half("ease", "Ease · easier is higher")}
    <div class="needs" data-needs="${it.id}">${needsHtml(it)}</div>
    <div class="two">${extras(it)}</div>
    <p style="margin-top:16px"><button class="linkish" data-act="remove:${it.id}">Remove this ${esc(S.unit)}</button></p>
    <div class="nav"><button class="btn ghost" data-act="back2">${S.ph.from === "rank" ? "Back to the ranking" : S.ph.from === "crit" ? "Back to " + esc(crit[S.ph.k].name) : "Back to the list"}</button>
    ${next ? `<button class="btn" data-act="item:${next.id}">Next ${esc(S.unit)}</button>` : ""}</div>` + barHtml();
}
function rankHtml(crit) {
  return setupHtml(crit) + `<div class="shh"><h2 tabindex="-1">The ranking</h2><button class="btn ghost small" data-act="crit:${S.ph.k}">Back to scoring</button></div>
    <div id="ranking"></div>
    <div class="dl">${downloadHtml()}</div>`;
}
function renderPhone(crit) {
  const ph = S.ph; ph.k = Math.max(0, Math.min(crit.length - 1, ph.k || 0));
  const it = S.items.find((x) => x.id === ph.id);
  if (ph.view === "item" && !it) ph.view = "list";
  if (ph.view === "crit" && !namedItems().length) ph.view = "list";
  app.innerHTML = ph.view === "crit" ? critHtml(crit, ph.k) : ph.view === "item" ? itemHtml(crit, it) : ph.view === "rank" ? rankHtml(crit) : listHtml(crit);
  document.body.classList.toggle("hasbar", !!$("#bar"));
}
function go(view, more) { S.ph = Object.assign({}, S.ph, more, { view }); render(); }

function renderMatrix() {
  const crit = criteria();
  while (S.items.length < 3 && !S._seeded) S.items.push(newItem()); // one at a time: each new ID depends on the ones before it
  S._seeded = true;
  closePop();
  document.body.classList.remove("hasbar");
  if (!WIDE.matches) { renderPhone(crit); return renderRanking(); }
  app.innerHTML = `<h2 tabindex="-1" class="sr">Score your ${esc(plural(S.unit))}</h2>
    ${setupHtml(crit)}${whoHtml()}
    <div class="remind" id="remind"></div>${gridHtml(crit)}
    ${addHtml()}
    <section class="card rankcard" aria-label="The ranking">
      <div class="rankhead">
        <div><h3>The ranking</h3><p class="muted" style="font-size:13px;margin:4px 0 0">Computed from the scores, column for column as the workbook's Ranking tab. Nothing in it is typed.</p></div>
        <div>${downloadHtml()}</div>
      </div>
      <div id="ranking"></div>
    </section>`;
  remind(null);
  renderRanking();
}
const sameScorer = () => S.valueScorer.trim() && S.valueScorer.trim().toLowerCase() === S.easeScorer.trim().toLowerCase();

// The reminder above the grid: what the criterion in hand means and what each score says about it.
function remind(key) {
  const el = $("#remind"); if (!el) return;
  const c = key ? criteria().find((x) => x.key === key) : null;
  app.querySelectorAll(".ch").forEach((th) => th.classList.toggle("on", !!key && th.dataset.col === key));
  if (!c) {
    el.innerHTML = `<b>Score one criterion at a time, down its column.</b> Judging every ${esc(S.unit)} on the same criterion together keeps the scores consistent.<span class="sw">Click a cell for the words, or type 1, 3, 9, or 2 for 27. The arrow keys move.</span>`;
    return;
  }
  const w = words(c), m = MEANS.get(c.name);
  el.innerHTML = `<b>${esc(c.name)}</b> · ${c.half} · weight ${c.weight.toFixed(2)}${m ? " · " + esc(m) : ""}${c.half === "ease" && !WORDS[c.key] ? ` <span class="inv">Cost side: the easier it is, the higher the score.</span>` : ""}<span class="sw">${SCALE.map(([v]) => `${v} ${esc(w[v])}`).join("   ·   ")}</span>`;
}

function setScore(id, key, v) {
  const it = S.items.find((x) => x.id === id); if (!it) return;
  if (v) it.scores[key] = v; else delete it.scores[key];
  const c = criteria().find((x) => x.key === key);
  const b = $(`[data-cell="${id}|${key}"]`);
  if (b) { b.textContent = v || "–"; b.className = "cell v" + (v || 0); b.setAttribute("aria-label", cellLabel(it, c)); }
  app.querySelectorAll(`[data-score^="${id}|${key}|"]`).forEach((x) => x.setAttribute("aria-pressed", String(Number(x.dataset.score.split("|")[2]) === v)));
  renderRanking(); save();
}
function moveCell(id, key, di, dk) {
  const ids = S.items.map((x) => x.id), keys = criteria().map((c) => c.key);
  const i = ids.indexOf(id) + di, k = keys.indexOf(key) + dk;
  if (i < 0 || i >= ids.length || k < 0 || k >= keys.length) return;
  const b = $(`[data-cell="${ids[i]}|${keys[k]}"]`); if (b) b.focus();
}

// The four scores with their words, opened from a cell.
let POP = null;
function closePop(refocus) {
  if (!POP) return;
  const from = POP.from; POP.el.remove(); POP = null;
  if (refocus && from && from.isConnected) from.focus();
}
function openPop(btn) {
  closePop();
  const [id, key] = btn.dataset.cell.split("|");
  const c = criteria().find((x) => x.key === key), it = S.items.find((x) => x.id === id); if (!c || !it) return;
  const w = words(c), cur = Number(it.scores[key]) || 0;
  const el = document.createElement("div"); el.className = "pop"; el.setAttribute("role", "listbox"); el.setAttribute("aria-label", c.name);
  el.innerHTML = `<div class="ph">${esc(c.name)}</div>` + SCALE.map(([v]) => `<button role="option" aria-selected="${cur === v}" data-pick="${v}"><b>${v}</b>${esc(w[v])}</button>`).join("") + (cur ? `<button class="clr" data-pick="0">Clear</button>` : "");
  document.body.appendChild(el);
  const r = btn.getBoundingClientRect(), pw = el.offsetWidth, ph = el.offsetHeight;
  el.style.left = Math.max(8, Math.min(r.left, window.innerWidth - pw - 8)) + "px";
  el.style.top = (r.bottom + ph + 8 > window.innerHeight && r.top - ph - 6 > 0 ? r.top - ph - 6 : r.bottom + 6) + "px";
  POP = { el, from: btn, id, key };
  (el.querySelector('[aria-selected="true"]') || el.querySelector("button")).focus({ preventScroll: true });
}
document.addEventListener("click", (ev) => {
  if (!POP) return;
  const pick = ev.target.closest("[data-pick]");
  if (pick && POP.el.contains(pick)) { const { id, key } = POP; closePop(true); return setScore(id, key, Number(pick.dataset.pick)); }
  if (!POP.el.contains(ev.target) && ev.target !== POP.from) closePop();
});
document.addEventListener("keydown", (ev) => {
  if (!POP) return;
  if (ev.key === "Escape") { ev.preventDefault(); return closePop(true); }
  if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
    const bs = [...POP.el.querySelectorAll("button")], i = bs.indexOf(document.activeElement);
    ev.preventDefault(); bs[(i + (ev.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length].focus();
  }
  if (ev.key === "Tab") closePop(true);
});
window.addEventListener("scroll", () => closePop(), true);
window.addEventListener("resize", () => closePop());

function renderRanking() {
  const box = $("#ranking") || document.createElement("div"); // a phone shows it on its own screen
  const r = ranking();
  const nc = r.crit.length;
  const byId = new Map(S.items.map((it) => [it.id, it]));
  const named = new Set(S.items.filter((it) => it.name.trim()).map((it) => it.id));
  if (r.error) { box.innerHTML = `<p class="note-warn">These depend on each other in a loop, so they cannot be ordered. Take one "needs first" out.</p>`; }
  else if (!r.rows.length) { box.innerHTML = `<p class="muted">Name ${an(S.unit)} ${esc(S.unit)} and score it.</p>`; }
  else if (!WIDE.matches) {
    box.innerHTML = r.rows.map((x) => {
      const it = byId.get(x.id), left = nc - r.crit.filter((c) => Number(it.scores[c.key])).length;
      return `<button class="rr" data-act="item:${x.id}"><i>${x.rank}</i><span><b>${esc(it.name.trim())}</b><small>Value ${x.bv.toFixed(2)} · Ease ${x.eoi.toFixed(2)}</small>${x.lifted ? `<small class="lf">Lifted from ${x.merit.toFixed(2)}: ${esc(x.liftedBy.map(itemName).join(", "))} needs it first</small>` : ""}${left ? `<small class="lf">${left} ${left === 1 ? "score" : "scores"} to go</small>` : ""}</span><strong>${x.total.toFixed(2)}</strong></button>`;
    }).join("") + `<p class="rules">Merit is value plus ease. An item another one needs first is lifted to that one's total. Ties go to what is needed first, then to the smaller and safer.</p>`;
  } else {
    box.innerHTML = `<div class="tablewrap"><table class="rk"><thead><tr><th>Rank</th><th>ID</th><th class="l">${esc(cap(S.unit))}</th><th>Value</th><th>Ease</th><th>Merit</th><th>Total</th><th class="l">Lifted</th><th class="l">Needs first</th><th class="l">Why it is lifted</th><th class="l">Done when it can be seen at</th></tr></thead><tbody>${r.rows.map((x) => {
      const it = byId.get(x.id);
      return `<tr class="${x.lifted ? "lifted" : ""}"><td class="rnk">${x.rank}</td><td class="id">${x.id}</td><td class="l nm">${esc(it.name)}</td><td>${x.bv.toFixed(2)}</td><td>${x.eoi.toFixed(2)}</td><td>${x.merit.toFixed(2)}</td><td class="t">${x.total.toFixed(2)}</td><td class="l">${x.lifted ? `<span class="badge" style="margin:0" title="It ranks at the total of ${esc(x.liftedBy.map(itemName).join(", "))}, which needs it first">lifted</span>` : ""}</td><td class="l">${esc(it.needs.filter((p) => named.has(p)).join(" "))}</td><td class="l">${esc(it.note)}</td><td class="l">${esc(it.reach)}</td></tr>`;
    }).join("")}</tbody></table></div>
    <ul class="rules">
      <li>Merit is value plus ease. Total is merit, unless something that needs this ${esc(S.unit)} first has a higher total: then it is lifted to that, through whole chains.</li>
      <li>Ties go to what is needed first, then to the smaller and safer.</li>
    </ul>`;
  }
  const rows = r.rows || [];
  const bar = $("#bar");
  if (bar) {
    // only what has a score yet: an item nobody has scored has no place worth showing
    const some = rows.filter((x) => r.crit.some((c) => Number(byId.get(x.id).scores[c.key])));
    const me = S.ph.view === "item" ? some.findIndex((x) => x.id === S.ph.id) : -1;
    const lead = r.error ? "These need each other in a loop, so they can't be ranked." : some.length ? "" : "Nothing is scored yet.";
    bar.innerHTML = `<div><small>${me >= 0 ? "This one is " + ord(me + 1) + " of " + some.length : "The ranking now"}</small>${lead ? `<div class="lead">${lead}</div>` : some.slice(0, 2).map((x, i) => `<div class="lead"><i>${i + 1}</i> ${esc(itemName(x.id))}</div>`).join("")}</div><button class="btn small" data-act="rank">See ranking</button>`;
  }
  for (const it of S.items) {
    const row = rows.find((x) => x.id === it.id);
    const scored = r.crit.filter((c) => Number(it.scores[c.key])).length;
    const noNote = !!(row && row.lifted && !it.note.trim());
    let msg = "";
    if (it.name.trim() && scored < nc) msg = `${nc - scored} ${nc - scored === 1 ? "score" : "scores"} to go. An unscored criterion counts as nothing.`;
    else if (noNote) msg = `Lifted from ${row.merit.toFixed(2)} to ${row.total.toFixed(2)} by ${row.liftedBy.map(itemName).join(", ")}, which needs it first. Say why it has to come first.`;
    const flag = $(`[data-flag="${it.id}"]`); if (flag) flag.textContent = msg;
    const tot = $(`[data-tot="${it.id}"]`); if (tot) tot.textContent = row ? row.total.toFixed(2) : "";
    const rk = $(`[data-rk="${it.id}"]`); if (rk) rk.textContent = row ? row.rank : "";
    const more = $(`[data-more="${it.id}"]`);
    if (more) { const needs = it.needs.filter((p) => named.has(p)); more.textContent = noNote ? "Say why" : needs.length ? needs.join(" ") : "none"; more.classList.toggle("warn", noNote); more.title = needs.length ? "Needs first: " + needs.map(itemName).join(", ") : "What this needs first, why it is lifted, when it is done"; }
  }
}

function model() {
  const crit = criteria();
  return {
    title: S.title || "Strategic Value Matrix", unit: S.unit, units: plural(S.unit),
    valueScorer: S.valueScorer, easeScorer: S.easeScorer,
    criteria: crit.map((c) => Object.assign({ means: MEANS.get(c.name) || "" }, c, c.key === "size" ? { high: "Tiny", low: "Huge" } : c.key === "risk" ? { high: "Safe", low: "High risk" } : {})),
    items: S.items.filter((it) => it.name.trim()).map((it) => ({ id: it.id, name: it.name.trim(), scores: it.scores, needs: it.needs.filter((p) => S.items.some((o) => o.id === p && o.name.trim())), note: it.note, reach: it.reach })),
  };
}

// The library that writes the workbook is nearly a megabyte, so it comes only when it is asked for.
let LIB = null;
function library() {
  if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
  if (!LIB) LIB = new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = "/prioritization/exceljs.min.js";
    s.onload = () => (window.ExcelJS ? ok(window.ExcelJS) : s.onerror());
    s.onerror = () => { LIB = null; s.remove(); no(new Error("part of the page did not load. Check your connection and try again")); };
    document.head.appendChild(s);
  });
  return LIB;
}

async function download() {
  const btn = $("#dl"), status = $("#status");
  btn.disabled = true; status.textContent = "Building the workbook…"; status.className = "status muted"; status.style.color = "";
  try {
    const wb = SVMWorkbook.build(await library(), model());
    const buf = await wb.xlsx.writeBuffer();
    const name = ((S.title || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "strategic-value-matrix") + ".xlsx";
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    status.textContent = "Saved as " + name + ". Open it in Excel 2019 or later, Google Sheets or LibreOffice.";
  } catch (err) {
    status.className = "status"; status.style.color = "var(--short)";
    status.textContent = "The workbook could not be made: " + (err && err.message ? err.message : "something went wrong") + ".";
  } finally { btn.disabled = false; }
}

// ---------------------------------------------------------------- events
// A new step starts at the top, with the keyboard's place on its question. A pick inside a step redraws it where the visitor is, with the cursor
// back on what they picked: the criteria run two screens long on a phone.
let begun = false; // not on arrival: the page opens where a page opens
function render(stay) {
  const at = window.scrollY;
  document.body.classList.toggle("started", S.step > 0); // the header steps back once they have begun
  if (S.step <= STEPS) renderStep(); else renderMatrix();
  save();
  if (!stay) {
    window.scrollTo(0, 0);
    const h = begun && app.querySelector("h2[tabindex]"); begun = true;
    if (h) h.focus({ preventScroll: true });
    return;
  }
  window.scrollTo(0, at);
  const el = typeof stay === "string" ? [...app.querySelectorAll("[data-chip],[data-unit],[data-act]")].find((b) => (b.dataset.chip || b.dataset.unit || b.dataset.act) === stay) : null;
  if (el && !el.disabled) el.focus({ preventScroll: true });
}

function loadSample() {
  if (!S.isSample) MINE = S; // theirs waits, untouched
  S = fresh(); S.isSample = true; S.step = STEPS + 1; S._seeded = true; S.ph.view = "rank";
  S.title = SAMPLE.title; S.unit = SAMPLE.unit; S.valueShare = SAMPLE.valueShare; S.valueScorer = SAMPLE.valueScorer; S.easeScorer = SAMPLE.easeScorer;
  S.value = SAMPLE.value.map(([name, pct]) => ({ name, pct })); S.ease = SAMPLE.ease.map(([name, pct]) => ({ name, pct }));
  S.weightsOverride = SAMPLE.weights; // the sample's own weights, to the hundredth
  S.items = SAMPLE.items.map(([name, v, e, needs], i) => {
    const scores = {}; S.value.forEach((c, k) => { scores[keyOf(c.name)] = v[k]; }); S.ease.forEach((c, k) => { scores[keyOf(c.name)] = e[k]; });
    return { id: "I-" + String(i + 1).padStart(2, "0"), name, scores, needs, note: "", reach: "" };
  });
}

// Back to the visitor's own matrix, where they left it, or to the first question.
function toMine() {
  if (S.isSample) { S = MINE || fresh(); MINE = null; OPEN.clear(); }
  S.step = S.items.length ? STEPS + 1 : Math.max(1, Math.min(STEPS, S._last || 1));
}

app.addEventListener("click", (ev) => {
  const t = ev.target.closest("button"); if (!t) return;
  const act = t.dataset.act || "";
  if (act === "begin") { if (S.isSample) toMine(); S.step = 1; return render(); }
  if (act === "resume") { toMine(); return render(); }
  if (act === "sample") { loadSample(); return render(); }
  if (act === "back") { S.step = S.step === 1 ? 0 : S.step - 1; return render(); }
  if (act === "score") { if (!unfinished()) { S.unit = singular(S.unit); S.step = STEPS + 1; return render(); } return; }
  if (act === "next") { if (S.step === 1) S.unit = singular(S.unit); S._last = S.step + 1; S.step += 1; return render(); }
  if (act === "edit") { if (S.isSample) toMine(); else S.step = 1; return render(); }
  if (act === "list" || act === "rank") return go(act);
  if (act.startsWith("crit:")) return go("crit", { k: Number(act.slice(5)) });
  if (act.startsWith("item:")) return go("item", { id: act.slice(5), from: S.ph.view === "item" ? S.ph.from : S.ph.view });
  if (act === "back2") return go(S.ph.from || "list");
  if (act.startsWith("even:")) { const h = act.slice(5); even(S[h]); S.typed[h] = false; return render(act); }
  if (act.startsWith("add:")) {
    const half = act.slice(4), box = $("#add"), name = (box.value || "").trim().replace(/\s+/g, " ");
    const list = S[half], max = half === "value" ? VALUE_MAX : 2 + EASE_EXTRA;
    if (name && list.length < max && !S.value.concat(S.ease).some((c) => c.name.toLowerCase() === name.toLowerCase())) { list.push({ name, pct: 0 }); if (!S.typed[half]) even(list); }
    const side = name && !list.some((c) => c.name.toLowerCase() === name.toLowerCase()) && taken(S, name);
    render(name);
    if (side) { $("#addnote").textContent = `"${name}" is already on the ${side} side.`; $("#add").focus(); }
    return;
  }
  if (t.dataset.chip) {
    const half = t.closest("[data-list]").dataset.list, list = S[half], name = t.dataset.chip, i = list.findIndex((c) => c.name === name);
    if (i >= 0) list.splice(i, 1); else list.push({ name, pct: 0 });
    // weights the visitor typed are kept: a dropped criterion's points go back to be given, a new one starts at none
    if (!S.typed[half]) even(list);
    return render(name);
  }
  if (t.dataset.unit) { S.unit = t.dataset.unit; return render(t.dataset.unit); }
  if (act === "additem") { if (S.items.length < SVMWorkbook.ROWS) S.items.push(newItem()); renderMatrix(); save(); const last = $(`[data-name="${S.items[S.items.length - 1].id}"]`); if (last) last.focus(); return; }
  if (act.startsWith("remove:")) { const id = act.slice(7); S.items = S.items.filter((it) => it.id !== id); S.items.forEach((it) => { it.needs = it.needs.filter((p) => p !== id); }); OPEN.delete(id); if (!WIDE.matches) return go(S.ph.from === "rank" ? "rank" : "list"); return renderMatrix(), save(); }
  if (act.startsWith("open:")) {
    const id = act.slice(5), row = $(`[data-detail="${id}"]`); if (!row) return;
    if (OPEN.has(id)) OPEN.delete(id); else OPEN.add(id);
    row.hidden = !OPEN.has(id); t.setAttribute("aria-expanded", String(OPEN.has(id)));
    if (OPEN.has(id) && t.classList.contains("warn")) { const note = $(`[data-note="${id}"]`); if (note) note.focus(); }
    return;
  }
  if (t.dataset.cell) return openPop(t);
  if (t.dataset.score) { const [id, key, v] = t.dataset.score.split("|"); const it = S.items.find((x) => x.id === id); return setScore(id, key, Number(it.scores[key]) === Number(v) ? 0 : Number(v)); }
  if (t.dataset.need) {
    const [id, p] = t.dataset.need.split("|"), it = S.items.find((x) => x.id === id);
    if (it.needs.includes(p)) it.needs = it.needs.filter((x) => x !== p); else if (it.needs.length < SVMWorkbook.NEEDS) it.needs.push(p);
    renderNeeds(t.dataset.need); renderRanking(); return save();
  }
  if (act === "download") return download();
});

app.addEventListener("input", (ev) => {
  const t = ev.target;
  if (t.id === "unit") { S.unit = t.value.toLowerCase().replace(/[^\p{L} \-]/gu, "").trim(); $('[data-act="next"]').disabled = S.unit.length < 2; app.querySelectorAll("[data-unit]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.unit === S.unit))); refreshBackToScoring(); }
  else if (t.id === "title") S.title = t.value;
  else if (t.id === "vs" || t.id === "es") { if (t.id === "vs") S.valueScorer = t.value; else S.easeScorer = t.value; const same = $("#same"); if (same) same.textContent = sameScorer() ? SAME : ""; }
  else if (t.id === "split") { S.valueShare = Number(t.value); save(); return renderStep(), $("#split").focus(); }
  else if (t.dataset.w) {
    const [half, i] = t.dataset.w.split(":"), list = S[half];
    list[Number(i)].pct = Math.max(0, Math.min(100, Math.round(Number(t.value) || 0))); S.typed[half] = true;
    const st = stateOf(half), sum = $(`[data-sum="${half}"]`);
    sum.textContent = st.msg; sum.className = "sum " + (st.ok ? "ok" : "bad");
    t.closest(".wrow").querySelector(".bar b").style.width = list[Number(i)].pct + "%";
    $('[data-act="next"]').disabled = !st.ok;
    refreshBackToScoring();
  }
  else if (t.dataset.name) { S.items.find((x) => x.id === t.dataset.name).name = t.value; renderNeeds(); renderRanking(); const b = $("#toscore"); if (b) b.disabled = !namedItems().length; }
  else if (t.dataset.note) { S.items.find((x) => x.id === t.dataset.note).note = t.value; renderRanking(); }
  else if (t.dataset.reach) { S.items.find((x) => x.id === t.dataset.reach).reach = t.value; renderRanking(); }
  save();
});

// In the grid: a digit scores the cell and steps down the column; the arrows move; Delete clears.
let lastTwo = 0;
app.addEventListener("keydown", (ev) => {
  const t = ev.target;
  if (ev.key === "Enter" && t.id === "add") { ev.preventDefault(); const b = app.querySelector('[data-act^="add:"]'); if (b) b.click(); return; }
  if (!(t.dataset && t.dataset.cell) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const [id, key] = t.dataset.cell.split("|");
  if (ev.key === "7" && Date.now() - lastTwo < 900) { ev.preventDefault(); return; } // the 7 of a typed "27"
  const v = { "1": 1, "3": 3, "9": 9, "2": 27, "7": 27 }[ev.key];
  if (v) { ev.preventDefault(); if (ev.key === "2") lastTwo = Date.now(); setScore(id, key, v); return moveCell(id, key, 1, 0); }
  if (ev.key === "Delete" || ev.key === "Backspace" || ev.key === "0") { ev.preventDefault(); return setScore(id, key, 0); }
  const d = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] }[ev.key];
  if (d) { ev.preventDefault(); moveCell(id, key, d[0], d[1]); }
});
app.addEventListener("focusin", (ev) => { const c = ev.target.dataset && ev.target.dataset.cell; if (c) remind(c.split("|")[1]); });
app.addEventListener("mouseover", (ev) => { const th = ev.target.closest && ev.target.closest(".ch"); if (th) remind(th.dataset.col); });
// crossing between the grid and the phone screens redraws the scoring screen
WIDE.addEventListener("change", () => { if (S.step > STEPS) renderMatrix(); });

// ---------------------------------------------------------------- start
(function start() {
  const conf = SVMCore.runConformance(CASES);
  const ok = conf.every((c) => c.ok);
  const el = $("#conf"); el.textContent = ok ? `Passes the method's ${conf.length} conformance checks.` : "FAILS the method's conformance checks: do not trust this ranking."; el.className = "conf " + (ok ? "ok" : "bad");
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) { saved = null; }
  if (saved && saved.unit && Array.isArray(saved.value) && Array.isArray(saved.ease) && Array.isArray(saved.items)) {
    S = Object.assign(fresh(), saved); S.typed = Object.assign({ value: false, ease: false }, saved.typed); S.ph = Object.assign(fresh().ph, saved.ph);
  }
  render();
})();
