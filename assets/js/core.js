/* core.js: shared data loading, formatting, tooltip and the Plain/Technical toggle. */
const RDC = (() => {
  const cache = {};
  const load = (name) => cache[name] ||= fetch(`assets/data/${name}`).then((r) => {
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    return r.json();
  });

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const pct = (v, d = 1) => (v == null ? "–" : `${(+v).toFixed(d)}%`);
  const ci = (lo, hi) => (lo == null ? "" : `${(+lo).toFixed(1)}–${(+hi).toFixed(1)}`);
  // counts arrive in thousands; round to the nearest 5,000 like SAMHSA's own reports
  const people = (k) => {
    if (k == null) return "–";
    const n = k * 1000;
    const r = n >= 100000 ? Math.round(n / 5000) * 5000 : Math.round(n / 1000) * 1000;
    return r.toLocaleString("en-US");
  };
  const pval = (p) => (p == null ? "not tested" : p < 0.001 ? "p < .001" : `p = ${p.toFixed(3).replace(/^0/, "")}`);
  const ageLab = { "12p": "12 or older", "1217": "12 to 17", "1825": "18 to 25", "26p": "26 or older", "18p": "18 or older", "1220": "12 to 20" };
  const ageShort = { "12p": "12+", "1217": "12–17", "1825": "18–25", "26p": "26+", "18p": "18+", "1220": "12–20" };
  const vsText = { higher: "Higher than U.S.", lower: "Lower than U.S.", similar: "Similar to U.S.", "not tested": "Not tested" };
  const badge = (vs) => `<span class="badge ${vs === "not tested" ? "nt" : vs}">${vsText[vs] || vs}</span>`;
  const periodLab = (m) => (m.period && m.period !== "Current" ? m.period.toLowerCase() : "");

  /* tooltip */
  let tip;
  const showTip = (html, ev) => {
    tip ||= document.body.appendChild(Object.assign(document.createElement("div"), { className: "tip", role: "status" }));
    tip.innerHTML = html;
    tip.style.opacity = 1;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
    if (y + h > innerHeight - 8) y = ev.clientY - h - 14;
    tip.style.left = `${x}px`; tip.style.top = `${y}px`;
  };
  const hideTip = () => tip && (tip.style.opacity = 0);
  // any element with data-tip gets the tooltip
  document.addEventListener("pointermove", (ev) => {
    const t = ev.target.closest?.("[data-tip]");
    t ? showTip(t.dataset.tip, ev) : hideTip();
  });
  document.addEventListener("pointerleave", hideTip);

  /* Plain / Technical */
  const setView = (v) => {
    document.body.classList.toggle("view-tech", v === "tech");
    $$(".rdc-view button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === v)));
    try { localStorage.setItem("rdc-view", v); } catch (e) { /* private mode */ }
    document.dispatchEvent(new CustomEvent("rdc:view", { detail: v }));
  };
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest(".rdc-view button");
    if (b) setView(b.dataset.view);
  });
  document.addEventListener("DOMContentLoaded", () => {
    let v = "plain";
    try { v = localStorage.getItem("rdc-view") || "plain"; } catch (e) { /* ignore */ }
    setView(v);
  });

  /* linear scale */
  const scale = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);
  const niceMax = (v) => {
    const steps = [1, 2, 2.5, 5, 10];
    const mag = 10 ** Math.floor(Math.log10(v || 1));
    return steps.map((s) => s * mag).find((s) => s >= v) || 10 * mag;
  };
  const ticks = (max, n = 4) => {
    const step = niceMax(max / n);
    const out = [];
    for (let t = 0; t <= max + 1e-9; t += step) out.push(+t.toFixed(6));
    return out;
  };

  /* sequential slate ramp for maps (light -> dark) */
  const RAMP = ["#e8eef5", "#c3d3e5", "#93afcf", "#6385b0", "#3d5a80", "#253a57"];
  const rampColor = (v, lo, hi) => {
    if (v == null) return "#f4f6f9";
    const t = Math.max(0, Math.min(0.999, (v - lo) / (hi - lo || 1)));
    return RAMP[Math.floor(t * RAMP.length)];
  };
  const inkOn = (fill) => (RAMP.indexOf(fill) >= 3 ? "#ffffff" : "#1b1f24");

  const qs = () => new URLSearchParams(location.hash.slice(1));
  const setQs = (obj) => history.replaceState(null, "", `#${new URLSearchParams(obj)}`);

  const measureOptions = (ms, sel, filter = () => true) => {
    let html = "", stage = "";
    ms.filter(filter).forEach((m) => {
      if (m.stage !== stage) { if (stage) html += "</optgroup>"; stage = m.stage; html += `<optgroup label="${esc(stage)}">`; }
      html += `<option value="${m.id}"${m.id === sel ? " selected" : ""}>${esc(m.label)}${m.population.startsWith("12-20") ? " (ages 12–20)" : ""}</option>`;
    });
    return html + "</optgroup>";
  };

  return { load, $, $$, esc, pct, ci, people, pval, ageLab, ageShort, vsText, badge, periodLab,
           scale, niceMax, ticks, RAMP, rampColor, inkOn, qs, setQs, measureOptions, showTip, hideTip };
})();
