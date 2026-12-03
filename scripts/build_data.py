#!/usr/bin/env python3
"""Build the static JSON used by the Iowa Recovery Data Center dashboard.

Place the SAMHSA aggregate files in source_data/ (or pass --source-dir).
The script never reads respondent-level records.
"""

from __future__ import annotations

import argparse
import json
import math
import re
from difflib import SequenceMatcher
from pathlib import Path

import pandas as pd
from openpyxl import load_workbook


AGE_LABELS = {
    0: "12 or older",
    1: "12–17",
    2: "18–25",
    3: "26 or older",
    4: "18 or older",
    5: "12–20",
}
AGE_TITLE = {
    "12 or older": 0,
    "12 or older": 0,
    "12 to 17": 1,
    "18 to 25": 2,
    "26 or older": 3,
    "18 or older": 4,
    "12 to 20": 5,
}
TREND_PERIODS = {
    "1999-2000", "2000-2001", "2002-2003", "2003-2004", "2004-2005",
    "2005-2006", "2006-2007", "2007-2008", "2008-2009", "2009-2010",
    "2010-2011 (updated)", "2011-2012", "2012-2013", "2013-2014",
    "2014-2015", "2015-2016", "2016-2017", "2017-2018", "2018-2019",
    "2021-2022", "2022-2023", "2023-2024",
}


def clean(value):
    if value is None:
        return None
    if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
        return None
    if hasattr(value, "item"):
        value = value.item()
    if isinstance(value, float):
        return round(value, 8)
    return value


def slug(value):
    return re.sub(r"[^a-z0-9]+", "-", str(value).lower()).strip("-")


def category(name):
    s = name.lower()
    if "risk" in s or "perception" in s or "first use" in s:
        return "Prevention"
    if "treatment" in s or "need" in s or "receive" in s:
        return "Access to care"
    if "mental illness" in s or "suicide" in s or "depressive" in s or "sud and" in s:
        return "Co-occurring need"
    if "disorder" in s or "sud" in s:
        return "Clinical need"
    return "Use and risk exposure"


def nice(value):
    return str(value or "").replace("–", "-").strip()


def file_one(root: Path, pattern: str) -> Path:
    found = sorted(root.glob(pattern))
    if not found:
        raise FileNotFoundError(f"Missing input matching {pattern!r} in {root}")
    return found[0]


def state_records(path: Path):
    df = pd.read_stata(path, convert_categoricals=False)
    df = df[df["pyearnm"].isin(["2023-2024", "2024"])].copy()
    # Keep one canonical record when SAMHSA has duplicate codes for the same
    # published measure, age, place, and period.
    df["dup_rank"] = df["outcome"].astype(str).str.endswith("2").astype(int)
    df = df.sort_values("dup_rank").drop_duplicates(
        ["pyearnm", "area", "stname", "agegrp", "outname"], keep="first"
    )
    rows = []
    measure_names = {}
    fips = {}
    for r in df.itertuples(index=False):
        outcome = str(r.outcome)
        label = str(r.outname).strip().capitalize()
        measure_names.setdefault(outcome, label)
        if float(r.area) == 2 and str(r.stname) not in {"National", "Northeast", "Midwest", "South", "West"}:
            fips[str(r.stname)] = int(r.state)
        rows.append({
            "outcome": outcome,
            "label": label,
            "group": category(label),
            "period": str(r.pyearnm),
            "area": int(r.area),
            "state": str(r.stname),
            "fips": int(r.state) if not pd.isna(r.state) else None,
            "age": int(r.agegrp),
            "estimate": clean(float(r.BSAE) * 100),
            "low": clean(float(r.low_sae) * 100),
            "high": clean(float(r.up_sae) * 100),
            "total_thousands": clean(r.est_total),
            "population": clean(r.pop),
        })
    return rows, measure_names, fips


