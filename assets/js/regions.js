/* regions.js: Iowa substate region map and dot plot, data gaps, recovery benchmark. */
(async () => {
  const { load, $, esc, pct, ci, scale, niceMax, ticks, rampColor, inkOn, RAMP, qs, setQs, measureOptions } = RDC;
  const [ms, regions, geo, rec, meta] = await Promise.all([load("measures.json"), load("regions.json"),
    load("iowa_regions.geojson"), load("recovery.json"), load("meta.json")]);
  const M = Object.fromEntries(ms.map((m) => [m.id, m]));
  let mid = regions[qs().get("m")] ? qs().get("m") : "D1";
  $("#m").innerHTML = measureOptions(ms, mid, (m) => m.has_region);

  // simple equirectangular projection, scaled by cos(latitude) for Iowa
  const W = 520, H = 330, P = 8;
  const pts = geo.features.flatMap((f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).flat(1).flat(1));
  const k = Math.cos((42 * Math.PI) / 180);
  const xs = pts.map((p) => p[0] * k), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const s = Math.min((W - 2 * P) / (x1 - x0), (H - 2 * P) / (y1 - y0));
  const proj = ([lon, lat]) => [P + (lon * k - x0) * s, P + (y1 - lat) * s];
  const pathOf = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates)
    .map((poly) => poly.map((ring) => "M" + ring.map((c) => proj(c).map((v) => v.toFixed(1)).join(",")).join("L") + "Z").join("")).join("");
  const centroid = (g) => {
    const ring = (g.type === "Polygon" ? g.coordinates : g.coordinates.sort((a, b) => b[0].length - a[0].length)[0])[0];
    const p = ring.map(proj);
    return [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
  };
  const H2 = Math.ceil((y1 - y0) * s + 2 * P);

  function render() {
    const m = M[mid], d = regions[mid];
    setQs({ m: mid });
    const rows = d.rows, ia = rows.find((r) => r.region === "Iowa"), regs = rows.filter((r) => r.region !== "Iowa");
    const lo = Math.min(...regs.map((r) => r.est)), hi = Math.max(...regs.map((r) => r.est));
    const ages = (d.title.match(/Aged [^;]+?(?=;|,)/) || [""])[0].replace("Aged", "ages").toLowerCase();
    $("#maptitle").textContent = `${m.label}, ${ages}`;
    const tip = (r) => `<b>${esc(r.region)}</b><br>${pct(r.est)} <span class="tm">(${ci(r.lo, r.hi)})</span><br><span class="tm">Iowa ${pct(ia.est)}</span>`;
    $("#map").innerHTML = `<svg viewBox="0 0 ${W} ${H2}" role="img" aria-label="Map of Iowa regions">` + geo.features.map((f) => {
      const r = rows.find((q) => q.region === f.properties.region);
      const fill = rampColor(r?.est, lo, hi), [cx, cy] = centroid(f.geometry);
      return `<g class="hit" data-tip="${esc(tip(r))}"><path d="${pathOf(f.geometry)}" fill="${fill}" stroke="#fff" stroke-width="2"/>` +
        `<text x="${cx}" y="${cy - 2}" text-anchor="middle" style="fill:${inkOn(fill)};font-weight:600;font-size:12px;pointer-events:none">${f.properties.region.replace("Region ", "R")}</text>` +
        `<text x="${cx}" y="${cy + 13}" text-anchor="middle" style="fill:${inkOn(fill)};font-size:11px;pointer-events:none">${r.est.toFixed(1)}%</text></g>`;
    }).join("") + "</svg>";
    const step = (hi - lo) / RAMP.length;
    $("#maplegend").innerHTML = `<span class="tech">Six equal bins across the regions:</span>` + RAMP.map((c, i) => `<span><i class="dot" style="background:${c};border-radius:3px;width:14px;height:14px;${i === 0 ? "outline:1px solid #cfd6df" : ""}"></i>${(lo + i * step).toFixed(1)}</span>`).join("");

    // dot plot
    const DW = 500, L = 86, R = 16, RH = 34, T = 24;
    const all = [ia, ...regs];
    const max = niceMax(Math.max(...all.map((r) => r.hi)) * 1.02);
    const x = scale(0, max, L, DW - R), DH = T + all.length * RH;
    let svg = ticks(max, 4).map((t) => `<line x1="${x(t)}" x2="${x(t)}" y1="${T - 6}" y2="${DH}" stroke="#e3e7ed"/><text x="${x(t)}" y="${T - 10}" text-anchor="middle">${t}%</text>`).join("");
    svg += `<rect x="${x(ia.lo)}" y="${T - 4}" width="${x(ia.hi) - x(ia.lo)}" height="${DH - T + 4}" fill="#e7f5ed" opacity=".7"/>`;
    all.forEach((r, i) => {
      const y = T + i * RH + RH / 2, home = r.region === "Iowa";
      svg += `<g class="hit" data-tip="${esc(tip(r))}"><rect x="0" y="${y - RH / 2}" width="${DW}" height="${RH}" fill="transparent"/>
        <text x="${L - 10}" y="${y + 4}" text-anchor="end" style="${home ? "fill:#1b1f24;font-weight:700" : ""}">${home ? "Iowa" : r.region}</text>
        <line x1="${x(r.lo)}" x2="${x(r.hi)}" y1="${y}" y2="${y}" stroke="${home ? "#4caf7a" : "#93afcf"}" stroke-width="6" stroke-linecap="round" opacity="${home ? 1 : 0.7}"/>
        <circle cx="${x(r.est)}" cy="${y}" r="6" fill="${home ? "#2e7d57" : "#3d5a80"}" stroke="#fff" stroke-width="2"/>
        <text x="${x(r.hi) + 8}" y="${y + 4}" class="lbl">${r.est.toFixed(1)}</text></g>`;
    });
    $("#dots").innerHTML = `<svg viewBox="0 0 ${DW} ${DH}" role="img" aria-label="Region estimates">${svg}</svg>`;
    $("#differ").innerHTML = m.regions_differ === "yes"
      ? `<b>At least one region differs</b> from another region or from Iowa on this measure (SAMHSA pairwise tests, p &lt; .05). <span class="tech">${esc(d.title)}</span>`
      : `<b>No region is distinguishable</b> from the others or from Iowa on this measure. The green band is Iowa's interval. <span class="tech">${esc(d.title)}</span>`;
  }
  $("#m").addEventListener("change", (e) => { mid = e.target.value; render(); });
  render();

  const gaps = [
    ["Recovery itself", "No SAE table covers recovery. Iowa's estimate needed a custom DAS run on the restricted file, and about 1 in 10 answers are coded blank.", "Recurring Iowa recovery survey module; DAS runs each release"],
    ["Recovery capital", "Nothing on housing, employment, peer support, mutual aid, or quality of life.", "Recovery housing registry, peer-support and RCO program data"],
    ["Medications and overdose", "No medications for opioid use disorder, no harm reduction, no overdose. Opioid measures exclude illicit fentanyl.", "PDMP and MOUD data, naloxone distribution, vital statistics"],
    ["Treatment over time", "Treatment measures are 2024 only, with no trend and nothing below the state.", "TEDS admissions and discharges, Iowa licensed-program data"],
    ["Local detail", "Regions are too coarse and too similar to guide local planning; counties are not available.", "County-level administrative data, model-based local estimates"],
    ["People the survey misses", "No one in jails, prisons, or residential treatment, and no one experiencing homelessness outside shelters.", "Corrections and reentry data, HMIS homelessness data"]
  ];
  $("#gaplist").innerHTML = gaps.map(([h, p, f]) => `<div class="gap"><h3>${h}</h3><p>${p}</p><span class="fill">→ ${f}</span></div>`).join("");

  // recovery benchmark: horizontal bars by urbanicity, Iowa marked
  const b = rec.benchmark, iaR = rec.das.find((d) => d.geo === "Iowa" && d.measure === "in_recovery");
  const BW = 640, BL = 190, BR = 50, BH = 28, BT = 6;
  const bx = scale(0, 100, BL, BW - BR), BHt = BT + (b.length + 1) * BH;
  let bs = "";
  [...b, { group: "Iowa (DAS, 2023–24)", pct: iaR.pct, iowa: true }].forEach((r, i) => {
    const y = BT + i * BH;
    bs += `<g class="hit" data-tip="<b>${esc(r.group)}</b><br>${pct(r.pct)}${r.iowa ? ` <span class='tm'>(${ci(iaR.lo, iaR.hi)})</span>` : ""}">
      <text x="${BL - 10}" y="${y + 17}" text-anchor="end" style="${r.iowa ? "fill:#1b1f24;font-weight:700" : ""}">${esc(r.group)}</text>
      <rect x="${BL}" y="${y + 5}" width="${bx(r.pct) - BL}" height="${BH - 10}" rx="4" fill="${r.iowa ? "#4caf7a" : r.group === "Total U.S." ? "#9aa5b1" : "#93afcf"}"/>
      <text x="${bx(r.pct) + 6}" y="${y + 17}" class="lbl">${pct(r.pct)}</text></g>`;
  });
  $("#bench").innerHTML = `<svg viewBox="0 0 ${BW} ${BHt}" role="img" aria-label="Recovery by urbanicity">${bs}</svg>`;
  $("#cap").innerHTML = `<b>Sources:</b> ${esc(meta.sources.substate)}; ${esc(meta.sources.recovery)}.`;
})();
