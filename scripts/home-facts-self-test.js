#!/usr/bin/env node
// Self-test for OKF-TOGAF#303: the home page states the basic career facts on its own, held to the CV.
// The words, the reach and the finish are the owner's (OKF TOGAF briefs/2026-10-01-svm-tranche-3/1634-CC).
// Since OKF-TOGAF#311 the page is one scrolling page, and its career highlights, its four figures and its
// introduction are held to the CV here too. home-page-self-test.js holds its parts and its layout.
//
// The CV page is the source. From it, this test reads the current role and when it began, the first
// year, the employers, the email address and the LinkedIn address, and fails when:
//   - the home page's three lines (Now, Experience, Previously) say anything the CV doesn't;
//   - the facts the home page gives in a form machines read differ from the lines and links it shows,
//     or add one the page doesn't show (1025-DT2);
//   - a highlight gives an employer or a title the CV doesn't, or a date; a figure isn't the CV's; or the
//     introduction names another first year or other employers;
//   - the photo, the name or anything else stays fixed over the text.
// NICE is the owner's short name for the CV's "NICE InContact", and the one name the page shortens.
//
// To change the page: change the CV first when the fact itself changed, then the line and the block here.
// The four employers shown are the owner's choice, so CHOSEN changes on the owner's word alone.
// Offline; exit 1 on a failing case. Usage: node scripts/home-facts-self-test.js
"use strict";
const fs = require("fs");
const path = require("path");

const CHOSEN = ["NICE", "West Corporation", "Hewlett-Packard", "inContact"];
const SHORT = { NICE: "NICE InContact" };
const FIELD = "Product management and enterprise architecture";
// The four figures, each with the words that carry it on the CV.
const FIGURES = [
  ["4×", "release velocity", (c) => /quadrupled release velocity/.test(c.whole)],
  ["75%", "quality defects", (c) => /cut quality defects by 75%/.test(c.whole)],
  ["1M+", "calls a day", (c) => c.roles.some((r) => r.employer === "Hewlett-Packard" && /1M\+ calls\/day/.test(r.scope))],
  ["2 × 2", "both sides of the table, twice each", (c) => /both sides of the table, twice each/.test(c.whole)],
];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const text = (h) => h.replace(/<[^>]*>/g, " ").replace(/&ndash;/g, "–").replace(/&middot;/g, "·").replace(/&nbsp;/g, " ").replace(/&times;/g, "×").replace(/&rsquo;/g, "’").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

// The CV: its roles, newest first, and its two contact addresses.
function readCv(html) {
  const roles = [];
  const re = /<div class="font-display text-paper text-base">([^<]*)<\/div>\s*<div class="[^"]*whitespace-nowrap">([^<]*)<\/div>\s*<\/div>\s*<div class="text-dim text-sm mb-2">([^<]*)<\/div>\s*<p[^>]*>([\s\S]*?)<\/p>/g;
  let m;
  while ((m = re.exec(html))) {
    const [from, to] = text(m[2]).split(" – ");
    roles.push({ title: text(m[1]), employer: text(m[3]).split(" · ")[0], from, to, scope: text(m[4]) });
  }
  return { roles, whole: text(html), email: (/href="mailto:([^"]*)"/.exec(html) || [])[1], linkedin: (/href="(https:\/\/www\.linkedin\.com\/in\/[^"]*)"/.exec(html) || [])[1] };
}

