#!/usr/bin/env node
// Self-test for OKF-TOGAF#303: the home page states the basic career facts on its own, held to the CV.
// The words, the reach and the finish are the owner's (OKF TOGAF briefs/2026-10-01-svm-tranche-3/1634-CC).
//
// The CV page is the source. From it, this test reads the current role and when it began, the first
// year, the employers, the email address and the LinkedIn address, and fails when:
//   - the home page's three lines (Now, Experience, Previously) say anything the CV doesn't;
//   - the facts the home page gives in a form machines read differ from the lines and links it shows,
//     or add one the page doesn't show (1025-DT2);
//   - on a phone, the photo and name stay fixed over the text.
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
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const text = (h) => h.replace(/<[^>]*>/g, " ").replace(/&ndash;/g, "–").replace(/&middot;/g, "·").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

// The CV: its roles, newest first, and its two contact addresses.
function readCv(html) {
  const roles = [];
  const re = /<div class="font-display text-paper text-base">([^<]*)<\/div>\s*<div class="[^"]*whitespace-nowrap">([^<]*)<\/div>\s*<\/div>\s*<div class="text-dim text-sm mb-2">([^<]*)<\/div>/g;
  let m;
  while ((m = re.exec(html))) {
    const [from, to] = text(m[2]).split(" – ");
    roles.push({ title: text(m[1]), employer: text(m[3]).split(" · ")[0], from, to });
  }
  return { roles, email: (/href="mailto:([^"]*)"/.exec(html) || [])[1], linkedin: (/href="(https:\/\/www\.linkedin\.com\/in\/[^"]*)"/.exec(html) || [])[1] };
}

// The home page: its lines by their labels, its links, and the block machines read.
function readHome(html) {
  const lines = {};
  const re = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g;
  let m;
  while ((m = re.exec(html))) lines[text(m[1])] = text(m[2]);
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((b) => { try { return JSON.parse(b[1]); } catch { return null; } });
  const shell = (/<div class="([^"]*)">\s*<img src="HeadshotBW\.jpg"/.exec(html) || [])[1] || "";
  return { lines, blocks, shell, mails: [...html.matchAll(/href="mailto:([^"]*)"/g)].map((x) => x[1]), hrefs: [...html.matchAll(/href="([^"]*)"/g)].map((x) => x[1]) };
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
  if (!/(^| )absolute sm:fixed( |$)/.test(home.shell)) out.push("the photo and name stay fixed over the text on a phone");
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
caught("a fifth employer on the home page", "home", "&middot; inContact</dd>", "&middot; inContact &middot; Finch</dd>", /^Previously says/);
caught("a line missing from the home page", "home", ">Experience</dt>", ">Background</dt>", /^the lines are/);
caught("the CV link gone from the home page", "home", "href=\"/professional/cv/\"", "href=\"/cv/\"", /^no link to the CV/);
caught("a machine-readable date the page doesn't show", "home", "\"name\": \"West Corporation\" }", "\"name\": \"West Corporation\", \"foundingDate\": \"1986\" }", /^the machine-readable alumniOf/);
caught("a machine-readable fact the page doesn't show", "home", "\"@type\": \"Person\",", "\"@type\": \"Person\", \"address\": \"Provo, UT\",", /^the machine-readable address/);
caught("a machine-readable title that differs", "home", "\"roleName\": \"Strategy", "\"roleName\": \"Senior Strategy", /^the machine-readable worksFor/);
caught("a block that doesn't parse", "home", "\"@context\":", "@context:", /doesn't parse/);
caught("the block gone", "home", "application/ld+json", "text/plain", /^0 machine-readable blocks/);
caught("the photo and name fixed on a phone", "home", "absolute sm:fixed", "fixed", /^the photo and name stay fixed/);

console.log("in every build");
const pre = (JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8")).scripts || {}).prebuild || "";
for (const f of ["home-facts-self-test.js", "professional-site-self-test.js"]) say(pre.split(" && ").includes("node scripts/" + f), f + " runs in every build");

console.log(bad ? "HOME FACTS SELF-TEST FAIL" : "HOME FACTS SELF-TEST PASS");
process.exit(bad);
