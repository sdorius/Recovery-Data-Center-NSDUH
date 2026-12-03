/* continuum.js: every measure as a dot-and-interval row, grouped by continuum stage. */
(async () => {
  const { load, $, $$, esc, pct, ci, people, pval, badge, ageShort, ageLab, niceMax, scale } = RDC;
  const [ms, states, rec, meta] = await Promise.all([
    load("measures.json"), load("states.json"), load("recovery.json"), load("meta.json")]);
  const anchors = { "Clinical need": "clinical", "Access to care": "access", Recovery: "recovery" };
  const plainStage = {
    "Prevention context": "Do people see harm in using?",
    "Use and risk exposure": "How many people use, by substance?",
    "Clinical need": "How many meet criteria for a use disorder?",
    "Co-occurring need": "How often does mental illness come with it?",
    "Acute risk": "Suicidal thoughts and behavior",
    "Access to care": "Who needs treatment, and who gets it?",
    Recovery: "Who considers themselves in recovery?"
  };
  let AGE = "head";

  const rowFor = (m) => {
    const age = AGE === "head" ? m.age : AGE;
    const rows = m.has_state ? states[m.id]?.[age] : null;
    const link = m.has_state ? `<a class="more" href="states.html#m=${m.id}&a=${age}">Compare states →</a>`
                             : m.has_region ? `<a class="more" href="regions.html#m=${m.id}">Regions →</a>` : "";
    const lab = `<div class="lab">${esc(m.label)}<small>${esc(m.period)} · ages ${ageShort[age] || esc(m.population)}${m.note ? ` · <span class="tech">${esc(m.note)}</span>` : ""}</small></div>`;

    // Recovery measures come from DAS, not the SAE tables
    if (m.stage === "Recovery") {
      const key = m.id === "R1" ? "in_recovery" : m.id === "R2" ? "ever_problem" : null;
      const ia = rec.das.find((d) => d.geo === "Iowa" && d.measure === key);
      const us = rec.das.find((d) => d.geo === "Total U.S." && d.measure === key);
      if (!ia) return `<div class="mrow">${lab}<div class="cap">Iowa not yet run in DAS. National estimate 66.4% (PSR 9).</div><div></div><span class="badge nt">Pending</span></div>`;
      return `<div class="mrow">${lab}${bar(ia.pct, ia.lo, ia.hi, us.pct, m, "18+", "DAS 2023–24")}` +
        `<div class="val">${pct(ia.pct)}<small class="tech">${ci(ia.lo, ia.hi)}</small><small class="plain">U.S. ${pct(us.pct)}</small></div>` +
        `<span class="b"><span class="badge similar" data-tip="DAS gives standard errors, not a published test; the intervals overlap.">Similar (CI)</span></span></div>`;
    }
    if (!rows) {
      const why = !m.has_state ? "State estimate sits in a combined SAMHSA table; substate estimates on Regions."
                               : `Not published for ages ${ageShort[age]}.`;
      return `<div class="mrow" style="opacity:.6">${lab}<div class="cap">${why}</div><div>${link}</div><div></div></div>`;
    }
    const ia = rows.find((r) => r.geo === "Iowa"), us = rows.find((r) => r.geo === "Total U.S.");
    const vs = us.p == null ? "not tested" : us.p >= meta.alpha ? "similar" : ia.est > us.est ? "higher" : "lower";
    return `<div class="mrow">${lab}${bar(ia.est, ia.lo, ia.hi, us.est, m, ageShort[age], m.years, ia.n_k, us.p)}` +
      `<div class="val">${pct(ia.est)}<small class="tech">${ci(ia.lo, ia.hi)}</small><small class="plain">U.S. ${pct(us.est)}</small></div>` +
      `<span class="b">${badge(vs)}${link}</span></div>`;
  };

  function bar(v, lo, hi, us, m, age, years, nk, p) {
    // HTML, not a stretched SVG, so the dot stays round at any row width
    const max = niceMax(Math.max(hi ?? v, us) * 1.08);
    const x = scale(0, max, 0, 100);
    const tip = `<b>${esc(m.label)}</b><br>Iowa ${pct(v)} <span class="tm">(${ci(lo, hi)})</span>` +
      `${nk != null ? `<br><span class="tm">about ${people(nk)} people</span>` : ""}<br>U.S. ${pct(us)}` +
      `${p !== undefined ? `<br><span class="tm">${pval(p)} · ages ${age} · ${years}</span>` : ""}`;
    return `<div class="dotci hit" data-tip="${esc(tip)}" role="img" aria-label="Iowa ${pct(v)}, U.S. ${pct(us)}">
      <span class="axis"></span><span class="mx">${max}%</span>
      ${lo != null ? `<span class="iv" style="left:${x(lo)}%;width:${x(hi) - x(lo)}%"></span>` : ""}
      <span class="us" style="left:${x(us)}%"></span>
      <span class="ia" style="left:${x(v)}%"></span>
    </div>`;
  }

  const render = () => {
    const byStage = {};
    ms.forEach((m) => (byStage[m.stage] ||= []).push(m));
    $("#stages").innerHTML = meta.stages.filter((s) => byStage[s]).map((s) => {
      const list = byStage[s];
      const diff = list.filter((m) => m.vs_us === "higher" || m.vs_us === "lower").length;
      return `<section class="stage" id="${anchors[s] || ""}"><div class="stage-h"><h2>${esc(s)}</h2>` +
        `<span class="plain">${plainStage[s]}</span><span class="tech">${list.length} measures · ${diff} differ from U.S. at headline age</span></div>` +
        list.map(rowFor).join("") + `</section>`;
    }).join("");
  };

  $("#ages").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    AGE = b.dataset.age;
    $$("#ages button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    render();
  });
  render();
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  $("#cap").innerHTML = `<b>Sources:</b> ${esc(meta.sources.state)}; ${esc(meta.sources.recovery)}. Treatment measures are 2024 only.`;
})();