// The home page: its lines by their labels, its highlights, its figures, its introduction, its links, and the
// block machines read. pinned: the rules in its styles that would hold a part in place while the page moves.
function readHome(html) {
  const lines = {};
  const re = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g;
  let m;
  while ((m = re.exec(html))) lines[text(m[1])] = text(m[2]);
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((b) => { try { return JSON.parse(b[1]); } catch { return null; } });
  const part = (re2) => (re2.exec(html) || [])[1] || "";
  const career = part(/<ol class="roles">([\s\S]*?)<\/ol>/);
  const highlights = [...career.matchAll(/<span class="emp">([\s\S]*?)<\/span>[\s\S]*?<span class="title">([\s\S]*?)<\/span>/g)].map((x) => ({ employer: text(x[1]), title: text(x[2]) }));
  const figures = [...part(/<ul class="figures"[^>]*>([\s\S]*?)<\/ul>/).matchAll(/<b>([\s\S]*?)<\/b>\s*<span>([\s\S]*?)<\/span>/g)].map((x) => [text(x[1]), text(x[2])]);
  const intro = text(part(/<section aria-labelledby="about-heading">([\s\S]*?)<\/section>/));
  const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((x) => x[1]).join("\n");
  const pinned = (css.match(/position:\s*(?:fixed|sticky)/g) || []).length + (html.match(/class="[^"]*\b(?:fixed|sticky)\b/g) || []).length;
  return { lines, blocks, career: text(career), highlights, figures, intro, pinned, mails: [...html.matchAll(/href="mailto:([^"]*)"/g)].map((x) => x[1]), hrefs: [...html.matchAll(/href="([^"]*)"/g)].map((x) => x[1]) };
}

const stamp = (d) => { const [mon, year] = String(d).split(" "); return year + "-" + String(MONTHS.indexOf(mon) + 1).padStart(2, "0"); };
const sorted = (v) => Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

// Every way the home page differs from the CV, in words; empty when they agree.
function differences(cvHtml, homeHtml) {
  const out = [];
  const cv = readCv(cvHtml), home = readHome(homeHtml);
  const now = cv.roles.filter((r) => r.to === "Present");
  if (cv.roles.length < 2 || now.length !== 1 || cv.roles.some((r) => !r.title || !r.employer || !/^[A-Z][a-z]{2} \d{4}$/.test(r.from || "") || !/^([A-Z][a-z]{2} \d{4}|Present)$/.test(r.to || "")) || !cv.email || !cv.linkedin) return ["the CV can't be read: its roles, its one current role or its contact addresses aren't where this test looks"];
  const past = cv.roles.filter((r) => r.to !== "Present").map((r) => r.employer);
  const first = Math.min(...cv.roles.map((r) => Number(r.from.slice(-4))));
  const want = {
    Now: now[0].title + ", " + now[0].employer + ", since " + now[0].from,
    Experience: FIELD + " since " + first,
    Previously: CHOSEN.join(" · "),
  };
  if (!text(cvHtml).toLowerCase().includes(FIELD.toLowerCase())) out.push("the CV no longer says \"" + FIELD.toLowerCase() + "\"");
  const at = CHOSEN.map((n) => past.indexOf(SHORT[n] || n));
  at.forEach((i, k) => { if (i < 0) out.push(CHOSEN[k] + " is not a past employer on the CV"); });
  if (at.some((i, k) => k && i < at[k - 1])) out.push("the past employers aren't newest first, as the CV has them");
  if (!same(Object.keys(home.lines), Object.keys(want))) out.push("the lines are [" + Object.keys(home.lines).join(", ") + "], not [" + Object.keys(want).join(", ") + "]");
  for (const k of Object.keys(want)) if (home.lines[k] !== want[k]) out.push(k + " says \"" + home.lines[k] + "\"; from the CV it is \"" + want[k] + "\"");
  if (!home.mails.length || home.mails.some((m) => m !== cv.email)) out.push("the email link isn't the CV's");
  if (!home.hrefs.includes(cv.linkedin)) out.push("the LinkedIn link isn't the CV's");
  if (!home.hrefs.includes("/professional/cv/")) out.push("no link to the CV, where the full dated history is");
  const block = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "David Facer",
    url: "https://davidfacer.com/",
    description: want.Experience,
    worksFor: { "@type": "EmployeeRole", roleName: now[0].title, startDate: stamp(now[0].from), worksFor: { "@type": "Organization", name: now[0].employer } },
    alumniOf: CHOSEN.map((name) => ({ "@type": "Organization", name })),
    email: cv.email,
    sameAs: [cv.linkedin],
  };
  if (home.blocks.length !== 1) out.push(home.blocks.length + " machine-readable blocks, not one");
  else if (!home.blocks[0]) out.push("the machine-readable block doesn't parse");
  else {
    const got = home.blocks[0];
    for (const k of new Set([...Object.keys(block), ...Object.keys(got)])) if (!same(got[k], block[k])) out.push("the machine-readable " + k + " is " + JSON.stringify(got[k]) + "; the page shows " + JSON.stringify(block[k]));
  }
  if (!same(home.highlights.map((h) => h.employer), CHOSEN)) out.push("the highlights are [" + home.highlights.map((h) => h.employer).join(", ") + "], not [" + CHOSEN.join(", ") + "]");
  for (const h of home.highlights) {
    const role = cv.roles.find((r) => r.employer === (SHORT[h.employer] || h.employer));
    if (role && role.title !== h.title) out.push("the highlight at " + h.employer + " says \"" + h.title + "\"; the CV says \"" + role.title + "\"");
  }
  if (/\b(19|20)\d\d\b/.test(home.career)) out.push("a highlight carries a date");
  if (!same(home.figures.map((x) => x[0]), FIGURES.map((x) => x[0]))) out.push("the figures are [" + home.figures.map((x) => x[0]).join(", ") + "], not [" + FIGURES.map((x) => x[0]).join(", ") + "]");
  FIGURES.forEach(([n, words, on], i) => {
    if (!on(cv)) out.push("the CV no longer gives the figure " + n);
    if (home.figures[i] && !home.figures[i][1].includes(words)) out.push("the figure " + n + " no longer says what it counts");
  });
  if (!home.intro.includes("Since " + first + " ")) out.push("the introduction doesn't say since " + first);
  if (!home.intro.includes(CHOSEN.slice(0, -1).join(", ") + " and " + CHOSEN[CHOSEN.length - 1])) out.push("the introduction doesn't name the four employers");
  if (home.pinned) out.push("a part of the page stays fixed over the text");
  return out;
}