def trend_records(old_path: Path, new_path: Path):
    old = pd.read_stata(old_path, convert_categoricals=False)
    new = pd.read_stata(new_path, convert_categoricals=False)
    common = set(old.outcome.astype(str)) & set(new.outcome.astype(str))
    # The identical outcome code is the conservative crosswalk. The 2020
    # methodology discontinuity remains explicit in the interface.
    label_map = {}
    for _, row in new.drop_duplicates("outcome").iterrows():
        label_map[str(row.outcome)] = str(row.outname).strip().capitalize()
    keep_states = {"Iowa", "National"}
    old = old[(old.outcome.astype(str).isin(common)) & old.stname.isin(keep_states)].copy()
    new = new[(new.outcome.astype(str).isin(common)) & new.stname.isin(keep_states)].copy()
    both = pd.concat([old, new], ignore_index=True)
    both = both[both.pyearnm.isin(TREND_PERIODS)].copy()
    both = both.sort_values("pyearnm").drop_duplicates(
        ["outcome", "stname", "agegrp", "pyearnm"], keep="last"
    )
    out = []
    for r in both.itertuples(index=False):
        out.append({
            "outcome": str(r.outcome),
            "label": label_map.get(str(r.outcome), str(r.outname).strip().capitalize()),
            "period": str(r.pyearnm),
            "geography": str(r.stname),
            "age": int(r.agegrp),
            "estimate": clean(float(r.BSAE) * 100),
            "low": clean(float(r.low_sae) * 100),
            "high": clean(float(r.up_sae) * 100),
        })
    return out


def state_pvalues(path: Path, measure_names):
    wb = load_workbook(path, read_only=True, data_only=True)
    normalized = {k: re.sub(r"[^a-z0-9]+", " ", v.lower()).strip() for k, v in measure_names.items()}
    result = {}
    matched = 0
    for sheet in wb.worksheets:
        if sheet.title == "TOC":
            continue
        iterator = sheet.iter_rows(values_only=True)
        first = next(iterator, ())
        title = str(first[0] or "") if first else ""
        metric = re.sub(r"^Table\s+[\d.]+\.\s*", "", title, flags=re.I)
        metric = re.sub(r";\s*P Values.*$", "", metric, flags=re.I)
        metric = re.sub(r":?\s*Among People Aged.*$", "", metric, flags=re.I)
        metric_norm = re.sub(r"[^a-z0-9]+", " ", metric.lower()).strip()
        candidates = sorted(
            ((SequenceMatcher(None, metric_norm, v).ratio(), k) for k, v in normalized.items()),
            reverse=True,
        )
        if not candidates or candidates[0][0] < 0.82:
            continue
        outcome = candidates[0][1]
        age_match = re.search(r"Aged\s+(12\s+to\s+17|18\s+to\s+25|26\s+or\s+older|18\s+or\s+older|12\s+to\s+20|12\s+or\s+older)", title, re.I)
        if not age_match:
            continue
        age_key = re.sub(r"\s+", " ", age_match.group(1).lower())
        age = AGE_TITLE.get(age_key)
        if age is None:
            continue
        col = None
        for row in iterator:
            values = [str(x or "").strip() for x in row]
            if col is None and "State" in values and any(x in {"Total U.S.", "Total United States"} for x in values):
                col = next(i for i, value in enumerate(values) if value in {"Total U.S.", "Total United States"})
                continue
            if col is not None and len(row) > col and len(row) > 1 and str(row[1] or "").strip() == "Iowa":
                try:
                    result[f"{outcome}|{age}"] = float(row[col])
                    matched += 1
                except (TypeError, ValueError):
                    pass
                break
    return result, matched


def region_records(path: Path):
    wb = load_workbook(path, read_only=True, data_only=True)
    rows = []
    for sheet in wb.worksheets:
        if sheet.title == "Contents":
            continue
        iterator = sheet.iter_rows(values_only=True)
        first = next(iterator, ())
        title = str(first[0] or "") if first else ""
        label = re.sub(r"^Table\s+\d+\.\s*", "", title, flags=re.I)
        label = re.split(r":\s*Among People|;\s*Among People", label, maxsplit=1, flags=re.I)[0].strip()
        label = label.rstrip(" ,;:").capitalize()
        # The published standard table layout has headers on row 8.
        header_found = False
        for row in iterator:
            if not header_found:
                header = [str(x or "").strip() for x in row]
                if "State" in header and "Substate Region" in header:
                    header_found = True
                continue
            state = str(row[1] or "").strip() if len(row) > 1 else ""
            region = str(row[2] or "").strip() if len(row) > 2 else ""
            try:
                group = int(row[6])
            except (TypeError, ValueError):
                continue
            if state != "Iowa" or group not in (3, 4):
                continue
            estimate = row[3]
            if estimate is None:
                continue
            rows.append({
                "measure": slug(label),
                "label": label,
                "table": sheet.title,
                "region": region,
                "group": group,
                "estimate": clean(float(estimate) * 100),
                "low": clean(float(row[4]) * 100),
                "high": clean(float(row[5]) * 100),
            })
    return rows


