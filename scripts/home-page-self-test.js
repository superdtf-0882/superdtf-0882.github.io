#!/usr/bin/env node
// Self-test for OKF-TOGAF#311: the home page is one scrolling page with eight parts, laid out by its own styles.
// The reach, the finish and the conditions are the owner's (OKF TOGAF briefs/2026-10-01-svm-tranche-3/1652-CC);
// the two choices, to list Market Readiness and what the architecture link opens, are in 1044-DT2 beside it.
//
// It holds the page to: the opening's words as the owner approved them; the eight parts in order; each link the
// page had before; prototypes that are on the Prototypes page under the same names; styles of its own, so it lays
// out when no other host answers; on a phone, the name on one line and the photo beside the heading; a head and a
// link-preview picture that say the same thing; and a guide for AI readers that says what the page holds.
// home-facts-self-test.js holds its career facts to the CV.
// Offline; exit 1 on a failing case. Usage: node scripts/home-page-self-test.js
"use strict";
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const pub = (p) => path.join(root, "public", p);
const read = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");

const LABEL = "AI-Native Enterprise Operating Architecture";
const HEADING = "Product Leadership for the AI-Native Enterprise.";
const SENTENCE = "I run enterprise architecture the way a product leader manages a portfolio: every framework is a capital investment, and every asset allocation owes a return.";
const HEADINGS = ["At a glance", "From the market to the delivered product", "Current work", "Career highlights", "Things you can try", "Let’s talk about the work"];
// What the architecture link opens. The site's home page explains the whole until aimaturitymodels.com/eaokf/ is
// rewritten to do so; this changes to that address then, on the owner's word (1044-DT2).
const ARCHITECTURE = "https://aimaturitymodels.com/";
const WORK = [["https://aimaturitymodels.com/models/", "Maturity models"], ["https://aimaturitymodels.com/strata/", "Strata governance plane"], [ARCHITECTURE, LABEL], ["https://maturitymodel.substack.com/", "Professional Substack"]];
const TRY = ["/userstories/", "/prodmanfinance/", "/marketmodel/", "/duckblind/", "https://prototypes.davidfacer.com/dinotherapy"];
const KEPT = ["https://aimaturitymodels.com/", "/professional/cv/", "https://maturitymodel.substack.com/", "/sampleprototypes/", "mailto:david.facer@davidfacer.com", "https://www.linkedin.com/in/davidfacer"];

const text = (h) => h.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&middot;/g, "·").replace(/&rsquo;/g, "’").replace(/&ndash;/g, "–").replace(/\s+/g, " ").trim();
const links = (h) => [...h.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], text(m[2])]);
const bare = (u) => u.replace(/\/$/, "");
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The page's own styles, as rules: the media condition they stand under ("" for none), the selectors, the body.
function rulesOf(html) {
  const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
  const out = [];
  const walk = (s, media) => {
    let i = 0;
    while (i < s.length) {
      const open = s.indexOf("{", i);
      if (open < 0) return;
      let depth = 1, j = open + 1;
      while (j < s.length && depth) { if (s[j] === "{") depth++; else if (s[j] === "}") depth--; j++; }
      const head = s.slice(i, open).trim(), body = s.slice(open + 1, j - 1);
      if (head.startsWith("@media")) walk(body, head.slice(6).trim());
      else out.push({ media, on: head.split(",").map((x) => x.trim()), body });
      i = j;
    }
  };
  walk(css, "");
  return out;
}
// The value a phone 375 pixels wide gets for one property of one selector: the last rule that applies there.
function onPhone(rules, sel, prop) {
  let v;
  for (const r of rules) {
    const w = /max-width:\s*(\d+)px/.exec(r.media);
    if (r.media && (!w || +w[1] < 375)) continue;
    if (!r.on.includes(sel)) continue;
    const m = new RegExp("(?:^|;)\\s*" + prop + ":\\s*([^;]+)").exec(r.body);
    if (m) v = m[1].trim();
  }
  return v;
}
// Width and height of a JPEG, from its first frame header.
function jpegSize(file) {
  let b;
  try { b = fs.readFileSync(file); } catch { return null; }
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5), b.length];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