let bad = 0;
const say = (ok, name, shown) => { console.log("  " + (ok ? "PASS" : "FAIL") + "  " + name + (ok || !shown ? "" : "   " + shown)); if (!ok) bad = 1; };
const read = (p) => fs.readFileSync(path.join(__dirname, "..", "public", p), "utf8").replace(/\r\n/g, "\n");
const cv = read("professional/cv/index.html"), home = read("index.html");

console.log("the home page against the CV");
const found = differences(cv, home);
say(!found.length, "the home page and the CV agree", "\n        " + found.join("\n        "));

// Each case breaks one thing on a copy; the test must name it. A break that changes nothing
// fails too, and so does one the real page already has.
console.log("each difference is caught");
const caught = (name, which, from, to, naming) => {
  const src = which === "cv" ? cv : home;
  const broken = src.split(from).join(to);
  if (broken === src) return say(false, name, "the text to break isn't on the page: " + from);
  if (found.some((x) => naming.test(x))) return say(false, name, "the page already has this fault, so the case shows nothing");
  const d = which === "cv" ? differences(broken, home) : differences(cv, broken);
  say(d.some((x) => naming.test(x)), name, d.join(" | ") || "nothing was found");
};
caught("a new current title on the CV", "cv", "Strategy &amp; AI Architecture Consultant", "Principal Consultant", /^Now says/);
caught("a new start to the current role on the CV", "cv", "Nov 2023 &ndash; Present", "Dec 2023 &ndash; Present", /^Now says/);
caught("a new first year on the CV", "cv", "Jun 2005 &ndash;", "Jun 2004 &ndash;", /^Experience says/);
caught("the CV's own words for the field changed", "cv", "product management and enterprise architecture", "product management", /^the CV no longer says/);
caught("a past employer gone from the CV", "cv", "West Corporation &middot;", "West &middot;", /^West Corporation is not a past employer/);
caught("NICE renamed on the CV", "cv", "NICE InContact", "NICE Systems", /^NICE is not a past employer/);
caught("a new email address on the CV", "cv", "mailto:david.facer@", "mailto:david@", /^the email link/);
caught("a new LinkedIn address on the CV", "cv", "linkedin.com/in/davidfacer", "linkedin.com/in/david-facer", /^the LinkedIn link/);
caught("a CV laid out so the test can't read it", "cv", "whitespace-nowrap\">", "nowrap\">", /^the CV can't be read/);
caught("a line reworded on the home page", "home", "since Nov 2023<", "since Nov 2022<", /^Now says/);
caught("a fifth employer on the home page", "home", "· inContact</dd>", "· inContact · Finch</dd>", /^Previously says/);
caught("a line missing from the home page", "home", ">Experience</dt>", ">Background</dt>", /^the lines are/);
caught("a new title on the CV for a job in the highlights", "cv", "Vice President, Platform Systems Development", "Vice President, Platforms", /^the highlight at West Corporation/);
caught("a title reworded in a highlight", "home", "Director of Platform Product Management</span>", "Head of Platform Product Management</span>", /^the highlight at inContact/);
caught("an employer changed in the highlights", "home", "<span class=\"emp\">Hewlett-Packard</span>", "<span class=\"emp\">Finch</span>", /^the highlights are/);
caught("a date in the highlights", "home", "<span class=\"emp\">inContact</span>", "<span class=\"emp\">inContact</span> 2009", /^a highlight carries a date/);
caught("a figure gone from the CV", "cv", "quadrupled release velocity", "raised release velocity", /^the CV no longer gives the figure 4×/);
caught("the calls a day gone from the CV", "cv", "1M+ calls/day", "high volume", /^the CV no longer gives the figure 1M/);
caught("the defects figure changed on the CV", "cv", "quality defects by 75%", "quality defects by 60%", /^the CV no longer gives the figure 75%/);
caught("the M&A record reworded on the CV", "cv", "both sides of the table, twice each", "both sides of the table", /^the CV no longer gives the figure 2 × 2/);
caught("a figure changed on the home page", "home", "<b>75%</b>", "<b>80%</b>", /^the figures are/);
caught("a figure that says something else", "home", "calls a day on", "users on", /^the figure 1M\+ no longer says/);
caught("another first year in the introduction", "home", "Since 2005 my work", "Since 2004 my work", /^the introduction doesn't say since/);
caught("an employer missing from the introduction", "home", "Hewlett-Packard and inContact, among others", "Hewlett-Packard, among others", /^the introduction doesn't name/);
caught("the CV link gone from the home page", "home", "href=\"/professional/cv/\"", "href=\"/cv/\"", /^no link to the CV/);
caught("a machine-readable date the page doesn't show", "home", "\"name\": \"West Corporation\" }", "\"name\": \"West Corporation\", \"foundingDate\": \"1986\" }", /^the machine-readable alumniOf/);
caught("a machine-readable fact the page doesn't show", "home", "\"@type\": \"Person\",", "\"@type\": \"Person\", \"address\": \"Provo, UT\",", /^the machine-readable address/);
caught("a machine-readable title that differs", "home", "\"roleName\": \"Strategy", "\"roleName\": \"Senior Strategy", /^the machine-readable worksFor/);
caught("a block that doesn't parse", "home", "\"@context\":", "@context:", /doesn't parse/);
caught("the block gone", "home", "application/ld+json", "text/plain", /^0 machine-readable blocks/);
caught("the name held in place over the text", "home", ".site-header {", ".site-header { position: sticky; top: 0;", /stays fixed over the text$/);

console.log("in every build");
const pre = (JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8")).scripts || {}).prebuild || "";
for (const f of ["home-facts-self-test.js", "home-page-self-test.js", "professional-site-self-test.js"]) say(pre.split(" && ").includes("node scripts/" + f), f + " runs in every build");

console.log(bad ? "HOME FACTS SELF-TEST FAIL" : "HOME FACTS SELF-TEST PASS");
process.exit(bad);