def substate_pvalues(path: Path):
    """Read only Iowa's compact comparison tables from SAMHSA's workbook."""
    wb = load_workbook(path, read_only=True, data_only=True)
    contents = wb["Contents"]
    sheets = []
    for row in contents.iter_rows(values_only=True):
        if len(row) > 1 and str(row[0] or "").strip() == "Iowa":
            match = re.match(r"(Table\s+\d+(?:\.\d+)?)", str(row[1] or ""))
            if match and match.group(1) in wb.sheetnames:
                sheets.append(match.group(1))
    result = {}
    for name in sheets:
        sheet = wb[name]
        iterator = sheet.iter_rows(values_only=True)
        first = next(iterator, ())
        title = str(first[0] or "") if first else ""
        metric = re.sub(r"^Table\s+[\d.]+\.\s*", "", title, flags=re.I)
        metric = re.sub(r";\s*P Values.*$", "", metric, flags=re.I)
        metric = re.sub(r":?\s*Among People Aged.*$", "", metric, flags=re.I)
        measure = slug(metric)
        header = None
        for row in iterator:
            cells = [re.sub(r"\s+", " ", str(x or "")).strip() for x in row]
            if cells and cells[0] == "State/Substate Region":
                header = cells
                break
        if header is None:
            continue
        iowa_col = next((i for i, value in enumerate(header) if value == "Iowa"), None)
        if iowa_col is None:
            continue
        for row in iterator:
            if len(row) <= iowa_col:
                continue
            region_name = re.sub(r"\s+", " ", str(row[0] or "")).strip()
            match = re.search(r"Iowa:\s*Region\s*(\d+)", region_name, re.I)
            if not match:
                continue
            try:
                result[f"{measure}|Region {int(match.group(1))}"] = float(row[iowa_col])
            except (TypeError, ValueError):
                pass
    return result


def write_json(path: Path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-dir", type=Path, default=Path("source_data"))
    parser.add_argument("--out-dir", type=Path, default=Path("data"))
    args = parser.parse_args()
    args.out_dir.mkdir(parents=True, exist_ok=True)

    state_path = file_one(args.source_dir, "state_saes_final_2124*.dta")
    old_path = file_one(args.source_dir, "NSDUH_99_19_state_saes_final*.dta")
    state_p_path = file_one(args.source_dir, "2024-nsduh-sae-p-value-tables*.xlsx")
    substate_path = file_one(args.source_dir, "2023-nsduh-sae-sub-percent-tabs*.xlsx")
    substate_p_path = file_one(args.source_dir, "2023-nsduh-sae-sub-p-value-tabs*.xlsx")

    states, names, fips = state_records(state_path)
    trends = trend_records(old_path, state_path)
    state_p, n_p = state_pvalues(state_p_path, names)
    regions = region_records(substate_path)
    region_p = substate_pvalues(substate_p_path)
    for row in regions:
        row["pvalue_vs_iowa"] = region_p.get(f"{row['measure']}|{row['region']}")
    write_json(args.out_dir / "state.json", {"rows": states, "pvalues": state_p, "ageLabels": AGE_LABELS, "fips": fips})
    write_json(args.out_dir / "trends.json", {"rows": trends, "ageLabels": AGE_LABELS})
    write_json(args.out_dir / "regions.json", {"rows": regions})
    # Current public national recovery figure; the Iowa DAS output is not among
    # the supplied aggregate files and is therefore deliberately left pending.
    write_json(args.out_dir / "recovery.json", {
        "period": "2022–2024",
        "usPercent": 72.8,
        "iowaPercent": None,
        "iowaStatus": "DAS result needed; prior prototype showed 75.4% without a supplied reproducible tabulation.",
        "source": "https://www.samhsa.gov/data/report/nsduh-22-24-adult-recovery-mental-health-issue-or-drug-alcohol-problem",
    })
    print(f"Wrote {len(states):,} state rows, {len(trends):,} trend rows, {len(regions):,} Iowa regional rows, {n_p:,} Iowa–U.S. p-values, and {len(region_p):,} Iowa regional comparison p-values.")


if __name__ == "__main__":
    main()