// Everything wrong with the page, in words; empty when nothing is.
function faults(home, protos, guide) {
  const out = [], no = (ok, why) => { if (!ok) out.push(why); };
  const body = home.slice(home.indexOf("<body")), main = (/<main[^>]*>([\s\S]*?)<\/main>/.exec(home) || [])[1] || "";
  const meta = (k) => (new RegExp('<meta (?:name|property)="' + k + '" content="([^"]*)"').exec(home) || [])[1];
  const section = (id) => (new RegExp('<section[^>]*aria-labelledby="' + id + '-heading"[^>]*>([\\s\\S]*?)</section>').exec(home) || [])[1] || "";
  const all = links(body), rules = rulesOf(home);

  // The opening, and the parts in order.
  const h1 = [...main.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => text(m[1]));
  no(equal(h1, [HEADING]), "the main heading isn't the approved one, once");
  no(text(main).startsWith(LABEL + " " + HEADING), "the label above the heading isn't the approved one");
  no(text((/<p class="lede">([\s\S]*?)<\/p>/.exec(main) || [])[1] || "") === SENTENCE, "the sentence under the heading isn't the approved one");
  const h2 = [...main.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => text(m[1]));
  no(equal(h2, HEADINGS), "the parts are [" + h2.join(" | ") + "]");
  const img = /<img [^>]*src="\/([^"]+)"[^>]*>/.exec(main), size = img && jpegSize(pub(img[1]));
  no(size && size[2] < 120000, "the photo is missing, or heavier than a phone needs");
  no(size && img[0].includes('width="' + size[0] + '"') && img[0].includes('height="' + size[1] + '"') && /alt="David Facer"/.test(img[0]), "the photo's size or its name isn't given");
  no(equal(links((/<ul>([\s\S]*?)<\/ul>/.exec(section("work")) || [])[1] || ""), WORK), "the four links of the current work aren't the ones set");

  // Prototypes: the ones chosen, each named as its own card on the Prototypes page.
  const tried = links((/<ul class="protos">([\s\S]*?)<\/ul>/.exec(section("prototypes")) || [])[1] || "");
  no(equal(tried.map((x) => bare(x[0])), TRY.map(bare)), "the prototypes are [" + tried.map((x) => x[0]).join(", ") + "]");
  const cards = [...protos.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((c) => [c[1], text((/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(c[2]) || [])[1] || "")]).filter((c) => c[1]);
  for (const [href, name] of tried) {
    no(cards.some((c) => bare(c[0]) === bare(href) && c[1] === name), "the Prototypes page has no card named \"" + name + "\" at that address");
  }
  no(/<p>[^<]{30,}<\/p>/.test(section("contact")) && /href="mailto:/.test(section("contact")) && /linkedin\.com\/in\//.test(section("contact")), "the contact part lacks its words, the email or LinkedIn");

  // Links: the ones it had, and ones that lead somewhere.
  for (const k of KEPT) no(all.some((l) => bare(l[0]) === bare(k)), "a link the page had is gone: " + k);
  for (const [href] of all.filter((l) => l[0].startsWith("#"))) no(home.includes('id="' + href.slice(1) + '"'), "a link to a part that isn't there: " + href);
  for (const [href] of all.filter((l) => /^\/[a-z]/.test(l[0]))) no(fs.existsSync(pub(href.slice(1))) , "a link to a page the site doesn't have: " + href);

  // Its own styles, so no other host is needed for the layout.
  const hosts = [...home.matchAll(/<(?:script|link|img|iframe)\b[^>]*(?:src|href)="(https?:\/\/[^/"]+)[^"]*"[^>]*>/g)].filter((m) => !/rel="canonical"/.test(m[0])).map((m) => m[1]);
  no(hosts.every((h) => /^https:\/\/fonts\.(googleapis|gstatic)\.com$/.test(h)), "it loads something from " + hosts.filter((h) => !/fonts\./.test(h)).join(", "));
  no(!/<script(?![^>]*ld\+json)/.test(home), "it runs a script");
  const used = new Set([...body.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter(Boolean));
  const styled = new Set(rules.flatMap((r) => r.on).flatMap((s) => [...s.matchAll(/\.([a-z][\w-]*)/g)].map((m) => m[1])));
  no(rules.length > 30 && [...used].every((c) => styled.has(c)), "a class has no style on the page: " + [...used].filter((c) => !styled.has(c)).join(", "));
  const fonts = [...home.matchAll(/--(?:display|sans|mono):\s*([^;]+);/g)].map((m) => m[1]);
  no(fonts.length === 3 && fonts.every((f) => /(serif|sans-serif|monospace)$/.test(f)), "a typeface has no fallback on the visitor's own machine");

  // On a phone.
  no(/^nowrap$/.test(onPhone(rules, ".brand", "white-space") || ""), "the name in the header can break over two lines");
  const cols = onPhone(rules, ".hero", "grid-template-columns") || "", photo = +(/(\d+)px$/.exec(cols) || [])[1];
  no(photo >= 60 && photo <= 100 && /photo/.test((onPhone(rules, ".hero", "grid-template-areas") || "").split('"')[1] || ""), "on a phone the photo isn't small and beside the heading");
  no(onPhone(rules, ".figures", "grid-template-columns") === "repeat(2, minmax(0, 1fr))" && onPhone(rules, ".two", "grid-template-columns") === "minmax(0, 1fr)" && onPhone(rules, ".work", "grid-template-columns") === "minmax(0, 1fr)", "on a phone the columns don't fold");
  no(!/overflow-x:\s*hidden/.test(home), "it hides what runs past the side");

  // The head, and the picture a shared link shows.
  const title = text((/<title>([^<]*)<\/title>/.exec(home) || [])[1] || "");
  no(title === "David Facer — " + HEADING.replace(/\.$/, ""), "the title isn't the name and the heading");
  no(/<link rel="canonical" href="https:\/\/davidfacer\.com\/">/.test(home) && meta("og:url") === "https://davidfacer.com/", "the page's own address isn't given, or isn't the same twice");
  no(meta("og:title") === title && (meta("description") || "").length > 80 && (meta("og:description") || "").length > 80, "the title or the description of a shared link is missing");
  const pic = (/^https:\/\/davidfacer\.com\/([\w-]+\.jpg)$/.exec(meta("og:image") || "") || [])[1], dims = pic && jpegSize(pub(pic));
  no(dims && dims[0] === 1200 && dims[1] === 630 && dims[2] < 300000 && meta("og:image:width") === "1200" && meta("og:image:height") === "630" && meta("twitter:card") === "summary_large_image", "the link-preview picture isn't there at 1200 by 630");
  no((meta("og:image:alt") || "").includes("David Facer"), "the link-preview picture has no words");
  no(!/mockup|class="notes"|claude:/i.test(home), "something of the mockup is left on the page");

  // The guide for AI readers says what the page holds.
  const entry = ((/\n\/\n((?:  .*\n)+)/.exec(guide) || [])[1] || "").replace(/\s+/g, " ");
  for (const w of ["The home page", "current work", "four figures", "career highlights", "five of the prototypes", "Serves its own text"]) no(entry.includes(w), "the guide for AI readers doesn't say of the home page: " + w);
  return out;
}

let bad = 0;
const say = (ok, name, shown) => { console.log("  " + (ok ? "PASS" : "FAIL") + "  " + name + (ok || !shown ? "" : "   " + shown)); if (!ok) bad = 1; };
const home = read(pub("index.html")), protos = read(pub("sampleprototypes/index.html")), guide = read(pub("llms.txt"));

console.log("the home page");
const found = faults(home, protos, guide);
say(!found.length, "its parts, links, layout, head and guide are as set", "\n        " + found.join("\n        "));

// Each case breaks one thing on a copy; the test must name it. A break that changes nothing fails too.
console.log("each fault is caught");
const caught = (name, from, to, naming, which) => {
  const src = { protos, guide }[which] || home, broken = src.split(from).join(to);
  if (broken === src) return say(false, name, "the text to break isn't there: " + from);
  if (found.some((x) => naming.test(x))) return say(false, name, "the page already has this fault, so the case shows nothing");
  const f = faults(which ? home : broken, which === "protos" ? broken : protos, which === "guide" ? broken : guide);
  say(f.some((x) => naming.test(x)), name, f.join(" | ") || "nothing was found");
};
caught("the heading reworded", ">Product Leadership for", ">Leadership for", /^the main heading/);
caught("a second main heading", "<h2 id=\"about-heading\">From the market to the delivered product</h2>", "<h1>From the market to the delivered product</h1>", /^the main heading/);
caught("the label changed", "<p class=\"eyebrow\">AI-Native Enterprise Operating Architecture</p>", "<p class=\"eyebrow\">Portfolio</p>", /^the label/);
caught("the sentence changed", "owes a return.", "owes a yield.", /^the sentence under/);
caught("a part gone", "Career highlights</h2>", "</h2>", /^the parts are/);
caught("the photo gone", "src=\"/portrait.jpg\"", "src=\"/no-portrait.jpg\"", /^the photo is missing/);
caught("the photo without its size", "width=\"520\"", "", /^the photo's size/);
caught("a link of the current work changed", "https://aimaturitymodels.com/strata/", "https://aimaturitymodels.com/", /^the four links/);
caught("the architecture link opening another page", "<a href=\"https://aimaturitymodels.com/\">AI-Native", "<a href=\"https://aimaturitymodels.com/eaokf/\">AI-Native", /^the four links/);
caught("Market Readiness left out", "<a href=\"/marketmodel/\">", "<a href=\"/market/\">", /^the prototypes are/);
caught("a prototype renamed on the Prototypes page", "Duck Blind Configurator", "Duck Blind Designer", /^the Prototypes page has no card named "Duck/, "protos");
caught("the contact words gone", "<p>If you", "<p></p><p hidden>If you", /^the contact part/);
caught("a link the page had gone", "https://maturitymodel.substack.com/", "https://example.com/", /^a link the page had is gone: https:\/\/maturitymodel/);
caught("a menu link to nowhere", "id=\"prototypes\"", "id=\"protos\"", /^a link to a part that isn't there: #prototypes/);
caught("a link to a page that isn't there", "href=\"/duckblind/\"", "href=\"/duckblinds/\"", /^a link to a page the site doesn't have/);
caught("styles from another host", "<style>", "<link rel=\"stylesheet\" href=\"https://cdn.example.com/x.css\"><style>", /^it loads something from/);
caught("a script", "<style>", "<script>1</script><style>", /^it runs a script/);
caught("a class with no style", "class=\"glance\"", "class=\"glance rounded-xl\"", /^a class has no style/);
caught("a typeface with no fallback", "'Fraunces', Georgia, serif", "'Fraunces'", /^a typeface has no fallback/);
caught("a name that breaks over two lines", "white-space: nowrap; font-family: var(--display)", "font-family: var(--display)", /^the name in the header/);
caught("a photo above the lines on a phone", "minmax(0, 1fr) 84px", "minmax(0, 1fr)", /^on a phone the photo/);
caught("columns that don't fold on a phone", ".two, .work { grid-template-columns: minmax(0, 1fr);", ".two, .work {", /^on a phone the columns/);
caught("overflow hidden and not mended", "body { ", "body { overflow-x: hidden; ", /^it hides what runs/);
caught("another title", "<title>David Facer —", "<title>Facer —", /^the title isn't/);
caught("another address", "property=\"og:url\" content=\"https://davidfacer.com/\"", "property=\"og:url\" content=\"https://davidfacer.com/home/\"", /^the page's own address/);
caught("no description for a shared link", "property=\"og:description\"", "property=\"og:text\"", /^the title or the description/);
caught("no picture for a shared link", "home-preview.jpg", "no-preview.jpg", /^the link-preview picture isn't/);
caught("the mockup's notes left in", "</main>", "</main><aside class=\"notes\">Mockup notes</aside>", /^something of the mockup/);
caught("a guide that leaves the page out", "\n/\n  ", "\n/home/\n  ", /^the guide for AI readers/, "guide");

console.log("in every build");
const pre = (JSON.parse(read(path.join(root, "package.json"))).scripts || {}).prebuild || "";
say(pre.split(" && ").includes("node scripts/home-page-self-test.js"), "home-page-self-test.js runs in every build");

console.log(bad ? "HOME PAGE SELF-TEST FAIL" : "HOME PAGE SELF-TEST PASS");
process.exit(bad);
