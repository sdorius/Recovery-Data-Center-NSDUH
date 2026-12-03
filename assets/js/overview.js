/* overview.js: hero sentence, headline tiles, and the five-step continuum strip. */
(async () => {
  const { load, $, esc, pct, ci, people, pval, badge, ageShort } = RDC;
  const [ms, states, rec, meta] = await Promise.all([
    load("measures.json"), load("states.json"), load("recovery.json"), load("meta.json")]);
  const M = Object.fromEntries(ms.map((m) => [m.id, m]));
  const das = (geo, m) => rec.das.find((d) => d.geo === geo && d.measure === m);
  const rank = (id) => {
    const m = M[id];
    const rows = states[id][m.age].filter((r) => r.type === "state");
    return { r: rows.findIndex((r) => r.geo === "Iowa") + 1, n: rows.length };
  };

  const sud = M.D1, need = M.T1, gap = M.T3, rx = M.T2, risk = M.P4, binge = M.U2, ami = M.M4;
  const recIA = das("Iowa", "in_recovery"), recUS = das("Total U.S.", "in_recovery");
  const prob = das("Iowa", "ever_problem");
  const rk = rank("P4");

  $("#hero-plain").innerHTML =
    `About <b>${people(sud.iowa.n_k)}</b> Iowans aged 12 and older had a substance use disorder in 2023–24. ` +
    `Roughly <b>${Math.round(gap.iowa.est / 10)} in 10</b> people who needed treatment did not get it. ` +
    `And about <b>3 in 4</b> adults who ever had a drug or alcohol problem say they are in recovery.`;
  $("#hero-tech").innerHTML =
    `SUD, past year, 12+: ${pct(sud.iowa.est)} (95% CI ${ci(sud.iowa.lo, sud.iowa.hi)}), U.S. ${pct(sud.us.est)}, ${pval(sud.p_us)}. ` +
    `Did not receive SUD treatment among those needing it (2024): ${pct(gap.iowa.est)} (${ci(gap.iowa.lo, gap.iowa.hi)}). ` +
    `In recovery or recovered (DAS, adults with a lifetime problem): ${pct(recIA.pct)} (${ci(recIA.lo, recIA.hi)}), U.S. ${pct(recUS.pct)}.`;

  const tile = (cls, k, v, unit, s, t) =>
    `<div class="tile ${cls}"><span class="k">${k}</span><span class="v">${v}${unit ? `<small>${unit}</small>` : ""}</span>` +
    `<span class="s">${s}</span><span class="t tech">${t}</span></div>`;
  $("#tiles").innerHTML = [
    tile("slate", "Substance use disorder", pct(sud.iowa.est), "", `about ${people(sud.iowa.n_k)} people aged 12+`,
      `95% CI ${ci(sud.iowa.lo, sud.iowa.hi)} · U.S. ${pct(sud.us.est)} · ${pval(sud.p_us)} · Table ${sud.table}`),
    tile("slate", "Needed SUD treatment", pct(need.iowa.est), "", `about ${people(need.iowa.n_k)} people, 2024`,
      `95% CI ${ci(need.iowa.lo, need.iowa.hi)} · U.S. ${pct(need.us.est)} · ${pval(need.p_us)} · Table ${need.table}`),
    tile("slate", "Needed it, did not get it", pct(gap.iowa.est), "", `of people who needed SUD treatment`,
      `95% CI ${ci(gap.iowa.lo, gap.iowa.hi)} · U.S. ${pct(gap.us.est)} · ${pval(gap.p_us)} · Table ${gap.table}`),
    tile("accent", "In recovery or recovered", pct(recIA.pct), "", `about ${recIA.people.toLocaleString("en-US")} adults`,
      `95% CI ${ci(recIA.lo, recIA.hi)} · U.S. ${pct(recUS.pct)} · DAS CASURCVR, 2023–24`)
  ].join("");

  const step = (n, title, big, text, tech, href) =>
    `<div class="step"><span class="n">${n}</span><h3>${title}</h3><span class="big">${big}</span>` +
    `<p class="plain">${text}</p><p class="cap tech">${tech}</p><a href="${href}">Details →</a></div>`;
  $("#journey").innerHTML = [
    step("1 · Prevention", "Perceived risk", pct(risk.iowa.est),
      `see great risk in heavy weekly drinking. Iowa ranks <b>${rk.r} of ${rk.n}</b>, among the lowest.`,
      `${esc(risk.label)}, ${ageShort[risk.age]}: CI ${ci(risk.iowa.lo, risk.iowa.hi)}; U.S. ${pct(risk.us.est)}; ${pval(risk.p_us)}. ${badge(risk.vs_us)}`,
      "states.html#m=P4"),
    step("2 · Use", "Binge drinking", pct(binge.iowa.est),
      `of Iowans 12+ binge drank in the past month, more than the U.S. (${pct(binge.us.est, 0)}).`,
      `Past month, ${ageShort[binge.age]}: CI ${ci(binge.iowa.lo, binge.iowa.hi)}; ${pval(binge.p_us)}. ${badge(binge.vs_us)}`,
      "states.html#m=U2"),
    step("3 · Need", "Use disorder", pct(sud.iowa.est),
      `had a substance use disorder. ${pct(ami.iowa.est)} of adults had one alongside a mental illness.`,
      `SUD 12+ ${badge(sud.vs_us)} Co-occurring SUD + AMI, 18+: ${pct(ami.iowa.est)} (${ci(ami.iowa.lo, ami.iowa.hi)}) ${badge(ami.vs_us)}`,
      "continuum.html#clinical"),
    step("4 · Access", "Treatment gap", pct(gap.iowa.est),
      `of those who needed treatment did not receive it. ${pct(rx.iowa.est)} of all Iowans 12+ received some.`,
      `2024 only, 12+: CI ${ci(gap.iowa.lo, gap.iowa.hi)}; U.S. ${pct(gap.us.est)}; ${pval(gap.p_us)}. ${badge(gap.vs_us)}`,
      "states.html#m=T3"),
    step("5 · Recovery", "In recovery", pct(recIA.pct),
      `of the ${pct(prob.pct, 0)} of adults who ever had a problem consider themselves in recovery.`,
      `DAS restricted file, 2023–24; CI ${ci(recIA.lo, recIA.hi)}; U.S. ${pct(recUS.pct)}. Not in SAE tables.`,
      "regions.html#gaps")
  ].join("");

  $("#cap").innerHTML = `<b>Sources:</b> ${esc(meta.sources.state)}; ${esc(meta.sources.recovery)}. Built ${meta.built}; ${meta.checks_passed} of ${meta.checks} validation checks passed.`;
})();
