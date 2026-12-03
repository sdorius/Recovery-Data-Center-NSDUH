/* states.js: tile-grid map and ranked interval plot for any state measure and age. */
(async () => {
  const { load, $, esc, pct, ci, people, pval, ageShort, ageLab, scale, niceMax, ticks, rampColor, inkOn, RAMP, qs, setQs, measureOptions } = RDC;
  const [ms, states, meta] = await Promise.all([load("measures.json"), load("states.json"), load("meta.json")]);
  const M = Object.fromEntries(ms.map((m) => [m.id, m]));

  // Square tile grid: [abbr, col, row]
  const GRID = {
    Alaska: ["AK", 0, 0], Maine: ["ME", 11, 0], Vermont: ["VT", 10, 1], "New Hampshire": ["NH", 11, 1],
    Washington: ["WA", 1, 2], Idaho: ["ID", 2, 2], Montana: ["MT", 3, 2], "North Dakota": ["ND", 4, 2], Minnesota: ["MN", 5, 2],
    Illinois: ["IL", 6, 2], Wisconsin: ["WI", 7, 2], Michigan: ["MI", 8, 2], "New York": ["NY", 9, 2], "Rhode Island": ["RI", 10, 2], Massachusetts: ["MA", 11, 2],
    Oregon: ["OR", 1, 3], Nevada: ["NV", 2, 3], Wyoming: ["WY", 3, 3], "South Dakota": ["SD", 4, 3], Iowa: ["IA", 5, 3], Indiana: ["IN", 6, 3],
    Ohio: ["OH", 7, 3], Pennsylvania: ["PA", 8, 3], "New Jersey": ["NJ", 9, 3], Connecticut: ["CT", 10, 3],
    California: ["CA", 1, 4], Utah: ["UT", 2, 4], Colorado: ["CO", 3, 4], Nebraska: ["NE", 4, 4], Missouri: ["MO", 5, 4], Kentucky: ["KY", 6, 4],
    "West Virginia": ["WV", 7, 4], Virginia: ["VA", 8, 4], Maryland: ["MD", 9, 4], Delaware: ["DE", 10, 4],
    Arizona: ["AZ", 2, 5], "New Mexico": ["NM", 3, 5], Kansas: ["KS", 4, 5], Arkansas: ["AR", 5, 5], Tennessee: ["TN", 6, 5],
    "North Carolina": ["NC", 7, 5], "South Carolina": ["SC", 8, 5], "District of Columbia": ["DC", 9, 5],
    Oklahoma: ["OK", 4, 6], Louisiana: ["LA", 5, 6], Mississippi: ["MS", 6, 6], Alabama: ["AL", 7, 6], Georgia: ["GA", 8, 6],
    Hawaii: ["HI", 0, 7], Texas: ["TX", 4, 7], Florida: ["FL", 9, 7]
  };

  const q = qs();
  let mid = M[q.get("m")]?.has_state ? q.get("m") : "D1";
  let age = q.get("a");
  $("#m").innerHTML = measureOptions(ms, mid, (m) => m.has_state);

  const tipFor = (r, m, a, ia) => `<b>${esc(r.geo)}</b><br>${pct(r.est)} <span class="tm">(${ci(r.lo, r.hi)})</span>` +
    `${r.n_k != null ? `<br><span class="tm">about ${people(r.n_k)} people</span>` : ""}` +
    (r.geo === "Iowa" ? "" : `<br>${r.p == null ? "" : r.p < meta.alpha ? (r.est > ia.est ? "Higher than Iowa" : "Lower than Iowa") : "Similar to Iowa"} <span class="tm">${pval(r.p)}</span>`);

  function render() {
    const m = M[mid];
    if (!m.ages.includes(age)) age = m.age;
    $("#a").innerHTML = m.ages.map((x) => `<option value="${x}"${x === age ? " selected" : ""}>${ageLab[x]}</option>`).join("");
    setQs({ m: mid, a: age });
    const rows = states[mid][age];
    const st = rows.filter((r) => r.type === "state");
    const ia = rows.find((r) => r.geo === "Iowa"), us = rows.find((r) => r.geo === "Total U.S."), mw = rows.find((r) => r.geo === "Midwest");
    const rk = st.findIndex((r) => r.geo === "Iowa") + 1;
    const nHi = st.filter((r) => r.geo !== "Iowa" && r.p < meta.alpha && r.est > ia.est).length;
    const nLo = st.filter((r) => r.geo !== "Iowa" && r.p < meta.alpha && r.est < ia.est).length;
    const vs = us.p == null ? "not tested" : us.p >= meta.alpha ? "similar" : ia.est > us.est ? "higher" : "lower";

    $("#title").textContent = `${m.label}: where Iowa stands`;
    $("#stats").innerHTML =
      `<div><small>Iowa, ages ${ageShort[age]}</small><span class="big-stat">${pct(ia.est)}</span><small class="tech">${ci(ia.lo, ia.hi)}</small></div>` +
      `<div><small>United States</small><span class="big-stat" style="color:#5a6573">${pct(us.est)}</span><small class="tech">${pval(us.p)}</small></div>` +
      `<div><small>Midwest</small><span class="big-stat" style="color:#5a6573">${pct(mw.est)}</span></div>` +
      `<div><small>Iowa's rank (1 = highest)</small><span class="big-stat">${rk} <span style="font-size:16px;color:#5a6573">of ${st.length}</span></span></div>` +
      `<div style="align-self:center;max-width:360px"><p class="plain" style="font-size:14px">${RDC.badge(vs)}<br>Only <b>${nHi}</b> states are clearly higher and <b>${nLo}</b> clearly lower than Iowa. The rest could be the same.</p>` +
      `<p class="tech" style="font-size:13px">${RDC.badge(vs)} ${nHi} states higher, ${nLo} lower than Iowa (p &lt; .05); ${st.length - 1 - nHi - nLo} not distinguishable. ${esc(m.years)}, Table ${m.table}. ${esc(m.note)}</p></div>`;

    // map
    const lo = Math.min(...st.map((r) => r.est)), hi = Math.max(...st.map((r) => r.est));
    const S = 46, G = 4;
    const cells = st.map((r) => {
      const g = GRID[r.geo]; if (!g) return "";
      const fill = rampColor(r.est, lo, hi), x = g[1] * (S + G), y = g[2] * (S + G), home = r.geo === "Iowa";
      return `<g class="hit" data-tip="${esc(tipFor(r, m, age, ia))}">
        <rect x="${x}" y="${y}" width="${S}" height="${S}" rx="6" fill="${fill}" ${home ? 'stroke="#4caf7a" stroke-width="4"' : ""}/>
        <text x="${x + S / 2}" y="${y + 20}" text-anchor="middle" style="fill:${inkOn(fill)};font-weight:600;font-size:15px">${g[0]}</text>
        <text x="${x + S / 2}" y="${y + 37}" text-anchor="middle" style="fill:${inkOn(fill)};font-size:13px">${r.est.toFixed(1)}</text></g>`;
    }).join("");
    $("#map").innerHTML = `<svg viewBox="-4 -4 ${12 * (S + G) + 4} ${8 * (S + G) + 4}" role="img" aria-label="Tile map of states">${cells}</svg>`;
    const step = (hi - lo) / RAMP.length;
    $("#maplegend").innerHTML = RAMP.map((c, i) => `<span><i class="dot" style="background:${c};border-radius:3px;width:14px;height:14px;${i === 0 ? "outline:1px solid #cfd6df" : ""}"></i>${(lo + i * step).toFixed(1)}–${(lo + (i + 1) * step).toFixed(1)}%</span>`).join("") +
      `<span><i class="dot" style="border:3px solid #4caf7a;border-radius:3px;width:14px;height:14px"></i>Iowa</span>`;

    // ranked interval plot
    // draw at the container's own width so text stays at its CSS size
    const W = Math.max(380, $("#rank").clientWidth || 520), L = 140, R = 14, RH = 17, T = 22;
    const max = niceMax(Math.max(...st.map((r) => r.hi), us.est) * 1.02);
    const x = scale(0, max, L, W - R);
    const H = T + st.length * RH + 6;
    const tk = ticks(max, 4);
    let svg = tk.map((t) => `<line x1="${x(t)}" x2="${x(t)}" y1="${T - 6}" y2="${H}" stroke="#e3e7ed"/><text x="${x(t)}" y="${T - 10}" text-anchor="middle">${t}%</text>`).join("");
    svg += `<line x1="${x(us.est)}" x2="${x(us.est)}" y1="${T - 4}" y2="${H}" stroke="#7d8996" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    st.forEach((r, i) => {
      const y = T + i * RH + RH / 2, home = r.geo === "Iowa";
      const diff = !home && r.p != null && r.p < meta.alpha;
      if (home) svg += `<rect x="0" y="${y - RH / 2}" width="${W}" height="${RH}" fill="#e7f5ed" rx="3"/>`;
      svg += `<g class="hit" data-tip="${esc(tipFor(r, m, age, ia))}"><rect x="0" y="${y - RH / 2}" width="${W}" height="${RH}" fill="transparent"/>
        <text x="${L - 8}" y="${y + 4}" text-anchor="end" style="${home ? "fill:#1b1f24;font-weight:700" : ""}">${esc(r.geo)}</text>
        <line x1="${x(r.lo)}" x2="${x(r.hi)}" y1="${y}" y2="${y}" stroke="${home ? "#4caf7a" : "#c3ccd6"}" stroke-width="2" stroke-linecap="round"/>
        <circle cx="${x(r.est)}" cy="${y}" r="${home ? 5.5 : 4.5}" fill="${home ? "#4caf7a" : diff ? "#3d5a80" : "#fff"}" stroke="${home ? "#fff" : diff ? "#fff" : "#93afcf"}" stroke-width="${home || diff ? 1.5 : 2}"/></g>`;
    });
    svg += `<text x="${x(us.est) + 4}" y="${H - 2}" style="fill:#5a6573">U.S. ${pct(us.est)}</text>`;
    $("#rank").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="States ranked by estimate">${svg}</svg>`;

    $("#table").innerHTML = `<table class="tbl"><thead><tr><th>Area</th><th class="n">Estimate</th><th class="n">95% interval</th><th class="n">People (thousands)</th><th class="n">p vs Iowa</th></tr></thead><tbody>` +
      rows.map((r) => `<tr class="${r.geo === "Iowa" ? "home" : ""}"><td>${esc(r.geo)}</td><td class="n">${pct(r.est)}</td><td class="n">${ci(r.lo, r.hi)}</td><td class="n">${r.n_k ?? "–"}</td><td class="n">${r.p == null ? "–" : r.p.toFixed(3)}</td></tr>`).join("") + "</tbody></table>";
    $("#cap").innerHTML = `<b>Source:</b> ${esc(meta.sources.state)}. Table ${m.table}, ${esc(m.years)}. U.S. is a design-based direct estimate; states are model-based.`;
  }

  $("#m").addEventListener("change", (e) => { mid = e.target.value; age = M[mid].age; render(); });
  $("#a").addEventListener("change", (e) => { age = e.target.value; render(); });
  let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(render, 150); });
  render();
})();
