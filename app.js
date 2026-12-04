(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const root = $("#app");
  let D;
  let page = "overview";
  let technical = false;
  const currentParams = () => new URLSearchParams(location.hash.split("?")[1] || "");
  function setParams(updates) {
    const params = currentParams();
    Object.entries(updates).forEach(([key, value]) => params.set(key, value));
    history.replaceState(null, "", `#${page}?${params}`);
  }
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
  const pct = (n, digits=1) => n == null || Number.isNaN(+n) ? "—" : `${(+n).toFixed(digits)}%`;
  const roundPeople = (thousands) => {
    if (thousands == null) return "";
    const n = +thousands * 1000;
    if (n >= 1000000) return `about ${(n/1000000).toFixed(1)} million people`;
    return `about ${(Math.round(n/5000)*5000).toLocaleString()} people`;
  };
  const titleCase = s => String(s || "").replace(/^./, x => x.toUpperCase());
  function bestRow(outcome, age, geography) {
    const periods = ["2023-2024","2024"];
    for (const period of periods) {
      const row = D.state.rows.find(r => r.outcome === outcome && r.age === +age && r.period === period && r.area === 2 && r.state === geography);
      if (row) return row;
    }
    return null;
  }
  function pageHeader(kicker, title, description) {
    return `<div class="section-head"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(description)}</p></div></div>`;
  }
  function getBenchmark(outcome, age) {
    const ia = bestRow(outcome, age, "Iowa");
    const us = D.state.rows.find(r => r.outcome===outcome && r.age===+age && r.period===(ia?.period || "2023-2024") && r.area===0);
    const p = D.comparisons[`${outcome}|${age}|${ia?.period}`]?.tests.National;
    return {ia,us,p};
  }
  function overview() {
    const sud = getBenchmark("UD5IAANY",0).ia;
    const need = bestRow("STNEEDPY",0,"Iowa") || bestRow("STNEDPY2",0,"Iowa");
    const gap = bestRow("NDNOSUT",0,"Iowa") || bestRow("NDNOSUT2",0,"Iowa");
    const rec = D.recovery;
    const metric = (label,value,detail,period,cls="") => `<article class="metric ${cls}"><div class="label">${esc(label)}</div><div class="value">${value}</div><div class="detail">${esc(detail)}</div><span class="period">${esc(period)}</span></article>`;
    root.innerHTML = `
      <section class="hero"><div><div class="eyebrow">IOWA · PREVENTION TO RECOVERY</div><h1>Understanding substance use, need, and <span>recovery</span> in Iowa</h1></div><div><p class="hero-copy">A population-level view of substance use and behavioral health. Published NSDUH estimates help describe need, treatment access, and the context recovery partners work within.</p><p class="subnote">State estimates are modeled small-area estimates. Substate estimates use the separate 2021–2023 release; periods are labeled throughout.</p></div></section>
      <section class="metric-grid">
        ${metric("Substance use disorder",pct(sud?.estimate),roundPeople(sud?.total_thousands),"2023–2024 · ages 12+","")}
        ${metric("Needed SUD treatment",pct(need?.estimate),roundPeople(need?.total_thousands),"2024 · ages 12+","gold")}
        ${metric("Needed treatment, did not receive it",pct(gap?.estimate),"Among people classified as needing treatment","2024 · ages 12+","coral")}
        ${metric("Recovery or recovered",pct(rec.usPercent),"U.S. adults who ever had a drug or alcohol problem","2022–2024 · Iowa DAS value pending","gold")}
      </section>
      <div class="section-head"><div><div class="eyebrow">THE CONTINUUM</div><h2>From prevention to recovery</h2><p>These measures describe different populations and periods along the continuum.</p></div></div>
      <section class="journey">
        <article class="step"><div class="stepno">01 · PREVENTION</div><h3>Perceived risk</h3><p>${pct(bestRow("GRSKBNG",0,"Iowa")?.estimate)} of Iowans ages 12+ see great risk in having five or more drinks once or twice a week.</p></article>
        <article class="step"><div class="stepno">02 · USE</div><h3>Binge drinking</h3><p>${pct(bestRow("BNGDRK",0,"Iowa")?.estimate)} reported binge alcohol use in the past month.</p></article>
        <article class="step"><div class="stepno">03 · NEED</div><h3>Use disorder</h3><p>${pct(sud?.estimate)} had a past-year substance use disorder.</p></article>
        <article class="step"><div class="stepno">04 · ACCESS</div><h3>Treatment gap</h3><p>${pct(gap?.estimate)} of people needing treatment did not receive it.</p></article>
        <article class="step"><div class="stepno">05 · RECOVERY</div><h3>Recovery status</h3><p>National estimate: ${pct(rec.usPercent)}. Iowa estimate awaits its DAS output.</p></article>
      </section>
      <section class="split-panels">
        <article class="panel"><div class="panel-head"><div><div class="section-kicker">READ THE DATA</div><h2>What the dashboard shows</h2></div><span class="source-tag">SAMHSA · NSDUH</span></div><p>State and national values come from SAMHSA’s 2023–2024 state prevalence tables and the 2021–2024 state SAE file. Trends use 1999–2019 and 2021–2024 series, with the method break kept visible. Iowa region values use 2021–2023 substate estimates.</p><p>Use <strong>Technical</strong> to see test details and outcome codes. Estimates do not measure service quality, recovery support availability, or outcomes for individual providers.</p></article>
        <article class="panel"><div class="panel-head"><div><div class="section-kicker">DATA GAP</div><h2>Recovery needs a separate estimate</h2></div><span class="source-tag">DAS OUTPUT NEEDED</span></div><div class="pending"><strong>Iowa recovery estimate is not calculated from the supplied SAE files.</strong>The prior prototype displayed 75.4%. Its Iowa DAS output and period were not supplied, so this rebuild does not present that figure as verified.</div><p>SAMHSA’s 2022–2024 report gives a national estimate of 72.8% and includes subgroup results by county type.</p></article>
      </section>`;
  }
  function continuum() {
    const requestedAge = currentParams().get("age");
    const ages = [["","Headline"],["1","12–17"],["2","18–25"],["3","26+"],["0","12+"],["4","18+"],["5","12–20"]];
    const age = ages.some(([value]) => value === requestedAge) ? requestedAge : "";
    const headlineAgeOrder = [0,4,5,1,2,3];
    const headlineRows = new Map();
    const ageRows = new Map();
    for (const row of D.state.rows) {
      if (row.state !== "Iowa") continue;
      const previous = headlineRows.get(row.outcome);
      if (!previous || headlineAgeOrder.indexOf(row.age) < headlineAgeOrder.indexOf(previous.age)) {
        headlineRows.set(row.outcome,row);
      }
      if (age !== "" && row.age === Number(age)) ageRows.set(row.outcome,row);
    }
    const groups = [
      ["Prevention","Prevention context","How many people see great risk in substance use?"],
      ["Use and risk exposure","Use and risk exposure","How many people use each substance?"],
      ["Clinical need","Clinical need","How many meet criteria for a substance use disorder?","clinical"],
      ["Co-occurring need","Co-occurring need","How common are mental health conditions and co-occurring disorders?"],
      ["Acute risk","Acute risk","Suicidal thoughts and behavior"],
      ["Access to care","Access to care","Who needs treatment, and who receives it?","access"],
    ];
    const outcomeGroup = row => row.outcome.startsWith("SUI") ? "Acute risk" : row.group;
    const blocks = groups.map(([group,title,description,id]) => {
      const rows = [...headlineRows.values()].filter(row => outcomeGroup(row) === group)
        .sort((a,b) => a.label.localeCompare(b.label));
      return `<section class="continuum-group"${id ? ` id="${id}"` : ""}>
        <header class="continuum-stage"><h2>${title}</h2><p>${description}</p></header>
        ${rows.map(row => continuumRow(row,age === "" ? row : ageRows.get(row.outcome),age)).join("")}
      </section>`;
    }).join("");
    root.innerHTML = `<div class="continuum-page">
      ${pageHeader("All measures","From prevention to recovery","Scan one measure per row. The flag on the right shows how Iowa compares with the United States.")}
      <div class="continuum-controls">
        <div role="group" aria-labelledby="continuumAgeLabel">
          <div class="continuum-control-label" id="continuumAgeLabel">Age group</div>
          <div class="continuum-age-options">${ages.map(([value,label]) =>
            `<button type="button" data-continuum-age="${value}" aria-pressed="${String(value === age)}">${label}</button>`).join("")}</div>
        </div>
        <div class="legend continuum-legend"><span><i class="continuum-key-iowa"></i>Iowa (95% interval as bar)</span><span><i class="continuum-key-us"></i>United States</span></div>
      </div>
      <p class="data-note continuum-note">Each row has its own percentage scale. Flags use SAMHSA’s published tests at p &lt; 0.05.</p>
      ${blocks}
      <section class="continuum-group" id="recovery">
        <header class="continuum-stage"><h2>Recovery</h2><p>Who considers themselves in recovery?</p></header>
        ${recoveryBenchmark()}
      </section></div>`;
    $$(".continuum-age-options button").forEach(button => button.addEventListener("click",() => {
      const value = button.dataset.continuumAge;
      if (value === age) return;
      setParams({age:value});
      continuum();
      $(`[data-continuum-age="${value}"]`).focus({preventScroll:true});
    }));
  }

  function continuumRow(headline, row, age) {
    const label = esc(titleCase(headline.label));
    if (!row) {
      return `<article class="continuum-row"><div class="continuum-label"><h3>${label}</h3>
        <small>Ages ${esc(D.state.ageLabels[age])}</small></div>
        <p class="continuum-unavailable">No published estimate for this age group.</p>
        <span class="continuum-values">—</span>
        <div class="continuum-result"><span class="continuum-flag untested">Not published</span></div>
      </article>`;
    }
    const {ia,us,p} = getBenchmark(row.outcome,row.age);
    const {end} = tickScale(Math.max(ia.high ?? ia.estimate,us?.estimate ?? 0) * 1.08,1);
    const result = comparisonLabel(p,ia.estimate,us?.estimate);
    const status = p == null ? "untested" : p >= .05 ? "similar" : ia.estimate > us.estimate ? "higher" : "lower";
    const interval = intervalText(ia);
    return `<article class="continuum-row">
      <div class="continuum-label"><h3>${label}</h3><small>${periodLabel(ia.period)} · Ages ${esc(ageLabel(row))}</small></div>
      <div class="continuum-plot" role="img" aria-label="Iowa ${estimateText(ia)} with 95% interval ${interval}. United States ${estimateText(us)}. Scale 0 to ${end}%."
        title="Iowa ${estimateText(ia)} (95% interval ${interval}); United States ${estimateText(us)}.">
        ${intervalTrack(ia,end,{estimate:us?.estimate})}<span class="continuum-scale" aria-hidden="true">${end}%</span>
      </div>
      <div class="continuum-values"><strong>${estimateText(ia)}</strong><small>U.S. ${estimateText(us)}</small>
        <small class="technical">${interval}</small></div>
      <div class="continuum-result"><span class="continuum-flag ${status}">${esc(result)}</span>
        ${p == null ? "" : `<small class="technical">p ${esc(pText(p))}</small>`}
        <a href="#states?measure=${esc(row.outcome)}&amp;age=${row.age}">Compare states →</a></div>
    </article>`;
  }
  function recoveryBenchmark() {
    const rec = D.recovery;
    return `<article class="panel recovery-panel">
      <h3>U.S. adults who consider themselves in recovery or recovered</h3>
      <p>Among adults who reported ever having a drug or alcohol problem · ${esc(rec.period)}</p>
      <div class="interval-row interval-heading"><span>County type</span>${intervalAxis([0,25,50,75,100],100)}<span>Est.</span></div>
      <div class="interval-row home-row"><span>United States overall</span>${intervalTrack({estimate:rec.usPercent},100,{},[0,25,50,75,100])}<strong>${pct(rec.usPercent)}</strong></div>
      ${rec.countyTypes.map(row => `<div class="interval-row"><span>${esc(row.label)}</span>
        ${intervalTrack(row,100,{estimate:rec.usPercent},[0,25,50,75,100])}<strong>${pct(row.estimate)}</strong></div>`).join("")}
      <p class="data-note">The dashed line marks the U.S. estimate. County types pool adults nationwide. Iowa’s estimate is pending verification of the state tabulation.</p>
      ${dataTable("U.S. self-reported recovery by county type", ["County type","Estimate","Standard error (percentage points)"],
        rec.countyTypes.map(row => [row.label,pct(row.estimate),row.se.toFixed(2)]))}
      <p class="subnote">Source: <a href="${esc(rec.source)}">SAMHSA adult recovery report, Table A.1</a></p>
    </article>`;
  }
  const mapRamp = ["#e3edf3", "#b6d0e2", "#7eaac8", "#477fa8", "#21577f"];
  const periodLabel = period => String(period || "").replace(/(\d)-(\d)/g, "$1–$2");
  const intervalText = r => r?.low == null || r.high == null ? "—" : `${pct(r.low, 2)} to ${pct(r.high, 2)}`;
  const estimateText = r => pct(r?.estimate, r?.estimate < 1 ? 2 : 1);
  const pText = p => p == null ? "—" : p < .001 ? "<0.001" : p.toFixed(3);
  const ageLabel = r => D.state.ageLabels[r.age];
  const rankFor = (rows, r) => 1 + rows.filter(other => other.estimate > r.estimate).length;
  const comparisonLabel = (p, estimate, reference) => p == null ? "Test unavailable" :
    p >= .05 ? "No significant difference" : estimate > reference ? "Significantly higher" : "Significantly lower";
  const toOption = (key, label, selected) =>
    `<option value="${esc(key)}"${String(key) === String(selected) ? " selected" : ""}>${esc(label)}</option>`;

  function changeFilter(id, update, renderer) {
    $(`#${id}`).addEventListener("change", event => {
      update(event.target.value);
      renderer();
      $(`#${id}`)?.focus({preventScroll: true});
    });
  }

  function mapScale(rows) {
    const values = rows.map(r => r.estimate).filter(Number.isFinite);
    const low = Math.min(...values);
    const high = Math.max(...values);
    const breaks = Array.from({length: 6}, (_, i) => low + (high - low) * i / 5);
    const color = estimate => !Number.isFinite(estimate) ? "#e5e9eb" : high === low ? mapRamp[2] :
      mapRamp[Math.min(4, Math.floor(5 * (estimate - low) / (high - low)))];
    const format = v => pct(v, high - low >= 5 ? 1 : 2);
    const legend = high === low
      ? `<p class="data-note">All estimates: ${format(low)}</p>`
      : `<div class="color-scale" aria-hidden="true">${mapRamp.map(c => `<i style="background:${c}"></i>`).join("")}</div>
         <div class="color-labels" aria-label="Map colors run from ${format(low)} to ${format(high)}">${breaks.map(v => `<span>${format(v)}</span>`).join("")}</div>`;
    return {color, legend};
  }

  function tickScale(maximum, count = 4) {
    const step = maximum / count || 1;
    const magnitude = 10 ** Math.floor(Math.log10(step));
    const rounded = [1, 2, 2.5, 5, 10].find(n => n * magnitude >= step) * magnitude;
    const end = Math.min(100, Math.ceil(maximum / rounded) * rounded) || 1;
    const ticks = Array.from({length: Math.floor(end / rounded + 1e-8) + 1}, (_, i) => +(i * rounded).toFixed(5));
    if (ticks.at(-1) !== end && end - ticks.at(-1) > .45 * rounded) ticks.push(end);
    return {end, ticks};
  }

  function intervalTrack(row, end, benchmark, ticks = []) {
    const x = value => Math.max(0, Math.min(100, value / end * 100));
    return `<div class="interval-track" aria-hidden="true">
      ${ticks.map(t => `<i class="interval-gridline" style="left:${x(t)}%"></i>`).join("")}
      ${benchmark?.low != null && benchmark.high != null ? `<i class="interval-band" style="left:${x(benchmark.low)}%;width:${x(benchmark.high) - x(benchmark.low)}%"></i>` : ""}
      ${benchmark?.estimate != null ? `<i class="interval-reference" style="left:${x(benchmark.estimate)}%"></i>` : ""}
      ${row.low != null && row.high != null ? `<i class="interval-range" style="left:${x(row.low)}%;width:${x(row.high) - x(row.low)}%"></i>` : ""}
      ${row.estimate != null ? `<i class="interval-point" style="left:${x(row.estimate)}%"></i>` : ""}
    </div>`;
  }

  function intervalAxis(ticks, end) {
    return `<div class="interval-axis" aria-hidden="true">${ticks.map(t =>
      `<span style="left:${t / end * 100}%">${t}%</span>`).join("")}</div>`;
  }

  function dataTable(caption, headers, rows, highlight = () => false) {
    return `<details class="data-details"><summary>View data table</summary><div class="table-wrap" tabindex="0" role="region" aria-label="${esc(caption)}">
      <table class="data-table"><caption>${esc(caption)}</caption><thead><tr>${headers.map(h => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((row, i) => `<tr${highlight(i) ? ' class="highlight"' : ""}><th scope="row">${esc(row[0])}</th>${row.slice(1).map(cell => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
  }

  function stateMap() {
    const params = currentParams();
    const available = [...new Map(D.state.rows.filter(r => r.state === "Iowa").map(r => [r.outcome, r])).values()]
      .sort((a, b) => a.label.localeCompare(b.label));
    const measure = available.find(r => r.outcome === params.get("measure")) || available.find(r => r.outcome === "UD5IAANY");
    const candidates = D.state.rows.filter(r => r.outcome === measure.outcome);
    const ages = [...new Set(candidates.filter(r => r.state === "Iowa").map(r => r.age))].sort();
    const requestedAge = params.get("age") ? Number(params.get("age")) : 0;
    const age = ages.includes(requestedAge) ? requestedAge : ages.includes(4) ? 4 : ages[0];
    const ia = bestRow(measure.outcome, age, "Iowa");
    const {period} = ia;
    const rows = candidates.filter(r => r.age === age && r.period === period && r.estimate != null);
    const states = rows.filter(r => r.area === 2).sort((a,b) => b.estimate - a.estimate || a.state.localeCompare(b.state));
    const us = rows.find(r => r.area === 0);
    const midwest = rows.find(r => r.state === "Midwest");
    const comparison = D.comparisons[`${measure.outcome}|${age}|${period}`];
    const tests = comparison?.tests ?? {};
    const significant = states.filter(r => r.state !== "Iowa" && tests[r.state] != null && tests[r.state] < .05);
    const above = significant.filter(r => r.estimate > ia.estimate).length;
    const below = significant.filter(r => r.estimate < ia.estimate).length;
    const byFips = new Map(states.map(r => [r.fips, r]));
    const byName = new Map([...states].sort((a,b) => a.state.localeCompare(b.state)).map(r => [r.state, r]));
    const {color, legend} = mapScale(states);
    const {end, ticks} = tickScale(Math.max(us?.estimate || 0, ...states.map(r => r.high ?? r.estimate)) * 1.04);
    const paths = [...D.usGeo].sort((a,b) => Number(a.fips === 19) - Number(b.fips === 19)).map(shape =>
      `<path class="state-shape${shape.fips === 19 ? " home-shape" : ""}" data-fips="${shape.fips}" d="${shape.path}" fill="${color(byFips.get(shape.fips)?.estimate)}"><title>${esc(shape.name)} · ${estimateText(byFips.get(shape.fips))} · 95% interval ${intervalText(byFips.get(shape.fips))}</title></path>`).join("");
    const insetLabels = `<text class="geo-label" x="163" y="565">AK</text><text class="geo-label" x="275" y="580">HI</text>
      <text class="geo-label" text-anchor="middle" x="545" y="230">IA</text>`;
    const benchmark = (label, r) => `<div><span>${label}</span><strong>${estimateText(r)}</strong><small>95% interval ${intervalText(r)}</small></div>`;
    const rank = rankFor(states, ia);
    const stateTableRows = [...states, midwest, us].filter(Boolean);
    root.innerHTML = `${pageHeader("State estimates", titleCase(measure.label), "Compare Iowa with the United States, the Midwest, and other states.")}
      <div class="controls">
        <div class="control"><label for="stateMeasure">Measure</label><select id="stateMeasure">${available.map(r => toOption(r.outcome, titleCase(r.label), measure.outcome)).join("")}</select></div>
        <div class="control"><label for="stateAge">Age group</label><select id="stateAge">${ages.map(a => toOption(a, D.state.ageLabels[a], age)).join("")}</select></div>
      </div>
      <p class="selection-context">Ages ${esc(ageLabel(ia))} <span>·</span> ${periodLabel(period)} <span>·</span> Percent of the eligible population</p>
      <div class="benchmark-grid">
        ${benchmark("Iowa", ia)}${benchmark("Midwest", midwest)}${benchmark("United States", us)}
        <div><span>Iowa’s rank by estimate</span><strong>${rank} <small>of ${states.length}</small></strong><small>1 = highest · Includes D.C.</small></div>
      </div>
      <p class="data-note">Iowa vs. U.S. <strong>${esc(comparisonLabel(tests.National, ia.estimate, us?.estimate))}</strong><span class="technical"> · p ${esc(pText(tests.National))}</span>.
        ${comparison ? `Compared with Iowa, ${above} jurisdictions had a significantly higher estimate and ${below} had a significantly lower estimate (p &lt; 0.05).` : ""}</p>
      <div class="map-and-rank">
        <article class="panel"><h2>U.S. state map</h2><p>Select a state on the map or use the list to see its estimate and interval.</p>
          <svg class="us-map" viewBox="-65 5 1030 613" role="img" aria-label="United States map with Iowa outlined and Alaska and Hawaii insets">${paths}<circle class="dc-map-marker" data-fips="11" cx="828" cy="268" r="4" fill="${color(byFips.get(11)?.estimate)}"><title>District of Columbia · ${estimateText(byFips.get(11))}</title></circle>${insetLabels}</svg>
          ${legend}<p class="data-note">Darker shading shows higher estimates for this selection. Alaska and Hawaii appear in insets. District of Columbia is available in the list.</p>
          <div class="control map-picker"><label for="mapState">State or D.C.</label><select id="mapState">${[...byName].map(([name]) => toOption(name, name, "Iowa")).join("")}</select></div>
          <div class="map-detail" id="stateDetail" aria-live="polite"></div>
        </article>
        <article class="panel"><h2>Ranked estimates and uncertainty</h2><p>Dots show estimates, lines show 95% intervals, and the dashed line marks the U.S. estimate.</p>
          <div class="legend rank-legend"><span><i class="rank-key different"></i>Differs from Iowa</span><span><i class="rank-key inconclusive"></i>No significant difference</span>
            ${states.some(r => r.state !== "Iowa" && tests[r.state] == null) ? '<span><i class="rank-key untested"></i>Test unavailable</span>' : ""}</div>
          <div class="rank-scroll" tabindex="0" role="region" aria-label="Scrollable ranked state estimates">
            <div class="rank-chart">
              <div class="interval-row interval-heading"><span>Rank and area</span>${intervalAxis(ticks,end)}<span>Est.</span></div>
              ${states.map(r => {
                const home = r.state === "Iowa";
                const p = tests[r.state];
                const marker = home ? "home-row" : p == null ? "untested" : p >= .05 ? "inconclusive" : "different";
                const result = home ? "Iowa reference" : comparisonLabel(p,r.estimate,ia.estimate) + " vs. Iowa";
                return `<button type="button" class="interval-row rank-select ${marker}" data-state="${esc(r.state)}" aria-label="${esc(r.state)}, rank ${rankFor(states,r)}, ${estimateText(r)}, 95% interval ${intervalText(r)}. ${esc(result)}.">
                  <span><small class="rank-index">${rankFor(states,r)}</small> ${esc(r.state)}</span>${intervalTrack(r,end,{estimate:us?.estimate},ticks)}<strong>${estimateText(r)}</strong>
                </button>`;
              }).join("")}
            </div>
          </div><p class="data-note">Rank is based on the estimate. Use the published comparison tests to assess differences.</p>
        </article>
      </div>
      ${dataTable(`${titleCase(measure.label)} · ages ${ageLabel(ia)} · ${periodLabel(period)}`,
        ["Area","Estimate","95% interval","Estimated people (000s)","p vs. Iowa"],
        stateTableRows.map(r => [r.area === 0 ? "United States" : r.state, estimateText(r), intervalText(r),
          r.total_thousands == null ? "—" : Number(r.total_thousands).toLocaleString("en-US"), pText(tests[r.state])]),
        i => stateTableRows[i].state === "Iowa")}
      <p class="subnote">Source: <a href="https://www.samhsa.gov/data/data-we-collect/nsduh-national-survey-drug-use-and-health/state-releases/2023-2024">SAMHSA NSDUH state release</a>.
        <span class="technical">${comparison ? `Geographic comparisons: ${esc(comparison.table)}. ` : ""}Outcome: ${esc(measure.outcome)}.</span></p>`;

    const select = $("#mapState");
    const shapes = $$(".state-shape, .dc-map-marker");
    function selectState(name) {
      const row = byName.get(name);
      if (!row) return;
      select.value = name;
      shapes.forEach(path => path.classList.toggle("chosen-shape", +path.dataset.fips === row.fips));
      $$(".rank-select").forEach(button => button.setAttribute("aria-pressed",String(button.dataset.state === name)));
      const test = name === "Iowa" ? "Iowa reference" : comparisonLabel(tests[name], row.estimate, ia.estimate) + " vs. Iowa";
      $("#stateDetail").innerHTML = `<strong>${esc(name)} · ${estimateText(row)}</strong><span>95% interval ${intervalText(row)} · ${esc(test)}<span class="technical">${tests[name] != null ? ` · p ${esc(pText(tests[name]))}` : ""}</span></span>`;
    }
    select.addEventListener("change", e => selectState(e.target.value));
    $(".us-map").addEventListener("click", e => {
      const row = byFips.get(+e.target.dataset.fips);
      if (row) selectState(row.state);
    });
    $(".rank-chart").addEventListener("click", e => {
      const button = e.target.closest("[data-state]");
      if (button) selectState(button.dataset.state);
    });
    selectState("Iowa");
    changeFilter("stateMeasure", value => setParams({measure:value}), stateMap);
    changeFilter("stateAge", value => setParams({age:value}), stateMap);
  }
  const featuredTrends = [
    ["UD5IAANY", 0, "Substance use disorder"], ["ALCMON", 0, "Alcohol use"],
    ["BNGDRK", 0, "Binge drinking"], ["MRJMON", 0, "Marijuana use"],
    ["CIGMON", 0, "Cigarette use"], ["AMIPY", 4, "Any mental illness"],
    ["SMIPY", 4, "Serious mental illness"], ["MDEYR", 4, "Major depressive episode"],
    ["SUITHKY", 4, "Serious thoughts of suicide"],
  ];
  const seriesNotes = {
    "revised-binge": "Revised binge drinking definition",
    "legacy-sud": "Earlier substance use disorder definition",
    "historical": "Historical survey series",
    "current": "2021 onward",
  };
  const midpoint = period => {
    const [start, end] = period.match(/\d{4}/g).map(Number);
    return (start + end) / 2;
  };
  const nationalLabel = name => name === "National" ? "United States" : name;
  const trendRows = (outcome, age) => D.trends.rows.filter(r => r.outcome === outcome && r.age === age)
    .sort((a,b) => midpoint(a.period) - midpoint(b.period) || a.geography.localeCompare(b.geography));

  function trendLegend() {
    return '<div class="legend trend-legend"><span><i class="line-key"></i>Iowa</span><span><i class="line-key us"></i>United States</span><span><i class="line-key band"></i>Iowa 95% interval</span><span><i class="line-key redesign"></i>Survey break</span></div>';
  }

  function trendChart(rows, compact) {
    const W = compact || innerWidth < 700 ? 415 : 780;
    const H = compact ? 208 : 325;
    const L = 43, R = 19, T = 15, B = 32;
    const {end, ticks} = tickScale(Math.max(...rows.map(r => r.high ?? r.estimate)) * 1.03);
    const x = value => L + (value - 1999.5) / 24 * (W - L - R);
    const y = value => T + (1 - value / end) * (H - T - B);
    const yearTicks = [2000,2005,2010,2015,2020,2023];
    const percentGrid = ticks.map(t => `<line x1="${L}" y1="${y(t)}" x2="${W-R}" y2="${y(t)}" class="gridline"/>
      <text x="${L-7}" y="${y(t)+4}" text-anchor="end" class="axis-label">${t}%</text>`).join("");
    const years = yearTicks.map(t => `<text x="${x(t)}" y="${H-8}" text-anchor="middle" class="axis-label">${t}</text>`).join("");
    function segments(geography) {
      const result = [];
      for (const row of rows.filter(r => r.geography === geography)) {
        const last = result.at(-1)?.at(-1);
        if (!last || last.series !== row.series || midpoint(row.period) - midpoint(last.period) > 1.1) result.push([]);
        result.at(-1).push(row);
      }
      return result;
    }
    const line = (r, value) => `${x(midpoint(r.period))},${y(value)}`;
    const bands = segments("Iowa").filter(segment => segment.length > 1 && segment.every(r => r.low != null && r.high != null))
      .map(segment => `<path class="trend-band" d="M${segment.map(r => line(r,r.high)).join("L")}L${[...segment].reverse().map(r => line(r,r.low)).join("L")}Z"/>`).join("");
    const series = ["National","Iowa"].map(geo => {
      const cls = geo === "Iowa" ? "iowa" : "us";
      return segments(geo).map(segment =>
        `<g><path class="trend-line ${cls}" d="M${segment.map(r => line(r,r.estimate)).join("L")}"/>
        ${segment.map(r => `<circle class="trend-point ${cls}" cx="${x(midpoint(r.period))}" cy="${y(r.estimate)}" r="${compact ? 2.8 : 4}">
          <title>${nationalLabel(geo)} · ${esc(periodLabel(r.period))} · ${estimateText(r)} · 95% interval ${intervalText(r)}</title></circle>`).join("")}</g>`).join("");
    }).join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(titleCase(rows[0].label))}, ages ${esc(ageLabel(rows[0]))}, Iowa and U.S. by two-year period">
      <rect x="${x(2019.5)}" y="${T}" width="${x(2021.5)-x(2019.5)}" height="${H-T-B}" class="redesign-band"/>
      ${percentGrid}${years}${bands}${series}</svg>`;
  }

  function trends() {
    const params = currentParams();
    const measures = [...new Map(D.trends.rows.map(r => [r.outcome,r])).values()].sort((a,b) => a.label.localeCompare(b.label));
    const selected = measures.find(r => r.outcome === params.get("measure"));
    const measureControl = `<div class="control"><label for="trendMeasure">Measure</label><select id="trendMeasure">
      ${toOption("", "Featured measures", selected?.outcome || "")}
      ${measures.map(r => toOption(r.outcome, titleCase(r.label), selected?.outcome)).join("")}</select></div>`;
    let body;
    let ageControl = "";
    if (selected) {
      const ages = [...new Set(D.trends.rows.filter(r => r.outcome === selected.outcome).map(r => r.age))].sort();
      const requested = params.get("age") ? Number(params.get("age")) : 0;
      const age = ages.includes(requested) ? requested : ages.includes(4) ? 4 : ages[0];
      ageControl = `<div class="control"><label for="trendAge">Age group</label><select id="trendAge">
        ${ages.map(a => toOption(a,D.state.ageLabels[a],age)).join("")}</select></div>`;
      const rows = trendRows(selected.outcome,age);
      body = `<article class="panel trend-focus"><h2>${esc(titleCase(selected.label))}</h2>
        <p>Ages ${esc(D.state.ageLabels[age])} · Percentage by two-year survey period</p>${trendChart(rows,false)}
        ${dataTable("Trend estimates by period", ["Survey period","Area","Estimate","95% interval","Series"],
          rows.map(r => [periodLabel(r.period),nationalLabel(r.geography),estimateText(r),intervalText(r),seriesNotes[r.series]]))}</article>`;
    } else {
      body = `<div class="trend-grid">${featuredTrends.map(([outcome,age,title]) => {
        const rows = trendRows(outcome,age);
        if (!rows.length) return "";
        const latest = rows.filter(r => r.period === rows.at(-1).period);
        return `<article class="panel trend-card"><h2>${esc(title)}</h2><p class="data-note">Ages ${esc(ageLabel(rows[0]))} · ${periodLabel(rows.at(-1).period)}</p>
          <p class="trend-latest"><strong>Iowa ${estimateText(latest.find(r => r.geography === "Iowa"))}</strong> · U.S. ${estimateText(latest.find(r => r.geography === "National"))}</p>
          ${trendChart(rows,true)}<a href="#trends?measure=${outcome}&amp;age=${age}">Explore ${esc(title.toLowerCase())}</a></article>`;
      }).join("")}</div>`;
    }
    root.innerHTML = `${pageHeader("Historical estimates","Iowa and U.S. trends","Explore how estimates changed within comparable survey periods.")}
      <div class="controls">${measureControl}${ageControl}</div>
      <p class="data-note">Points mark the midpoint of each pooled two-year period. Featured charts share a time axis and have their own percentage scales.</p>
      <div class="callout trend-note"><strong>Read each series separately.</strong> The shaded gap separates the historical series from the redesigned survey starting in 2021. The binge drinking definition also changed in 2015. The pre-2020 substance use disorder series uses an earlier definition.</div>
      ${trendLegend()}${body}`;
    changeFilter("trendMeasure", value => setParams({measure:value,age:""}), trends);
    if (selected) changeFilter("trendAge", value => setParams({age:value}), trends);
  }
  function regionMap(rows) {
    const features = D.regionGeo.features;
    const polygons = geometry => geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    const coords = features.flatMap(f => polygons(f.geometry)).flat(2);
    const cosine = Math.cos(42 * Math.PI / 180);
    const xs = coords.map(([lon]) => lon * cosine);
    const ys = coords.map(([,lat]) => lat);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const width = 510, pad = 10;
    const scale = (width - 2 * pad) / (maxX - minX);
    const height = (maxY - minY) * scale + 2 * pad;
    const project = ([lon,lat]) => [pad + (lon*cosine-minX)*scale,pad + (maxY-lat)*scale];
    const pathOf = geometry => polygons(geometry).map(poly => poly.map(ring =>
      "M" + ring.map(coord => project(coord).map(v => v.toFixed(1)).join(",")).join("L") + "Z").join("")).join("");
    const {color, legend} = mapScale(rows);
    const byRegion = new Map(rows.map(r => [r.region,r]));
    const shapes = features.map(feature => {
      const name = feature.properties.SR_NAME ?? feature.properties.region;
      const row = byRegion.get(name);
      const [ring] = [...polygons(feature.geometry)].sort((a,b) => b[0].length-a[0].length)[0];
      const [cx,cy] = ring.map(project).reduce(([x,y],[px,py]) => [x+px/ring.length,y+py/ring.length],[0,0]);
      return `<g><path class="region-shape" data-region="${esc(name)}" d="${pathOf(feature.geometry)}" fill="${color(row?.estimate)}">
        <title>${esc(name)} · ${estimateText(row)}</title></path>
        <text class="geo-label region-label" x="${cx}" y="${cy}" text-anchor="middle">${esc(name.replace("Region ","R"))}</text></g>`;
    }).join("");
    return `<svg class="region-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="Iowa’s seven official SAMHSA substate regions">${shapes}</svg>${legend}`;
  }

  function regions() {
    const options = [...new Map(D.regions.rows.map(r => [r.measure,r])).values()].sort((a,b) => a.label.localeCompare(b.label));
    const selected = options.find(r => r.measure === currentParams().get("measure")) || options.find(r => r.measure === "substance-use-disorder-in-the-past-year");
    const rows = D.regions.rows.filter(r => r.measure === selected.measure);
    const iowa = rows.find(r => r.group === 3);
    const regionRows = rows.filter(r => r.group === 4).sort((a,b) => a.region.localeCompare(b.region,undefined,{numeric:true}));
    const all = [iowa,...regionRows];
    const {end,ticks} = tickScale(Math.max(...all.map(r => r.high ?? r.estimate)) * 1.04);
    const regionComparison = r => r.group === 3 ? "Iowa reference" : comparisonLabel(r.pvalue_vs_iowa,r.estimate,iowa.estimate);
    root.innerHTML = `${pageHeader("Iowa substate estimates","Inside Iowa","Compare seven Iowa regions with the statewide estimate from the same SAMHSA release.")}
      <div class="controls"><div class="control"><label for="regionMeasure">Measure</label><select id="regionMeasure">
        ${options.map(r => toOption(r.measure,`Ages ${ageLabel(r)} · ${titleCase(r.label)}`,selected.measure)).join("")}</select></div></div>
      <p class="selection-context">${esc(titleCase(selected.label))} <span>·</span> Ages ${esc(ageLabel(selected))} <span>·</span> 2021–2023</p>
      <div class="map-and-rank region-map-grid">
        <article class="panel"><h2>Iowa’s seven regions</h2><p>Select a region on the map or use the list below.</p>
          ${regionMap(regionRows)}<p class="data-note">Darker shading shows higher estimates for this measure.</p>
          <div class="control map-picker"><label for="mapRegion">Region</label><select id="mapRegion">${regionRows.map(r => toOption(r.region,r.region,"Region 1")).join("")}</select></div>
          <div class="map-detail" id="regionDetail" aria-live="polite"></div>
        </article>
        <article class="panel"><h2>Regional estimates and uncertainty</h2><p>Dots show estimates, lines show 95% intervals, and the shaded band marks Iowa’s statewide interval.</p>
          <div class="region-intervals">
            <div class="interval-row interval-heading"><span>Area</span>${intervalAxis(ticks,end)}<span>Est.</span></div>
            ${all.map(r => `<div class="interval-row${r.group === 3 ? " home-row" : ""}" aria-label="${esc(r.region)}, ${estimateText(r)}, 95% interval ${intervalText(r)}">
              <span>${esc(r.group === 3 ? "Iowa statewide" : r.region)}</span>${intervalTrack(r,end,iowa,ticks)}<strong>${estimateText(r)}</strong>
            </div>`).join("")}
          </div>
          <p class="data-note">Published tests compare each region with Iowa statewide. Significance cannot be read from map colors or interval overlap.</p>
        </article>
      </div>
      ${dataTable(`${titleCase(selected.label)} · ages ${ageLabel(selected)} · 2021–2023`, ["Area","Estimate","95% interval","Comparison with Iowa","p vs. Iowa"],
        all.map(r => [r.group === 3 ? "Iowa statewide" : r.region,estimateText(r),intervalText(r),regionComparison(r),pText(r.pvalue_vs_iowa)]), i => i === 0)}
      <p class="subnote">Sources: <a href="https://www.samhsa.gov/data/data-we-collect/nsduh-national-survey-drug-use-and-health/substate-releases/2021-2023">SAMHSA substate estimates and official region boundaries</a>.
        <span class="technical">${esc(selected.table)}.</span></p>
      <p class="callout">Use these estimates as a population baseline. Local records and community input can help answer questions about service capacity, wait times, and recovery support.</p>
      <p><a href="#continuum?section=recovery">View national recovery estimates by county type</a></p>`;
    const select = $("#mapRegion");
    const shapes = $$(".region-shape");
    function selectRegion(name) {
      const row = regionRows.find(r => r.region === name);
      if (!row) return;
      select.value = name;
      shapes.forEach(path => path.classList.toggle("chosen-shape",path.dataset.region === name));
      $("#regionDetail").innerHTML = `<strong>${esc(name)} · ${estimateText(row)}</strong>
        <span>95% interval ${intervalText(row)} · ${esc(regionComparison(row))}${row.pvalue_vs_iowa != null ? " vs. Iowa" : ""}</span>`;
    }
    select.addEventListener("change", e => selectRegion(e.target.value));
    $(".region-map").addEventListener("click", e => selectRegion(e.target.dataset.region));
    selectRegion(select.value);
    changeFilter("regionMeasure", value => setParams({measure:value}), regions);
  }
  function about() {
    root.innerHTML=`${pageHeader("About the data","Sources, methods, and limits","A static, data-driven dashboard assembled from published aggregate NSDUH products.")}
      <div class="about-grid"><article class="panel"><h3>Data used</h3><div class="source-list">
        <div class="source-item"><strong>State prevalence and total estimates · 2023–2024</strong><span>Uploaded SAMHSA tables and state SAE file; 2024-only treatment indicators are identified.</span><br><a href="https://www.samhsa.gov/data/data-we-collect/nsduh-national-survey-drug-use-and-health/state-releases/2023-2024" target="_blank" rel="noreferrer">SAMHSA state release</a></div>
        <div class="source-item"><strong>Historical state estimates · 1999–2019 and 2021–2024</strong><span>Two uploaded Stata state SAE extracts. The method break is not interpolated.</span></div>
        <div class="source-item"><strong>Substate estimates · 2021–2023</strong><span>Uploaded percentage tables; age-group and p-value workbooks are retained as supporting sources.</span><br><a href="https://www.samhsa.gov/data/data-we-collect/nsduh-national-survey-drug-use-and-health/substate-releases/2021-2023" target="_blank" rel="noreferrer">SAMHSA substate release</a></div>
        <div class="source-item"><strong>Recovery among adults · 2022–2024</strong><span>Published national estimate is 72.8%; the Iowa DAS tabulation is not included in these aggregate files.</span><br><a href="https://www.samhsa.gov/data/report/nsduh-22-24-adult-recovery-mental-health-issue-or-drug-alcohol-problem" target="_blank" rel="noreferrer">SAMHSA recovery report</a></div>
      </div></article>
      <article class="panel"><h3>How to read estimates</h3><ul><li>State and substate estimates are model-based small-area estimates. The national estimate is direct.</li><li>Use published p-values for statistical comparisons. Interval overlap alone is not a significance test.</li><li>Prevalence is context for planning; it does not establish service access, quality, or effectiveness.</li><li>Survey coverage excludes some populations, including people in institutional group settings and people without a fixed address outside shelters.</li></ul><h3>Recovery estimate status</h3><p>The previous prototype showed 75.4% for Iowa and 73.7% for the U.S. The current SAMHSA 2022–2024 report gives 72.8% nationally. Those figures need a period and source reconciliation before the Iowa estimate is restored.</p><div class="pending"><strong>Pending:</strong> Iowa recovery DAS output with its population, denominator, period, and estimate definition.</div></article>
      <article class="panel"><h3>Rebuild and deploy</h3><p>This is a static GitHub Pages site. It has no server dependency. Build the JSON using the supplied script, then publish the project root as the Pages source.</p><pre><code>python scripts/build_data.py --source-dir source_data --out-dir data</code></pre><p>For a local preview, serve the project folder over HTTP rather than opening the HTML directly:</p><pre><code>python -m http.server 8000</code></pre></article>
      <article class="panel"><h3>Technical choices</h3><ul><li>State estimates use pooled 2023–2024 where available; single-year 2024 treatment need/receipt items are labeled.</li><li>Substate charts use SAMHSA’s 2021–2023 release.</li><li>Trend segments separate the 2021 redesign and the earlier binge drinking definition change. The historical substance use disorder segment uses an earlier definition.</li><li>Comparison tests use published SAMHSA tables matched by outcome, age group, and survey period.</li></ul><p class="technical">Generated data files contain published aggregate estimates only. No restricted-use microdata or respondent-level records are included.</p></article></div>`;
  }
  const renderers = {overview,continuum,states:stateMap,trends,regions,about};
  function render() {
    const target = location.hash.slice(1).split("?")[0];
    page = Object.hasOwn(renderers,target) ? target : "overview";
    $$(".navitem").forEach(link => {
      const active = link.dataset.page === page;
      link.classList.toggle("active",active);
      if (active) link.setAttribute("aria-current","page");
      else link.removeAttribute("aria-current");
    });
    renderers[page]();
    const section = currentParams().get("section");
    if (page === "continuum" && ["clinical","access","recovery"].includes(section)) document.getElementById(section)?.scrollIntoView();
  }

  function setTechnical(value) {
    technical = value;
    document.body.classList.toggle("tech",technical);
    [$("#plainMode"),$("#technicalMode")].forEach((button,i) => {
      const active = Boolean(i) === technical;
      button.classList.toggle("selected",active);
      button.setAttribute("aria-pressed",String(active));
    });
    try { localStorage.setItem("nsduh-technical",String(technical)); } catch {}
  }

  async function start() {
    const files = ["state.json","trends.json","regions.json","recovery.json","iowa_regions.geojson","us_states_map.json","state_comparisons.json"];
    const [state,trends,regions,recovery,regionGeo,usGeo,comparisons] = await Promise.all(files.map(async file => {
      const response = await fetch(`data/${file}?v=2`);
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      return response.json();
    }));
    D = {state,trends,regions,recovery,regionGeo,usGeo,comparisons};
    try { technical = localStorage.getItem("nsduh-technical") === "true"; } catch {}
    setTechnical(technical);
    render();
    $(".skip-link").addEventListener("click",event => {
      event.preventDefault();
      root.scrollIntoView();
      root.focus({preventScroll:true});
    });
    $("#plainMode").addEventListener("click",() => setTechnical(false));
    $("#technicalMode").addEventListener("click",() => setTechnical(true));
    window.addEventListener("hashchange",() => {
      const moving = page !== location.hash.slice(1).split("?")[0];
      render();
      if (moving && !currentParams().has("section")) window.scrollTo(0,0);
      root.focus({preventScroll:true});
    });
  }
  start().catch(error => {
    console.error(error);
    root.innerHTML = '<div class="empty" role="alert"><strong>Dashboard data could not be loaded.</strong><p>Reload the page to try again.</p></div>';
  });
})();
