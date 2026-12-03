/* trends.js: small multiples of Iowa vs U.S., one panel per measure, broken at series changes. */
(async () => {
  const { load, $, esc, pct, ci, scale, niceMax, ticks } = RDC;
  const [tr, meta] = await Promise.all([load("trends.json"), load("meta.json")]);
  const order = ["Substance use disorder (12+)", "Alcohol use, past month (12+)", "Binge drinking, past month (12+)",
    "Marijuana use, past month (12+)", "Cigarette use, past month (12+)", "Any mental illness (adults)",
    "Serious mental illness (adults)", "Major depression (adults)", "Suicidal thoughts (adults)"];
  const segNote = { 1: "1999–2019 series", 2: "1999–2019 series, revised definition", 3: "2021–2024 series" };

  const W = 340, H = 190, L = 34, R = 10, T = 12, B = 22;
  const x = scale(2002.5, 2024.5, L, W - R);

  const panel = (name) => {
    const d = tr[name]; if (!d) return "";
    const ia = d.Iowa, us = d["Total U.S."] || [];
    const all = [...ia, ...us];
    const max = niceMax(Math.max(...all.map((r) => r.hi ?? r.est)) * 1.05);
    const y = scale(0, max, H - B, T);
    const segs = (rows) => Object.values(rows.reduce((a, r) => ((a[r.seg] ||= []).push(r), a), {}));
    let s = ticks(max, 4).map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="#e3e7ed"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join("");
    s += `<rect x="${x(2019.5)}" y="${T}" width="${x(2021.5) - x(2019.5)}" height="${H - B - T}" fill="#f4f6f9"/>`;
    [2005, 2010, 2015, 2020, 2024].forEach((yr) => (s += `<text x="${x(yr)}" y="${H - 6}" text-anchor="middle">${yr}</text>`));
    segs(ia).forEach((g) => {
      if (g[0].lo != null) s += `<path d="M${g.map((r) => `${x(r.year)},${y(r.hi)}`).join("L")}L${g.slice().reverse().map((r) => `${x(r.year)},${y(r.lo)}`).join("L")}Z" fill="#e8eef5"/>`;
    });
    segs(us).forEach((g) => (s += `<path d="M${g.map((r) => `${x(r.year)},${y(r.est)}`).join("L")}" fill="none" stroke="#9aa5b1" stroke-width="2" stroke-linejoin="round"/>`));
    segs(ia).forEach((g) => {
      s += `<path d="M${g.map((r) => `${x(r.year)},${y(r.est)}`).join("L")}" fill="none" stroke="#3d5a80" stroke-width="2.25" stroke-linejoin="round"/>`;
      if (g.length === 1 || g === segs(ia).at(-1)) { const r = g.at(-1); s += `<circle cx="${x(r.year)}" cy="${y(r.est)}" r="3.5" fill="#3d5a80" stroke="#fff" stroke-width="1.5"/>`; }
    });
    // hover columns, one per year
    const years = [...new Set(ia.map((r) => r.year))];
    s += years.map((yr, i) => {
      const a = ia.find((r) => r.year === yr), u = us.find((r) => r.year === yr);
      const x0 = i ? (x(years[i - 1]) + x(yr)) / 2 : x(yr) - 8, x1 = i < years.length - 1 ? (x(yr) + x(years[i + 1])) / 2 : x(yr) + 8;
      const tip = `<b>${esc(a.years)}</b><br>Iowa ${pct(a.est)} <span class="tm">(${ci(a.lo, a.hi)})</span><br>U.S. ${u ? pct(u.est) : "–"}<br><span class="tm">${segNote[a.seg]}</span>`;
      return `<rect class="hit" data-tip="${esc(tip)}" x="${x0}" y="${T}" width="${x1 - x0}" height="${H - B - T}" fill="transparent"/>`;
    }).join("");

    const first = ia.find((r) => r.seg === 3), last = ia.at(-1), lastUS = us.at(-1);
    const sub = `Latest ${esc(last.years)}: Iowa <b>${pct(last.est)}</b>, U.S. ${lastUS ? pct(lastUS.est) : "–"}`;
    return `<div class="mult"><h3>${esc(name)}</h3><p class="sub">${sub}</p>` +
      `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)} trend, Iowa and U.S.">${s}</svg></div>` +
      `<p class="cap tech">Since ${esc(first?.years || "")}: ${first ? `${(last.est - first.est >= 0 ? "+" : "")}${(last.est - first.est).toFixed(1)} points` : "–"} (not tested). Segments: ${[...new Set(ia.map((r) => segNote[r.seg]))].join("; ")}.</p></div>`;
  };

  $("#mult").innerHTML = order.map(panel).join("");
  $("#cap").innerHTML = `<b>Source:</b> ${esc(meta.sources.trend)}. Trend data prepared by <code>stata/trend/iowa_trends.do</code>. Changes over time are shown, not tested; see SAMHSA's change tables for tested comparisons.`;
})();
