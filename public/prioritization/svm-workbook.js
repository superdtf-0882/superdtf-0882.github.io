// Builds the Excel model for a Strategic Value Matrix the visitor has set up.
// Every figure in the workbook is a formula, so changing a score, a weight or
// a dependency re-ranks it (rule 7: lifted scores are computed, never typed).
//
// How the workbook follows the frame's rules:
//   rule 1  scores come from a list of 1, 3, 9 and 27, on every criterion;
//   rule 2  Value and Ease are weighted sums of the visitor's own criteria,
//           and the Criteria sheet checks that the weights sum to 1.00;
//   rule 3  the Lift sheet repeats the lift once for every other row, so a
//           chain of any length the sheet can hold is followed to its end;
//   rule 4  each pass takes the highest dependent, never a sum;
//   rule 5  ties break on size inversion plus risk inversion;
//   rule 6  a lifted row with no note is flagged;
//   rule 8  the Order sheet places one row at a time, and a row is placed
//           only after everything it needs first. That is the order the
//           site's calculator gives, tie for tie.
//
// People sort, add and delete rows. So the other sheets read Items by position, counted down from
// its heading, and never name one of its rows; and a row of Items looks up its own result by where
// it now stands. Inside the workings an item is its position, so a blank or repeated ID still ranks.
//
// The same file runs in a browser (ExcelJS loaded as a script) and in Node.
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SVMWorkbook = api;
})(typeof self !== "undefined" ? self : this, function () {
  const ROWS = 30; // items the workbook holds
  const NEEDS = 3; // "needs first" columns per item
  const FIRST = 5; // first data row on Items, Lift and Ranking
  const LAST = FIRST + ROWS - 1;
  const HEAD = "ROW(Items!$A$4)"; // where Items starts: the heading row, wherever it is
  const PASSES = ROWS - 1; // enough for the longest chain 30 rows can hold

  function col(n) { // 1 -> A
    let s = "";
    while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  // a cell of Items by the item's position, 1 to 30, or by a formula that gives one
  const at = (c, n) => `INDEX(Items!$${col(c)}:$${col(c)},${HEAD}+${n})`;
  const rng = (c, abs) => (abs === false ? `${col(c)}${FIRST}:${col(c)}${LAST}` : `$${col(c)}$${FIRST}:$${col(c)}$${LAST}`);

  const INK = "FF0A0C10", BRASS = "FFB8924A", PAPER = "FFECEEF1", SOFT = "FFF4EFE3", LINE = "FFD9D3C4", DIM = "FF6B7280";
  const head = (cell) => {
    cell.font = { bold: true, color: { argb: PAPER }, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: INK } };
    cell.alignment = { vertical: "middle", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: BRASS } } };
  };
  const input = (cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SOFT } };
    cell.border = { bottom: { style: "hair", color: { argb: LINE } } };
  };
  const title = (ws, text, sub) => {
    ws.getCell("A1").value = text;
    ws.getCell("A1").font = { bold: true, size: 14 };
    if (sub) { ws.getCell("A2").value = sub; ws.getCell("A2").font = { color: { argb: DIM }, size: 10 }; }
  };

  // model: { title, unit, units, valueScorer, easeScorer,
  //          criteria: [{ key, name, half: "value"|"ease", weight, high, low }],
  //          items: [{ id, name, scores: {key: n}, needs: [id], note, reach }] }
  function build(ExcelJS, model) {
    const wb = new ExcelJS.Workbook();
    wb.creator = "Prioritization for Product Managers";
    wb.created = new Date();
    wb.calcProperties.fullCalcOnLoad = true;

    const crit = model.criteria;
    const nc = crit.length;
    const sizeIdx = crit.findIndex((c) => c.key === "size");
    const riskIdx = crit.findIndex((c) => c.key === "risk");

    // ---------------------------------------------------------------- Start here
    const s0 = wb.addWorksheet("Start here");
    s0.getColumn(1).width = 110;
    const lines = [
      [model.title || "Strategic Value Matrix", "t"],
      [`Ranks your ${model.units} by value against ease. Built with Prioritization for Product Managers, from the Strategic Value Matrix (David Facer, 2015).`, "s"],
      ["", ""],
      ["How to use it", "h"],
      ["1. Criteria: check your criteria and weights. The weights must sum to 1.00. Change one and the ranking moves.", ""],
      [`2. Items: list up to ${ROWS} ${model.units}. Score each on every criterion from the list: 1, 3, 9 or 27.`, ""],
      ["3. Items: where one item cannot start until another is done, pick the other under \"Needs first\".", ""],
      ["4. Ranking: read the order. Nothing on that sheet is typed.", ""],
      ["   You can sort, add or delete rows on the Items tab, and the ranking follows. Give a new row an ID, a name and its scores.", ""],
      ["   To drop a criterion, set its weight to 0 and give its share to the others. Do not delete its column.", ""],
      ["5. Lift and Order: ignore them. They hold the arithmetic and the sequencing that the ranking reads. Do not delete them or type in them.", ""],
      ["", ""],
      ["What is fixed, and why", "h"],
      ["The scale is 1, 3, 9, 27. Each step is three times the last, which is a claim: a 27 is worth twenty-seven 1s. Making that claim is what lets scores be weighted and added.", ""],
      ["On the ease side, easier is higher. A huge or risky item scores 1 and a tiny or safe one 27, so a higher score is always better.", ""],
      ["An item that something else needs first inherits that item's total, through whole chains. If several items need it, it takes the highest, never the sum.", ""],
      ["Ties break toward the smaller, safer item, after anything it needs first.", ""],
      ["A lifted item needs a note saying why. The Items sheet flags one that has none.", ""],
      ["Never change an item's own scores to move it. Record the dependency and the lift does the rest.", ""],
      ["", ""],
      ["Who scores", "h"],
      [`Value is scored by: ${model.valueScorer || "(say who)"}`, ""],
      [`Ease is scored by: ${model.easeScorer || "(say who)"}`, ""],
      ["Two different people or groups is the point: whoever wants the outcome should not also say how easy it is.", ""],
      ["", ""],
      ["Limits", "h"],
      [`The workbook ranks ${ROWS} items, and each can need up to ${NEEDS} others first. Dependencies must not loop back on themselves.`, ""],
      ["It needs Excel 2019 or later, Microsoft 365, Google Sheets or LibreOffice (it uses MAXIFS).", ""],
      ["The frame, with its rules in full: https://aimaturitymodels.com/models/prioritization/strategic-value-matrix/", ""],
    ];
    lines.forEach(([text, kind], i) => {
      const c = s0.getCell(i + 1, 1);
      c.value = text;
      c.alignment = { wrapText: true, vertical: "top" };
      if (kind === "t") c.font = { bold: true, size: 16 };
      else if (kind === "s") c.font = { color: { argb: DIM } };
      else if (kind === "h") c.font = { bold: true, color: { argb: BRASS } };
    });

    // ---------------------------------------------------------------- Criteria
    const s1 = wb.addWorksheet("Criteria");
    title(s1, "Criteria and weights", "Your own, as rule 2 asks. Shaded cells are yours to change.");
    ["Criterion", "Half", "Weight", "A 27 looks like", "A 1 looks like", "What it means"].forEach((h, i) => { const c = s1.getCell(4, i + 1); c.value = h; head(c); });
    [34, 10, 10, 48, 48, 60].forEach((w, i) => { s1.getColumn(i + 1).width = w; });
    const C0 = 5; // first criterion row
    crit.forEach((c, i) => {
      const r = C0 + i;
      s1.getCell(r, 1).value = c.name;
      s1.getCell(r, 2).value = c.half === "value" ? "Value" : "Ease";
      s1.getCell(r, 3).value = c.weight;
      s1.getCell(r, 3).numFmt = "0.00";
      s1.getCell(r, 4).value = c.high || "";
      s1.getCell(r, 5).value = c.low || "";
      s1.getCell(r, 6).value = c.means || "";
      [1, 3, 4, 5, 6].forEach((k) => input(s1.getCell(r, k)));
      [4, 5, 6].forEach((k) => { s1.getCell(r, k).alignment = { wrapText: true, vertical: "top" }; });
    });
    const CL = C0 + nc - 1;
    const wAddr = (i) => `Criteria!$C$${C0 + i}`;
    const S = CL + 2;
    s1.getCell(S, 1).value = "Value weights";
    s1.getCell(S, 3).value = { formula: `SUMIF($B$${C0}:$B$${CL},"Value",$C$${C0}:$C$${CL})` };
    s1.getCell(S + 1, 1).value = "Ease weights";
    s1.getCell(S + 1, 3).value = { formula: `SUMIF($B$${C0}:$B$${CL},"Ease",$C$${C0}:$C$${CL})` };
    s1.getCell(S + 2, 1).value = "All weights";
    s1.getCell(S + 2, 3).value = { formula: `SUM($C$${C0}:$C$${CL})` };
    s1.getCell(S + 2, 4).value = { formula: `IF(ROUND($C$${S + 2},2)=1,"The weights sum to 1.00.","The weights must sum to 1.00. Change them until they do.")` };
    [S, S + 1, S + 2].forEach((r) => { s1.getCell(r, 3).numFmt = "0.00"; s1.getCell(r, 1).font = { bold: true }; });
    s1.getCell(S + 4, 1).value = "The scale (rule 1)";
    s1.getCell(S + 4, 1).font = { bold: true, color: { argb: BRASS } };
    [["Low", 1], ["Medium", 3], ["High", 9], ["Massive", 27]].forEach(([n, v], i) => { s1.getCell(S + 5 + i, 1).value = n; s1.getCell(S + 5 + i, 3).value = v; });
    s1.getCell(S + 10, 1).value = "The split between the halves is the two sums above: how much ease counts against value.";
    s1.getCell(S + 10, 1).font = { color: { argb: DIM }, size: 10 };

    // ---------------------------------------------------------------- Items
    const s2 = wb.addWorksheet("Items");
    // made here so the tabs read Start here, Criteria, Items, Ranking, then the two sheets of workings
    const s4 = wb.addWorksheet("Ranking", { properties: { tabColor: { argb: BRASS } } });
    title(s2, `Your ${model.units}`, "Score each from the list. Shaded cells are yours; the columns from Value on are computed.");
    const cScore = 3; // first score column
    const cNeed = cScore + nc; // first "needs first" column
    const cNote = cNeed + NEEDS;
    const cReach = cNote + 1;
    const cValue = cReach + 1, cEase = cValue + 1, cMerit = cEase + 1, cTotal = cMerit + 1, cLifted = cTotal + 1, cRank = cLifted + 1, cFlag = cRank + 1;
    const H = 4;
    const heads = ["ID", model.unit.charAt(0).toUpperCase() + model.unit.slice(1)]
      .concat(crit.map((c) => c.name + (c.key === "size" ? " (smaller is higher)" : c.key === "risk" ? " (safer is higher)" : "")))
      .concat(["Needs first", "Needs first (2)", "Needs first (3)", "Why it is lifted", "Done when it can be seen at", "Value", "Ease", "Merit", "Total", "Lifted", "Rank", "Check"]);
    heads.forEach((h, i) => { const c = s2.getCell(H, i + 1); c.value = h; head(c); });
    s2.getRow(H).height = 44;
    s2.getColumn(1).width = 8; s2.getColumn(2).width = 36;
    for (let i = 0; i < nc; i++) s2.getColumn(cScore + i).width = 13;
    for (let i = 0; i < NEEDS; i++) s2.getColumn(cNeed + i).width = 11;
    s2.getColumn(cNote).width = 34; s2.getColumn(cReach).width = 30;
    [cValue, cEase, cMerit, cTotal, cLifted, cRank].forEach((k) => { s2.getColumn(k).width = 9; });
    s2.getColumn(cFlag).width = 34;
    s2.views = [{ state: "frozen", xSplit: 2, ySplit: H }];
    // a row of half labels above the scores
    crit.forEach((c, i) => { const x = s2.getCell(3, cScore + i); x.value = c.half === "value" ? "value" : "ease"; x.font = { color: { argb: DIM }, size: 9, italic: true }; });

    const liftT = (k) => 2 + k; // Lift sheet: T0 in column B
    const cEff = liftT(PASSES) + 1; // three columns: the positions of what the row needs first
    const cV = cEff + NEEDS, cKey = cV + 1, cBV = cKey + 1, cEO = cBV + 1;
    const PLACE = 13; // Ranking: the hidden column that says which position took each place

    const PAST = `Past the ${ROWS} this workbook ranks. Delete a row to bring it in.`;
    const byId = new Map((model.items || []).map((it, i) => [it.id, i]));
    for (let n = 0; n < ROWS; n++) {
      const r = FIRST + n;
      const it = (model.items || [])[n];
      const idCell = s2.getCell(r, 1);
      idCell.value = it ? it.id : "I-" + String(n + 1).padStart(2, "0");
      const nameCell = s2.getCell(r, 2);
      if (it) nameCell.value = it.name;
      input(nameCell);
      crit.forEach((c, i) => {
        const cell = s2.getCell(r, cScore + i);
        if (it && it.scores && it.scores[c.key]) cell.value = it.scores[c.key];
        cell.alignment = { horizontal: "center" };
        input(cell);
      });
      for (let k = 0; k < NEEDS; k++) {
        const cell = s2.getCell(r, cNeed + k);
        const need = it && it.needs && it.needs[k];
        if (need && byId.has(need)) cell.value = need;
        input(cell);
      }
      const note = s2.getCell(r, cNote); if (it && it.note) note.value = it.note; input(note);
      const reach = s2.getCell(r, cReach); if (it && it.reach) reach.value = it.reach; input(reach);

      if (n === 0) {
        // One rule for each block, given as a range. Set cell by cell, the library joins them into
        // ranges that overlap once the rows pass 9, and Excel may then ask to repair the file.
        s2.dataValidations.add(`${col(cScore)}${FIRST}:${col(cScore + nc - 1)}${LAST}`, { type: "list", allowBlank: true, formulae: ['"1,3,9,27"'], showErrorMessage: true, errorTitle: "The scale", error: "Choose 1, 3, 9 or 27." });
        s2.dataValidations.add(`${col(cNeed)}${FIRST}:${col(cNeed + NEEDS - 1)}${LAST}`, { type: "list", allowBlank: true, formulae: [`$A$${FIRST}:$A$${LAST}`] });
      }

      const sum = (half) => {
        const parts = crit.map((c, i) => (c.half === half ? `N($${col(cScore + i)}${r})*${wAddr(i)}` : null)).filter(Boolean);
        return parts.length ? parts.join("+") : "0";
      };
      const blank = `$B${r}=""`, here = "ROW()-ROW($A$4)";
      s2.getCell(r, cValue).value = { formula: `IF(${blank},"",ROUND(${sum("value")},2))` };
      s2.getCell(r, cEase).value = { formula: `IF(${blank},"",ROUND(${sum("ease")},2))` };
      s2.getCell(r, cMerit).value = { formula: `IF(${blank},"",ROUND($${col(cValue)}${r}+$${col(cEase)}${r},2))` };
      s2.getCell(r, cTotal).value = { formula: `IF(${blank},"",IFERROR(INDEX(Lift!${rng(liftT(PASSES))},${here}),""))` };
      s2.getCell(r, cLifted).value = { formula: `IF(${blank},"",IF($${col(cTotal)}${r}>$${col(cMerit)}${r},"lifted",""))` };
      s2.getCell(r, cRank).value = { formula: `IF(${blank},"",IFERROR(MATCH(${here},Ranking!${rng(PLACE)},0),""))` };
      const scored = `COUNT($${col(cScore)}${r}:$${col(cScore + nc - 1)}${r})`;
      s2.getCell(r, cFlag).value = { formula: `IF(${blank},"",IF(${here}>${ROWS},"${PAST}",IF(${scored}<${nc},"Score every criterion.",IF($${col(cRank)}${r}="","Its dependencies loop back on it.",IF($A${r}="","Give it an ID, so others can need it first.",IF(COUNTIF($A:$A,$A${r})>1,"Another item has this ID.",IF(AND($${col(cLifted)}${r}="lifted",$${col(cNote)}${r}=""),"Lifted with no note: say why.","")))))))` };
      [cValue, cEase, cMerit, cTotal].forEach((k) => { s2.getCell(r, k).numFmt = "0.00"; });
      s2.getCell(r, cFlag).font = { color: { argb: "FFB45309" } };
      s2.getCell(r, cTotal).font = { bold: true };
    }

    // ---------------------------------------------------------------- Lift
    const s3 = wb.addWorksheet("Lift", { properties: { tabColor: { argb: DIM } } });
    title(s3, "Lift: working space", "You can ignore this tab, but do not delete it or type in it. It only does the arithmetic of the lift: each column carries a total one more step up a chain of dependencies, and the ranking reads the last one.");
    s3.getCell("A2").font = { bold: true, color: { argb: "FFB45309" }, size: 10 };
    s3.getCell(H, 1).value = "ID"; head(s3.getCell(H, 1));
    for (let k = 0; k <= PASSES; k++) { const c = s3.getCell(H, liftT(k)); c.value = k === 0 ? "Merit" : "Pass " + k; head(c); }
    for (let k = 0; k < NEEDS; k++) { const c = s3.getCell(H, cEff + k); c.value = "Needs " + (k + 1); head(c); }
    s3.getCell(H, cV).value = "Size + risk"; head(s3.getCell(H, cV));
    s3.getCell(H, cKey).value = "Sort key"; head(s3.getCell(H, cKey));
    s3.getCell(H, cBV).value = "Value"; head(s3.getCell(H, cBV));
    s3.getCell(H, cEO).value = "Ease"; head(s3.getCell(H, cEO));
    for (let n = 1; n <= ROWS; n++) {
      const r = FIRST + n - 1;
      const blank = `${at(2, n)}=""`, here = (c) => `$${col(c)}${r}`;
      const sum = (half) => crit.map((c, i) => (c.half === half ? `N(${at(cScore + i, n)})*${wAddr(i)}` : null)).filter(Boolean).join("+") || "0";
      s3.getCell(r, 1).value = { formula: `IF(${blank},"",IF(${at(1, n)}="","Row "&(${HEAD}+${n}),${at(1, n)}&""))` };
      s3.getCell(r, cBV).value = { formula: `IF(${blank},"",ROUND(${sum("value")},2))` };
      s3.getCell(r, cEO).value = { formula: `IF(${blank},"",ROUND(${sum("ease")},2))` };
      s3.getCell(r, liftT(0)).value = { formula: `IF(${blank},"",ROUND(${here(cBV)}+${here(cEO)},2))` };
      for (let k = 1; k <= PASSES; k++) {
        const p = liftT(k - 1);
        // _xlfn. is how a workbook file names a function newer than Excel 2007; without it Excel shows #NAME?
        const deps = [0, 1, 2].map((j) => `_xlfn.MAXIFS(${rng(p)},${rng(cEff + j)},${n})`).join(",");
        s3.getCell(r, liftT(k)).value = { formula: `IF($A${r}="","",MAX(${col(p)}${r},${deps}))` };
      }
      for (let k = 0; k < NEEDS; k++) {
        const src = `${at(cNeed + k, n)}&""`;
        s3.getCell(r, cEff + k).value = { formula: `IF(OR($A${r}="",${src}=""),"",IFERROR(MATCH(${src},${rng(1)},0),""))` };
      }
      const sz = sizeIdx >= 0 ? `N(${at(cScore + sizeIdx, n)})` : "0";
      const rk = riskIdx >= 0 ? `N(${at(cScore + riskIdx, n)})` : "0";
      s3.getCell(r, cV).value = { formula: `IF($A${r}="","",${sz}+${rk})` };
      // total, then size plus risk, then the ID, so a full tie does not depend on the order of the rows
      s3.getCell(r, cKey).value = { formula: `IF($A${r}="","",ROUND(${here(liftT(PASSES))}*100,0)*1000000+${here(cV)}*100+99-COUNTIFS(${rng(1)},"<"&$A${r},${rng(1)},"?*")-${n}/1000)` };
    }
    s3.views = [{ state: "frozen", xSplit: 1, ySplit: H }];

    // ---------------------------------------------------------------- Ranking
    title(s4, "The ranking", "Computed from the Items sheet every time it changes. By total; within a tie, what is needed first, then the smaller and safer.");
    ["Rank", "ID", model.unit.charAt(0).toUpperCase() + model.unit.slice(1), "Value", "Ease", "Merit", "Total", "Lifted", "Needs first", "Why it is lifted", "Done when it can be seen at"].forEach((h, i) => { const c = s4.getCell(H, i + 1); c.value = h; head(c); });
    [7, 8, 40, 9, 9, 9, 9, 9, 12, 36, 32].forEach((w, i) => { s4.getColumn(i + 1).width = w; });
    s4.getCell(H, PLACE).value = "position"; s4.getColumn(PLACE).hidden = true;
    const past = `COUNTA(INDEX(Items!$B:$B,${HEAD}+${ROWS + 1}):INDEX(Items!$B:$B,${HEAD}+1000))`;
    const looped = `(SUMPRODUCT(--(Lift!${rng(1)}<>""))-COUNT(${rng(PLACE)}))`;
    s4.getCell("A3").value = { formula: `IF(${past}>0,${past}&" past the ${ROWS} this workbook ranks, so left out. Delete a row on the Items tab to bring one in.",IF(${looped}>0,${looped}&" left out: what they need first loops back on them. See the Check column on the Items tab.",""))` };
    s4.getCell("A3").font = { bold: true, color: { argb: "FFB45309" } };
    for (let n = 1; n <= ROWS; n++) {
      const r = FIRST + n - 1, who = `$${col(PLACE)}${r}`;
      s4.getCell(r, PLACE).value = { formula: `Order!$${col(2 + n)}$3` };
      const show = (f) => ({ formula: `IF(${who}="","",${f})` });
      const worked = (c) => show(`INDEX(Lift!${rng(c)},${who})`);
      s4.getCell(r, 1).value = show(n);
      s4.getCell(r, 2).value = worked(1);
      s4.getCell(r, 3).value = show(at(2, who));
      s4.getCell(r, 4).value = worked(cBV);
      s4.getCell(r, 5).value = worked(cEO);
      s4.getCell(r, 6).value = worked(liftT(0));
      s4.getCell(r, 7).value = worked(liftT(PASSES));
      s4.getCell(r, 8).value = show(`IF($G${r}>$F${r},"lifted","")`);
      s4.getCell(r, 9).value = show(`TRIM(${at(cNeed, who)}&" "&${at(cNeed + 1, who)}&" "&${at(cNeed + 2, who)})`);
      s4.getCell(r, 10).value = show(`${at(cNote, who)}&""`);
      s4.getCell(r, 11).value = show(`${at(cReach, who)}&""`);
      [4, 5, 6, 7].forEach((k) => { s4.getCell(r, k).numFmt = "0.00"; });
      s4.getCell(r, 7).font = { bold: true };
    }
    s4.views = [{ state: "frozen", ySplit: H }];

    // ---------------------------------------------------------------- Order
    // One column for each place in the ranking. A row may take a place only
    // when it has not been placed and everything it needs first has been.
    const s5 = wb.addWorksheet("Order", { properties: { tabColor: { argb: DIM } } });
    title(s5, "Order: working space", "You can ignore this tab, but do not delete it or type in it. It only works out the sequence: each column places the next row, the highest total among rows whose needs are already placed, and the ranking reads the row above.");
    s5.getCell("A2").font = { bold: true, color: { argb: "FFB45309" }, size: 10 };
    s5.getCell(3, 1).value = "Placed";
    s5.getCell(H, 1).value = "ID"; head(s5.getCell(H, 1));
    for (let n = 0; n < ROWS; n++) s5.getCell(FIRST + n, 1).value = { formula: `Lift!$A${FIRST + n}` };
    for (let k = 1; k <= ROWS; k++) {
      const c = 2 + k; // column B stays empty: "placed so far" starts from it
      const hc = s5.getCell(H, c); hc.value = "Place " + k; head(hc);
      const sofar = `$B$3:${col(c - 1)}$3`;
      for (let n = 0; n < ROWS; n++) {
        const r = FIRST + n;
        const ready = [0, 1, 2].map((j) => { const e = `Lift!$${col(cEff + j)}${r}`; return `OR(${e}="",COUNTIF(${sofar},${e})>0)`; }).join(",");
        s5.getCell(r, c).value = { formula: `IF(OR(Lift!$${col(cKey)}${r}="",COUNTIF(${sofar},${n + 1})>0),-1,IF(AND(${ready}),Lift!$${col(cKey)}${r},-1))` };
      }
      s5.getCell(3, c).value = { formula: `IF(MAX(${col(c)}${FIRST}:${col(c)}${LAST})<0,"",MATCH(MAX(${col(c)}${FIRST}:${col(c)}${LAST}),${col(c)}${FIRST}:${col(c)}${LAST},0))` };
    }
    s5.views = [{ state: "frozen", xSplit: 1, ySplit: H }];

    // ---------------------------------------------------------------- results stored in the file
    // A formula with no stored result shows as an empty cell wherever the file is looked at without
    // being recalculated: a preview, a phone, Excel's Protected View. So every formula above is also
    // worked out here and its result stored beside it. Excel recalculates on opening and replaces them.
    const r2 = (x) => Number(Math.round(x + "e2") + "e-2");
    const put = (ws, r, c, result) => { const cell = ws.getCell(r, c); cell.value = { formula: cell.value.formula, result }; };
    const less = (list) => (x) => list.filter((y) => y.named && y.id.localeCompare(x.id) < 0).length;
    const rows = [];
    for (let n = 0; n < ROWS; n++) {
      const it = (model.items || [])[n];
      if (!it) { rows.push({ id: "", named: false, needs: ["", "", ""] }); continue; }
      const sc = (c) => Number(it.scores && it.scores[c.key]) || 0;
      const part = (half) => r2(crit.reduce((a, c) => a + (c.half === half ? sc(c) * c.weight : 0), 0));
      const value = part("value"), ease = part("ease");
      // what it needs first, as positions, counted from 1
      rows.push({ id: it.id, named: true, value, ease, merit: r2(value + ease), needs: [0, 1, 2].map((k) => (it.needs && it.needs[k] && byId.has(it.needs[k]) ? byId.get(it.needs[k]) + 1 : "")),
        v: (sizeIdx >= 0 ? sc(crit[sizeIdx]) : 0) + (riskIdx >= 0 ? sc(crit[riskIdx]) : 0), scored: crit.filter((c) => sc(c)).length, note: it.note || "", reach: it.reach || "", name: it.name });
    }
    const passes = [rows.map((x) => (x.named ? x.merit : ""))];
    for (let k = 1; k <= PASSES; k++) {
      const prev = passes[k - 1];
      passes.push(rows.map((x, i) => (x.named ? Math.max(prev[i], 0, ...rows.map((y, j) => (y.named && y.needs.includes(i + 1) ? prev[j] : 0))) : "")));
    }
    rows.forEach((x, i) => { if (x.named) { x.total = passes[PASSES][i]; x.key = Math.round(x.total * 100) * 1000000 + x.v * 100 + 99 - less(rows)(x) - (i + 1) / 1000; } });
    const placed = [], orderCols = [];
    for (let k = 1; k <= ROWS; k++) {
      const colv = rows.map((x, i) => (!x.named || placed.includes(i + 1) ? -1 : x.needs.every((p) => p === "" || placed.includes(p)) ? x.key : -1));
      const top = Math.max(...colv);
      orderCols.push(colv);
      placed.push(top < 0 ? "" : colv.indexOf(top) + 1);
    }
    const vw = r2(crit.reduce((a, c) => a + (c.half === "value" ? c.weight : 0), 0)), ew = r2(crit.reduce((a, c) => a + (c.half === "ease" ? c.weight : 0), 0));
    put(s1, S, 3, vw); put(s1, S + 1, 3, ew); put(s1, S + 2, 3, r2(vw + ew));
    put(s1, S + 2, 4, r2(vw + ew) === 1 ? "The weights sum to 1.00." : "The weights must sum to 1.00. Change them until they do.");
    rows.forEach((x, n) => {
      const r = FIRST + n, place = x.named ? placed.indexOf(n + 1) : -1;
      const lifted = x.named && x.total > x.merit ? "lifted" : "";
      const rank = x.named && place >= 0 ? place + 1 : "";
      put(s2, r, cValue, x.named ? x.value : ""); put(s2, r, cEase, x.named ? x.ease : ""); put(s2, r, cMerit, x.named ? x.merit : "");
      put(s2, r, cTotal, x.named ? x.total : ""); put(s2, r, cLifted, lifted); put(s2, r, cRank, rank);
      put(s2, r, cFlag, !x.named ? "" : x.scored < nc ? "Score every criterion." : rank === "" ? "Its dependencies loop back on it." : lifted && !x.note ? "Lifted with no note: say why." : "");
      put(s3, r, 1, x.id);
      for (let k = 0; k <= PASSES; k++) put(s3, r, liftT(k), passes[k][n]);
      for (let k = 0; k < NEEDS; k++) put(s3, r, cEff + k, x.needs[k] || "");
      put(s3, r, cV, x.named ? x.v : ""); put(s3, r, cKey, x.named ? x.key : "");
      put(s3, r, cBV, x.named ? x.value : ""); put(s3, r, cEO, x.named ? x.ease : "");
      put(s5, r, 1, x.id);
      for (let k = 1; k <= ROWS; k++) put(s5, r, 2 + k, orderCols[k - 1][n]);
      // the ranking's row n is whatever was placed n-th
      const y = placed[n] ? rows[placed[n] - 1] : null;
      put(s4, r, PLACE, placed[n]);
      put(s4, r, 1, y ? n + 1 : ""); put(s4, r, 2, y ? y.id : ""); put(s4, r, 3, y ? y.name : "");
      put(s4, r, 4, y ? y.value : ""); put(s4, r, 5, y ? y.ease : ""); put(s4, r, 6, y ? y.merit : ""); put(s4, r, 7, y ? y.total : "");
      put(s4, r, 8, y && y.total > y.merit ? "lifted" : ""); put(s4, r, 9, y ? y.needs.filter(Boolean).map((p) => rows[p - 1].id).join(" ") : "");
      put(s4, r, 10, y ? y.note : ""); put(s4, r, 11, y ? y.reach : "");
    });
    for (let k = 1; k <= ROWS; k++) put(s5, 3, 2 + k, placed[k - 1]);
    const out = rows.filter((x) => x.named).length - placed.filter(Boolean).length;
    s4.getCell("A3").value = { formula: s4.getCell("A3").value.formula, result: out ? out + " left out: what they need first loops back on them. See the Check column on the Items tab." : "" };

    wb.views = [{ activeTab: 0 }];
    return wb;
  }

  // The workbook's own arithmetic, in plain code, for the page's tests: the
  // same passes, sort key and one-at-a-time placing the formulas above use.
  function emulate(members, edges) {
    const ids = members.map((m) => m.id);
    const round2 = (n) => Math.round(n * 100) / 100;
    const prereqs = new Map(ids.map((id) => [id, edges.filter((e) => e.dependent === id).map((e) => e.prerequisite)]));
    let T = new Map(members.map((m) => [m.id, round2(m.merit)]));
    for (let k = 0; k < PASSES; k++) {
      const next = new Map();
      for (const id of ids) {
        let best = T.get(id);
        for (const other of ids) if (prereqs.get(other).includes(id)) best = Math.max(best, T.get(other));
        next.set(id, best);
      }
      T = next;
    }
    const key = new Map(members.map((m, i) => [m.id, Math.round(T.get(m.id) * 100) * 1000000 + m.v * 100 + 99 - ids.filter((o) => o.localeCompare(m.id) < 0).length - (i + 1) / 1000]));
    const placed = [];
    for (let k = 0; k < ids.length; k++) {
      let best = null;
      for (const id of ids) {
        if (placed.includes(id)) continue;
        if (!prereqs.get(id).every((p) => !ids.includes(p) || placed.includes(p))) continue;
        if (best === null || key.get(id) > key.get(best)) best = id;
      }
      if (best === null) break; // a loop: the rest cannot be placed
      placed.push(best);
    }
    const byId = new Map(members.map((m) => [m.id, m]));
    return placed.map((id, i) => ({ rank: i + 1, id, merit: round2(byId.get(id).merit), total: T.get(id), key: key.get(id) }));
  }

  return { build, emulate, ROWS, NEEDS, PASSES };
});
