(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const root = $("#app");
  const stateNames = {
    AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",DE:"Delaware",DC:"District of Columbia",FL:"Florida",GA:"Georgia",HI:"Hawaii",ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine",MD:"Maryland",MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",MT:"Montana",NE:"Nebraska",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming"
  };
  const stateAbbr = Object.fromEntries(Object.entries(stateNames).map(([k,v]) => [v,k]));
  const tileCoords = {
    WA:[0,0],OR:[1,0],CA:[2,0],ID:[1,1],NV:[2,1],AZ:[3,1],UT:[4,1],MT:[2,2],WY:[3,2],CO:[4,2],NM:[5,2],ND:[3,3],SD:[4,3],NE:[5,3],KS:[6,3],OK:[7,3],TX:[8,3],MN:[4,4],IA:[5,4],MO:[6,4],AR:[7,4],LA:[8,4],WI:[5,5],IL:[6,5],KY:[7,5],TN:[8,5],MS:[9,5],MI:[6,6],IN:[7,6],OH:[8,6],WV:[9,6],AL:[10,6],GA:[11,6],NY:[8,1],PA:[9,2],VA:[10,4],NC:[10,5],SC:[11,5],FL:[11,7],VT:[9,0],NH:[10,0],ME:[11,0],MA:[10,1],CT:[10,2],RI:[11,2],NJ:[10,3],DE:[11,3],MD:[9,4],DC:[11,4],AK:[0,7],HI:[1,7]
  };
  let D = null;
  let page = (location.hash.slice(1) || "overview").split("?")[0];
  let technical = false;
  let selections = {measure:"UD5IAANY",age:"0",trend:"ALCMON",region:""};
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
  const pct = (n, digits=1) => n == null || Number.isNaN(+n) ? "—" : `${(+n).toFixed(digits)}%`;
  const roundPeople = (thousands) => {
    if (thousands == null) return "";
    const n = +thousands * 1000;
    if (n >= 1000000) return `about ${(n/1000000).toFixed(1)} million people`;
    return `about ${(Math.round(n/5000)*5000).toLocaleString()} people`;
  };
  const titleCase = s => String(s || "").replace(/^./, x => x.toUpperCase());
  const areaRows = (outcome, age, period, area) => D.state.rows.filter(r => r.outcome === outcome && r.age === +age && r.period === period && r.area === area);
  function bestRow(outcome, age, geography) {
    const periods = ["2023-2024","2024"];
    for (const period of periods) {
      const row = D.state.rows.find(r => r.outcome === outcome && r.age === +age && r.period === period && r.area === 2 && r.state === geography);
      if (row) return row;
    }
    return null;
  }
  function measureChoices(age, periodMode="all") {
    const map = new Map();
    for (const r of D.state.rows) {
      if (r.area !== 2 || r.state !== "Iowa" || r.age !== +age) continue;
      if (periodMode === "pooled" && r.period !== "2023-2024") continue;
      if (!map.has(r.outcome)) map.set(r.outcome, r);
    }
    return [...map.values()].sort((a,b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label));
  }
  function ageOptions(selectId, selected="0") {
    const values = Object.keys(D.state.ageLabels).map(Number).filter(age => D.state.rows.some(r => r.area === 2 && r.age === age && (r.period === "2023-2024" || r.period === "2024")));
    return `<select id="${selectId}">${values.map(age => `<option value="${age}" ${String(age)===String(selected)?"selected":""}>${esc(D.state.ageLabels[age])}</option>`).join("")}</select>`;
  }
  function pageHeader(kicker, title, description) {
    return `<div class="section-head"><div><div class="eyebrow">${esc(kicker)}</div><h2>${esc(title)}</h2><p>${esc(description)}</p></div></div>`;
  }
  function getBenchmark(outcome, age) {
    const ia = bestRow(outcome, age, "Iowa");
    const us = D.state.rows.find(r => r.outcome===outcome && r.age===+age && r.period===(ia?.period || "2023-2024") && r.area===0);
    const p = D.state.pvalues[`${outcome}|${age}`];
    let cls = "unknown", label = "Comparison test not matched";
    if (p != null && ia && us) {
      if (p < .05) { cls = ia.estimate > us.estimate ? "up" : "down"; label = cls === "up" ? "Higher than U.S." : "Lower than U.S."; }
      else { cls = "same"; label = "Not significantly different"; }
    }
    return {ia,us,p,cls,label};
  }
  function overview() {
    const sud = getBenchmark("UD5IAANY",0).ia;
    const need = bestRow("STNEEDPY",0,"Iowa") || bestRow("STNEDPY2",0,"Iowa");
    const gap = bestRow("NDNOSUT",0,"Iowa") || bestRow("NDNOSUT2",0,"Iowa");
    const receive = bestRow("SUTRTPY",0,"Iowa") || bestRow("SUTRTPY2",0,"Iowa");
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
      <div class="section-head"><div><div class="eyebrow">THE CONTINUUM</div><h2>From prevention to recovery</h2><p>Explore how risk perceptions, use, clinical need, care, and recovery fit together.</p></div></div>
      <section class="journey">
        <article class="step"><div class="stepno">01 · PREVENTION</div><h3>Perceived risk</h3><p>${pct(bestRow("GRSKBNG",0,"Iowa")?.estimate)} of Iowans see great risk in heavy weekly drinking.</p></article>
        <article class="step"><div class="stepno">02 · USE</div><h3>Binge drinking</h3><p>${pct(bestRow("BNGDRK",0,"Iowa")?.estimate)} reported binge alcohol use in the past month.</p></article>
        <article class="step"><div class="stepno">03 · NEED</div><h3>Use disorder</h3><p>${pct(sud?.estimate)} had a past-year substance use disorder.</p></article>
        <article class="step"><div class="stepno">04 · ACCESS</div><h3>Treatment gap</h3><p>${pct(gap?.estimate)} of people needing treatment did not receive it.</p></article>
        <article class="step"><div class="stepno">05 · RECOVERY</div><h3>Recovery status</h3><p>National estimate: ${pct(rec.usPercent)}. Iowa estimate awaits its DAS output.</p></article>
      </section>
      <section class="split-panels">
        <article class="panel"><div class="panel-head"><div><div class="section-kicker">READ THE DATA</div><h2>What this prototype shows</h2></div><span class="source-tag">SAMHSA · NSDUH</span></div><p>State and national values come from SAMHSA’s 2023–2024 state prevalence tables and the 2021–2024 state SAE file. Trends use 1999–2019 and 2021–2024 series, with the method break kept visible. Iowa region values use 2021–2023 substate estimates.</p><p>Use the <strong>Technical</strong> switch to see intervals, periods, and outcome codes. Estimates do not measure service quality, recovery support availability, or outcomes for individual providers.</p></article>
        <article class="panel"><div class="panel-head"><div><div class="section-kicker">DATA GAP</div><h2>Recovery needs a separate estimate</h2></div><span class="source-tag">DAS OUTPUT NEEDED</span></div><div class="pending"><strong>Iowa recovery estimate is not calculated from the supplied SAE files.</strong>The prior prototype displayed 75.4%. Its Iowa DAS output and period were not supplied, so this rebuild does not present that figure as verified.</div><p>SAMHSA’s 2022–2024 report gives a national estimate of 72.8% and includes subgroup results by county type.</p></article>
      </section>`;
  }
  function continuum() {
    const age = selections.age || "0";
    const options = measureChoices(age);
    const groups = ["Prevention","Use and risk exposure","Clinical need","Co-occurring need","Access to care"];
    const blocks = groups.map(group => {
      const rows = options.filter(r => r.group === group).map(r => {
        const b = getBenchmark(r.outcome,age);
        return `<article class="measure-row"><div><h3>${esc(r.label)}</h3><small>${esc(b.ia?.period === "2024" ? "2024 only" : "2023–2024")} · ages ${esc(D.state.ageLabels[age])} <span class="technical"> · ${esc(r.outcome)}</span></small></div><div class="measure-values">${pct(b.ia?.estimate)}<span>U.S. ${pct(b.us?.estimate)}</span></div><span class="diff ${b.cls}">${esc(b.label)}</span></article>`;
      }).join("");
      if (!rows) return "";
      return `<div class="section-head"><div><div class="eyebrow">${esc(group.toUpperCase())}</div></div></div><div class="measure-list">${rows}</div>`;
    }).join("");
    root.innerHTML = `${pageHeader("ALL MEASURES","From prevention to recovery","Each measure pairs Iowa with the national estimate. Significance labels use SAMHSA’s published p-values where a matching table is available.")}
      <div class="controls"><div class="control"><label for="continuumAge">Age group</label>${ageOptions("continuumAge",age)}</div></div>
      <div class="statline"><span class="pill"><strong>Iowa</strong> · 95% interval in technical mode</span><span class="pill"><strong>United States</strong> · published direct estimate</span><span class="pill">Treatment need and receipt measures: 2024 only</span></div>
      ${blocks || '<div class="empty">No estimates are available for this age group.</div>'}`;
    $("#continuumAge").addEventListener("change",e=>{selections.age=e.target.value;continuum();});
  }
  function colorFor(v, min, max) {
    const t = max === min ? .5 : (v-min)/(max-min);
    const bins = ["#e6f1e9","#b7d9c8","#78b49d","#438b7b","#185a5b"];
    return bins[Math.min(4,Math.max(0,Math.floor(t*5)))];
  }
  function stateMap() {
    const age = selections.age || "0";
    const opts = measureChoices(age);
    if (!opts.some(r=>r.outcome===selections.measure)) selections.measure=opts[0]?.outcome || "UD5IAANY";
    const m = opts.find(r=>r.outcome===selections.measure) || opts[0];
    if (!m) { root.innerHTML = '<div class="empty">No state estimates are available for this selection.</div>'; return; }
    const period = bestRow(m.outcome,age,"Iowa")?.period || "2023-2024";
    const rows = D.state.rows.filter(r=>r.outcome===m.outcome && r.age===+age && r.period===period && r.area===2);
    const sorted=rows.slice().sort((a,b)=>b.estimate-a.estimate);
    const ia=rows.find(r=>r.state==="Iowa"), us=D.state.rows.find(r=>r.outcome===m.outcome&&r.age===+age&&r.period===period&&r.area===0);
    const bench=getBenchmark(m.outcome,age);
    const min=Math.min(...rows.map(r=>r.estimate)),max=Math.max(...rows.map(r=>r.estimate));
    const rank=sorted.findIndex(r=>r.state==="Iowa")+1;
    const tileHtml=Object.entries(tileCoords).map(([abbr,[col,row]])=>{
      const name=stateNames[abbr]; const rec=rows.find(r=>r.state===name); if(!rec)return "";
      return `<div class="tile ${abbr==='IA'?'iowa':''}" style="grid-column:${col+1};grid-row:${row+1};background:${colorFor(rec.estimate,min,max)}" aria-label="${esc(name)} ${pct(rec.estimate)}">${abbr}<span class="tooltip">${esc(name)} · ${pct(rec.estimate)} · 95% CI ${pct(rec.low)}–${pct(rec.high)}</span></div>`;
    }).join("");
    const rankHtml=sorted.map((r,i)=>`<div class="rankrow ${r.state==='Iowa'?'iowa':''}"><div class="ranknum">${i+1}</div><div>${esc(r.state)}<div class="rankbar"><i style="width:${Math.max(3,((r.estimate-min)/(max-min||1))*100)}%"></i></div></div><div class="rankvalue">${pct(r.estimate)}</div></div>`).join("");
    root.innerHTML=`${pageHeader("50 STATES AND DC",`${titleCase(m.label)}: where Iowa stands`,"Select a measure and age group to see Iowa against state and national estimates.")}
      <div class="controls"><div class="control"><label for="stateMeasure">Measure</label><select id="stateMeasure">${opts.map(o=>`<option value="${esc(o.outcome)}" ${o.outcome===m.outcome?'selected':''}>${esc(titleCase(o.label))}</option>`).join("")}</select></div><div class="control"><label for="stateAge">Age group</label>${ageOptions("stateAge",age)}</div></div>
      <div class="statline"><span class="pill"><strong>Iowa</strong> ${pct(ia?.estimate)}</span><span class="pill"><strong>United States</strong> ${pct(us?.estimate)}</span><span class="pill"><strong>Iowa rank</strong> ${rank} of ${rows.length}</span><span class="diff ${bench.cls}">${esc(bench.label)}${bench.p!=null?` · p=${(+bench.p).toFixed(3)}`:""}</span></div>
      <div class="map-and-rank"><article class="panel"><div class="panel-head"><div><div class="section-kicker">STATE ESTIMATES · ${esc(period)}</div><h2>Map</h2></div><span class="source-tag">95% intervals</span></div><div class="chartbox"><div class="tilemap" role="img" aria-label="Tile map of state prevalence estimates">${tileHtml}</div><div class="maplegend"><span style="background:#e6f1e9"></span><span style="background:#b7d9c8"></span><span style="background:#78b49d"></span><span style="background:#438b7b"></span><span style="background:#185a5b"></span><small>${pct(min)} to ${pct(max)}</small></div></div><p>Color shows the estimate range; it does not indicate statistical significance. Iowa is outlined.</p></article>
      <article class="panel"><div class="panel-head"><div><div class="section-kicker">RANKED ESTIMATES</div><h2>All states</h2></div><span class="source-tag">High to low</span></div><div class="ranklist">${rankHtml}</div></article></div>
      <div class="technical subnote">Outcome: ${esc(m.outcome)} · Age code: ${esc(age)} · Estimates and intervals are SAMHSA small-area estimates; the U.S. value is direct.</div>`;
    $("#stateMeasure").addEventListener("change",e=>{selections.measure=e.target.value;stateMap();});
    $("#stateAge").addEventListener("change",e=>{selections.age=e.target.value;stateMap();});
  }
  function parseStart(period){const match=String(period).match(/^(\d{4})/);return match?+match[1]:null;}
  function trendChart(outcome, age) {
    const rows=D.trends.rows.filter(r=>r.outcome===outcome&&r.age===+age&&["Iowa","National"].includes(r.geography));
    const periods=[...new Set(rows.map(r=>r.period))].sort((a,b)=>(parseStart(a)||0)-(parseStart(b)||0));
    if(!rows.length)return '<div class="empty">No historical series is available for this measure and age group.</div>';
    const points=rows.map(r=>({...r,x:(parseStart(r.period)||0)+.5}));
    const min=Math.max(0,Math.floor(Math.min(...points.map(p=>p.low))-2));
    const max=Math.min(100,Math.ceil(Math.max(...points.map(p=>p.high))+2));
    const W=800,H=340,L=52,R=18,T=18,B=42, x=(v)=>L+(v-1999)/(2024-1999)*(W-L-R), y=(v)=>T+(max-v)/(max-min)*(H-T-B);
    const yTicks=Array.from({length:5},(_,i)=>min+(max-min)*i/4);
    const grids=yTicks.map(v=>`<line x1="${L}" y1="${y(v)}" x2="${W-R}" y2="${y(v)}" class="gridline"/><text x="${L-9}" y="${y(v)+3}" text-anchor="end" class="axis-label">${v.toFixed(0)}%</text>`).join("");
    const oldMax=Math.max(...points.filter(p=>p.x<2020).map(p=>p.x));
    const newMin=Math.min(...points.filter(p=>p.x>2020).map(p=>p.x));
    const lines=["Iowa","National"].map((geo,idx)=>{
      const arr=points.filter(p=>p.geography===geo).sort((a,b)=>a.x-b.x);
      const color=idx===0?"var(--teal)":"#d3a642";
      return arr.map(p=>`<g><line x1="${x(p.x)}" y1="${y(p.low)}" x2="${x(p.x)}" y2="${y(p.high)}" stroke="${color}" stroke-opacity=".34"/><circle cx="${x(p.x)}" cy="${y(p.estimate)}" r="3.5" fill="${color}"/><title>${esc(geo)} ${esc(p.period)}: ${pct(p.estimate)} (${pct(p.low)}–${pct(p.high)})</title></g>`).join("");
    }).join("");
    const paths=["Iowa","National"].map((geo,idx)=>{
      const arr=points.filter(p=>p.geography===geo).sort((a,b)=>a.x-b.x);
      const segments=[arr.filter(p=>p.x<2020),arr.filter(p=>p.x>2020)];
      return segments.filter(seg=>seg.length>1).map(seg=>`<path d="${seg.map((p,i)=>`${i?'L':'M'}${x(p.x)},${y(p.estimate)}`).join(" ")}" class="${idx===0?'series-iowa':'series-us'}"/>`).join("");
    }).join("");
    const breakX=(x((oldMax+newMin)/2));
    return `<div class="chartbox"><p class="chart-title">Annual average percentage · age ${esc(D.state.ageLabels[age])}</p><svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Historical trend for ${esc(titleCase(rows[0].label))}">${grids}<line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" class="axis"/><line x1="${breakX}" y1="${T}" x2="${breakX}" y2="${H-B}" stroke="#8ca0a0" stroke-dasharray="4 5"/><text x="${breakX+6}" y="${T+12}" class="axis-label">2020 method break</text><text x="${L}" y="${H-12}" class="axis-label">1999</text><text x="${x(2010)}" y="${H-12}" class="axis-label">2010</text><text x="${x(2024)}" y="${H-12}" text-anchor="end" class="axis-label">2024</text>${paths}${lines}</svg><div class="legend"><span><i class="swatch"></i>Iowa</span><span><i class="swatch us"></i>United States</span><span><i class="swatch break"></i>Series not joined across method change</span></div></div>`;
  }
  function trends() {
    const rows=D.trends.rows.filter(r=>r.age===0);
    const map=new Map();
    rows.forEach(r=>map.set(r.outcome,r));
    const options=[...map.values()].sort((a,b)=>a.label.localeCompare(b.label));
    if(!options.some(r=>r.outcome===selections.trend)) selections.trend=options[0]?.outcome;
    const selected=options.find(r=>r.outcome===selections.trend);
    root.innerHTML=`${pageHeader("2000–2024","Two decades of change","Historical Iowa estimates beside the U.S. A break marks the 2020 redesign and the years without comparable estimates.")}
      <div class="controls"><div class="control"><label for="trendMeasure">Measure</label><select id="trendMeasure">${options.map(o=>`<option value="${esc(o.outcome)}" ${o.outcome===selected?.outcome?'selected':''}>${esc(titleCase(o.label))}</option>`).join("")}</select></div></div>
      ${selected?trendChart(selected.outcome,0):'<div class="empty">Historical series unavailable.</div>'}
      <div class="callout" style="margin-top:16px"><strong>Interpret with care.</strong> SAMHSA changed NSDUH data collection and estimation methods beginning in 2021. The chart deliberately leaves a gap; it does not support a continuous trend across that break.</div>
      <div class="technical subnote">Series assembled only where the same outcome code appears in both supplied state SAE files. Periods: 1999–2019 and pooled 2021–2024 estimates.</div>`;
    $("#trendMeasure").addEventListener("change",e=>{selections.trend=e.target.value;trends();});
  }
  function regionChart(measure) {
    const rows=D.regions.rows.filter(r=>r.measure===measure);
    if(!rows.length)return '<div class="empty">No Iowa substate estimates are available for this measure.</div>';
    const rowState=rows.find(r=>r.group===3), regions=rows.filter(r=>r.group===4).sort((a,b)=>a.region.localeCompare(b.region,undefined,{numeric:true}));
    const min=Math.max(0,Math.floor(Math.min(...rows.map(r=>r.low))-2)),max=Math.min(100,Math.ceil(Math.max(...rows.map(r=>r.high))+2));
    const place=(n)=>Math.max(0,Math.min(100,(n-min)/(max-min||1)*100));
    const all=[...(rowState?[{...rowState,region:"Iowa statewide",state:true}]:[]),...regions];
    const rowsHtml=all.map(r=>{const sig=r.pvalue_vs_iowa!=null&&r.pvalue_vs_iowa<.05;const sigText=r.state?"State reference":r.pvalue_vs_iowa==null?"Test unavailable":sig?"Different from Iowa":"Similar to Iowa";return `<div class="region-row ${r.state?'state':''} ${sig?'sig':''}"><div class="region-name">${esc(r.region)}</div><div class="region-track"><i class="ci" style="left:${place(r.low)}%;width:${Math.max(1,place(r.high)-place(r.low))}%"></i><i class="mark" style="left:${place(r.estimate)}%"></i></div><div class="region-value">${pct(r.estimate)}<small class="technical">${esc(sigText)}${r.pvalue_vs_iowa!=null?` · p=${(+r.pvalue_vs_iowa).toFixed(3)}`:""}</small></div></div>`;}).join("");
    return `<div class="chartbox"><p class="chart-title">Estimate with 95% interval · p-values compare each substate region with Iowa statewide · 2021–2023</p><div class="region-list">${rowsHtml}</div><div class="legend"><span><i class="swatch" style="background:var(--gold)"></i>Iowa statewide</span><span><i class="swatch" style="background:var(--coral)"></i>Different from Iowa, p&lt;.05</span><span><i class="swatch"></i>Not significant or no matched test</span></div><div class="maplegend"><small>${pct(min)}</small><span></span><small>${pct(max)}</small></div></div>`;
  }
  function regionMap(measure) {
    const rows=D.regions.rows.filter(r=>r.measure===measure&&r.group===4);
    if(!rows.length||!D.regionGeo?.features?.length)return '<div class="empty">Iowa region boundary geometry is unavailable.</div>';
    const byRegion=new Map(rows.map(r=>[r.region,r]));
    const features=D.regionGeo.features;
    const coords=features.flatMap(f=>f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates).flat(2);
    const xs=coords.map(p=>p[0]*Math.cos(42*Math.PI/180)),ys=coords.map(p=>p[1]);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const W=480,H=370,P=18,s=Math.min((W-2*P)/(maxX-minX),(H-2*P)/(maxY-minY));
    const project=([lon,lat])=>[P+(lon*Math.cos(42*Math.PI/180)-minX)*s,P+(maxY-lat)*s];
    const pathOf=g=>(g.type==="Polygon"?[g.coordinates]:g.coordinates).map(poly=>poly.map(ring=>"M"+ring.map(c=>project(c).map(v=>v.toFixed(1)).join(",")).join("L")+"Z").join("")).join("");
    const low=Math.min(...rows.map(r=>r.estimate)),high=Math.max(...rows.map(r=>r.estimate));
    const color=(n)=>{const a=[234,243,237],b=[39,112,84],t=Math.max(0,Math.min(1,(n-low)/(high-low||1)));return `rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(",")})`;};
    const labels=features.map(f=>{
      const r=byRegion.get(f.properties.region);if(!r)return "";
      const polys=f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates;
      const ring=polys.sort((a,b)=>b[0].length-a[0].length)[0][0];
      const pts=ring.map(project),cx=pts.reduce((a,p)=>a+p[0],0)/pts.length,cy=pts.reduce((a,p)=>a+p[1],0)/pts.length;
      return `<g><path tabindex="0" role="img" aria-label="${esc(r.region)}: ${pct(r.estimate)}, 95% interval ${pct(r.low)} to ${pct(r.high)}" d="${pathOf(f.geometry)}" fill="${color(r.estimate)}" stroke="#fff" stroke-width="1.6"><title>${esc(r.region)}: ${pct(r.estimate)} (${pct(r.low)}–${pct(r.high)})</title></path><text x="${cx.toFixed(1)}" y="${(cy-3).toFixed(1)}" text-anchor="middle" class="map-label">${esc(r.region.replace("Region ","R"))}</text><text x="${cx.toFixed(1)}" y="${(cy+12).toFixed(1)}" text-anchor="middle" class="map-value">${(+r.estimate).toFixed(1)}%</text></g>`;
    }).join("");
    return `<div class="region-map-wrap"><svg class="region-map" viewBox="0 0 ${W} ${H}" role="group" aria-label="Map of Iowa’s seven NSDUH substate regions with ${esc(rows[0].label)} estimates">${labels}</svg><div class="map-scale"><span>${pct(low)}</span><i></i><span>${pct(high)}</span></div><p class="chart-title">Regions shaded from lower to higher estimate. Hover over or tab to a region for its 95% interval.</p></div>`;
  }
  function regions() {
    const map=new Map(); D.regions.rows.forEach(r=>map.set(r.measure,r));
    const opts=[...map.values()].sort((a,b)=>a.label.localeCompare(b.label));
    if(!opts.some(r=>r.measure===selections.region)) selections.region=opts.find(r=>r.label.toLowerCase().includes("substance use disorder"))?.measure||opts[0]?.measure;
    const selected=opts.find(r=>r.measure===selections.region);
    root.innerHTML=`${pageHeader("IOWA’S SEVEN SUBSTATE REGIONS","Inside Iowa","SAMHSA’s 2021–2023 estimates let you compare seven substate regions with Iowa’s statewide value.")}
      <div class="controls"><div class="control"><label for="regionMeasure">Measure</label><select id="regionMeasure">${opts.map(o=>`<option value="${esc(o.measure)}" ${o.measure===selected?.measure?'selected':''}>${esc(titleCase(o.label))}</option>`).join("")}</select></div></div>
      <div class="map-and-rank region-map-grid"><article class="panel"><div class="panel-head"><div><div class="section-kicker">SUBSTATE ESTIMATES</div><h2>${esc(titleCase(selected?.label||""))}</h2></div><span class="source-tag">2021–2023</span></div>${selected?regionMap(selected.measure):'<div class="empty">Regional estimates unavailable.</div>'}<p>Estimates are modeled small-area estimates; intervals may be wide. The statewide comparison is shown alongside the map.</p><p class="technical"><a href="https://www.samhsa.gov/data/report/2021-2023-nsduh-substate-region-shapefile" target="_blank" rel="noreferrer">SAMHSA’s official 2021–2023 region boundary file and description</a>.</p></article>
      <article class="panel"><div class="panel-head"><div><div class="section-kicker">REGIONS COMPARED WITH IOWA</div><h2>${esc(titleCase(selected?.label||""))}</h2></div></div>${selected?regionChart(selected.measure):'<div class="empty">Regional estimates unavailable.</div>'}<p>Use the published p-values for comparisons with the statewide estimate. A difference in map color is descriptive and does not establish a statistically significant difference.</p></article></div>
      <div class="split-panels"><article class="panel"><div class="panel-head"><div><div class="section-kicker">WHAT NSDUH CANNOT TELL US</div><h2>Questions for local data</h2></div></div><p>NSDUH provides a population baseline. It does not describe local service capacity, wait times, peer support availability, recovery housing, or individual outcomes.</p><div class="callout"><strong>Use regional differences as signals for follow-up.</strong> Pair these estimates with county-level service inventories, provider and RCO input, and lived-experience evidence. A prevalence difference does not identify what intervention would change it.</div></article>
      <article class="panel"><div class="panel-head"><div><div class="section-kicker">BOUNDARY SOURCE</div><h2>SAMHSA substate geography</h2></div></div><p>The map uses Iowa’s Region 1–7 polygons extracted from SAMHSA’s 2021–2023 national substate shapefile. The geometry is drawn from the official shapefile rather than reconstructed from the region definition map.</p><p class="technical">Only Iowa’s polygons are included in this site’s GeoJSON. The full national shapefile archive remains a separate source file; see SAMHSA’s release page for the archive and metadata.</p></article></div>
      <div class="technical subnote">Source: SAMHSA NSDUH 2021–2023 substate percentage tables. Substate estimates are not directly interchangeable with 2023–2024 state estimates.</div>`;
    $("#regionMeasure").addEventListener("change",e=>{selections.region=e.target.value;regions();});
  }
  function about() {
    root.innerHTML=`${pageHeader("ABOUT THIS REBUILD","Sources, methods, and limits","A static, data-driven dashboard assembled from published aggregate NSDUH products.")}
      <div class="about-grid"><article class="panel"><h3>Data used</h3><div class="source-list">
        <div class="source-item"><strong>State prevalence and total estimates · 2023–2024</strong><span>Uploaded SAMHSA tables and state SAE file; 2024-only treatment indicators are identified.</span><br><a href="https://www.samhsa.gov/data/data-we-collect/nsduh-national-survey-drug-use-and-health/state-releases/2023-2024" target="_blank" rel="noreferrer">SAMHSA state release</a></div>
        <div class="source-item"><strong>Historical state estimates · 1999–2019 and 2021–2024</strong><span>Two uploaded Stata state SAE extracts. The method break is not interpolated.</span></div>
        <div class="source-item"><strong>Substate estimates · 2021–2023</strong><span>Uploaded percentage tables; age-group and p-value workbooks are retained as supporting sources.</span><br><a href="https://www.samhsa.gov/data/data-we-collect/nsduh-national-survey-drug-use-and-health/substate-releases/2021-2023" target="_blank" rel="noreferrer">SAMHSA substate release</a></div>
        <div class="source-item"><strong>Recovery among adults · 2022–2024</strong><span>Published national estimate is 72.8%; the Iowa DAS tabulation is not included in these aggregate files.</span><br><a href="https://www.samhsa.gov/data/report/nsduh-22-24-adult-recovery-mental-health-issue-or-drug-alcohol-problem" target="_blank" rel="noreferrer">SAMHSA recovery report</a></div>
      </div></article>
      <article class="panel"><h3>How to read estimates</h3><ul><li>State and substate estimates are model-based small-area estimates. The national estimate is direct.</li><li>Use published p-values for statistical comparisons. Interval overlap alone is not a significance test.</li><li>Prevalence is context for planning; it does not establish service access, quality, or effectiveness.</li><li>Survey coverage excludes some populations, including people in institutional group settings and people without a fixed address outside shelters.</li></ul><h3>Recovery estimate status</h3><p>The previous prototype showed 75.4% for Iowa and 73.7% for the U.S. The current SAMHSA 2022–2024 report gives 72.8% nationally. Those figures need a period and source reconciliation before the Iowa estimate is restored.</p><div class="pending"><strong>Pending:</strong> Iowa recovery DAS output with its population, denominator, period, and estimate definition.</div></article>
      <article class="panel"><h3>Rebuild and deploy</h3><p>This is a static GitHub Pages site. It has no server dependency. Build the JSON using the supplied script, then publish the project root as the Pages source.</p><pre><code>python scripts/build_data.py --source-dir source_data --out-dir data</code></pre><p>For a local preview, serve the project folder over HTTP rather than opening the HTML directly:</p><pre><code>python -m http.server 8000</code></pre></article>
      <article class="panel"><h3>Technical choices</h3><ul><li>State estimates use pooled 2023–2024 where available; single-year 2024 treatment need/receipt items are labeled.</li><li>Substate charts use SAMHSA’s 2021–2023 release.</li><li>Trend series are limited to outcome codes present in both supplied state SAE extracts; pre-2020 and post-2020 segments remain separate.</li><li>When a p-value cannot be matched to an outcome and age group, the interface says that the comparison test was not matched.</li></ul><p class="technical">Generated data files contain published aggregate estimates only. No restricted-use microdata or respondent-level records are included.</p></article></div>`;
  }
  const renderers={overview,continuum,states:stateMap,trends,regions,about};
  function render() {
    page=renderers[page]?page:"overview";
    $$(".navitem").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
    document.body.classList.toggle("tech",technical);
    renderers[page]();
    history.replaceState(null,"",`#${page}`);
  }
  async function start() {
    const [state,trends,regions,recovery,regionGeo]=await Promise.all(["state.json","trends.json","regions.json","recovery.json","iowa_regions.geojson"].map(file=>fetch(`data/${file}`).then(r=>{if(!r.ok)throw new Error(`${file}: ${r.status}`);return r.json();})));
    D={state,trends,regions,recovery,regionGeo};
    render();
    $$(".navitem").forEach(b=>b.addEventListener("click",()=>{page=b.dataset.page;render();}));
    $("#plainMode").addEventListener("click",()=>{technical=false;$("#plainMode").classList.add("selected");$("#technicalMode").classList.remove("selected");render();});
    $("#technicalMode").addEventListener("click",()=>{technical=true;$("#technicalMode").classList.add("selected");$("#plainMode").classList.remove("selected");render();});
    window.addEventListener("hashchange",()=>{const target=location.hash.slice(1);if(renderers[target]){page=target;render();}});
  }
  start().catch(err=>{console.error(err);root.innerHTML=`<div class="empty"><strong>Dashboard data could not be loaded.</strong><br>${esc(err.message)}<br><br>Run a local HTTP server from this folder before opening the page.</div>`;});
})();
