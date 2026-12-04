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
    "12 to 17": 1,
    "18 to 25": 2,
    "26 or older": 3,
    "18 or older": 4,
    "12 to 20": 5,
}
# SAMHSA 2023–2024 Geographic Comparisons, Tables 1–41. The title
# supplies the age and period. Table numbers distinguish underage variants.
STATE_TABLE_OUTCOMES = (
    "ILLMON MRJYR MRJMON GRSKMRJ INCIDENCE ILLEMMN2 COCYR GRSKCOC HERYR "
    "GRSKHER HALLUCYR METHAMYR RXOPMUYR OPINMYR2 ALCMON BNGDRK GRSKBNG U_ALCMON "
    "TOBMON CIGMON NICVPMON GRSKCIG U_TOBMON UD5IAANY UDYR5ALC U_UDYALC "
    "UD5ILANY UDY5OPPR UDY5OPI2 SUTRTPY2 STNEDPY2 NDNOSUT2 AMIPY "
    "SMIPY AMISUD SMISUD MHTRTPY2 MDEYR SUITHKY SUIPLNY SUITRYY"
).split()
STATE_TABLE_VARIANTS = {"Table 18.2": "U_BNGDRK", "Table 18.3": "U_GRKBNG", "Table 23.2": "U_CIGMON"}
AGE_PATTERN = re.compile(
    r"Aged\s+(" + "|".join(AGE_TITLE) + r")", re.I
)
# Historical codes change across releases. Separate segments are plotted
# for the legacy SUD measure, the binge drinking definition change, and 2021+.
LEGACY_TREND_CODES = {
    "AMIYR": "AMIPY", "SMIYR": "SMIPY", "MDE": "MDEYR",
    "SUITHKYR": "SUITHKY", "UDPYILAL": "UD5IAANY", "BNGALC": "BNGDRK",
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
    if "suicide" in s:
        return "Acute risk"
    if "risk" in s or "perception" in s or "first use" in s:
        return "Prevention"
    if "treatment" in s or "need" in s or "receive" in s:
        return "Access to care"
    if "mental illness" in s or "suicide" in s or "depressive" in s or "sud and" in s:
        return "Co-occurring need"
    if "disorder" in s or "sud" in s:
        return "Clinical need"
    return "Use and risk exposure"


def region_measure(label, age):
    return slug(label) + ("-ages-12-to-20" if age == 5 else "")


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
    for r in df.itertuples(index=False):
        outcome = str(r.outcome)
        label = str(r.outname).strip().capitalize()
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
    return rows


def trend_records(old_path: Path, new_path: Path):
    old = pd.read_stata(old_path, convert_categoricals=False)
    new = pd.read_stata(new_path, convert_categoricals=False)
    common = set(old.outcome.astype(str)) & set(new.outcome.astype(str))
    label_map = {
        str(row.outcome): str(row.outname).strip().capitalize()
        for row in new.drop_duplicates("outcome").itertuples(index=False)
    }
    keep_states = {"Iowa", "National"}
    old = old[old.outcome.isin(common | LEGACY_TREND_CODES.keys()) & old.stname.isin(keep_states)].copy()
    new = new[new.outcome.isin(common | set(LEGACY_TREND_CODES.values())) & new.stname.isin(keep_states)].copy()
    old["series"] = "historical"
    old.loc[old.outcome == "BNGDRK", "series"] = "revised-binge"
    old.loc[old.outcome == "UDPYILAL", "series"] = "legacy-sud"
    old["outcome"] = old.outcome.replace(LEGACY_TREND_CODES)
    new["series"] = "current"
    both = pd.concat([old, new], ignore_index=True)
    both = both[both.pyearnm.isin(TREND_PERIODS)].copy()
    both = both.sort_values("pyearnm").drop_duplicates(
        ["outcome", "stname", "agegrp", "pyearnm"], keep="last"
    )
    out = []
    for r in both.itertuples(index=False):
        estimate = clean(float(r.BSAE) * 100)
        if estimate is None:
            continue
        out.append({
            "outcome": str(r.outcome),
            "label": label_map.get(str(r.outcome), str(r.outname).strip().capitalize()),
            "period": str(r.pyearnm),
            "geography": str(r.stname),
            "age": int(r.agegrp),
            "series": r.series,
            "estimate": estimate,
            "low": clean(float(r.low_sae) * 100),
            "high": clean(float(r.up_sae) * 100),
        })
    return out


def state_comparisons(path: Path, state_rows):
    """Read Iowa comparisons in either triangle of SAMHSA's printed matrices."""
    workbook = load_workbook(path, read_only=True, data_only=True)
    valid = {(r["outcome"], r["age"], r["period"]) for r in state_rows if r["state"] == "Iowa"}
    result = {}
    for sheet in workbook.worksheets:
        table = re.fullmatch(r"Table (\d+)\.\d+", sheet.title)
        if not table:
            continue
        number = int(table.group(1))
        outcome = STATE_TABLE_VARIANTS.get(sheet.title, STATE_TABLE_OUTCOMES[number - 1])
        iterator = sheet.iter_rows(values_only=True)
        title = str(next(iterator)[0])
        age = AGE_TITLE[AGE_PATTERN.search(title).group(1).lower()]
        period = re.search(r"(2023-2024|2024)\s*$", title).group(1)
        if (outcome, age, period) not in valid:
            raise ValueError(f"No matching estimate for {sheet.title}: {outcome}, {age}, {period}")
        header = next(row for row in iterator if row[:2] == ("Order", "State"))
        names = [str(name or "").strip() for name in header]
        iowa_col = names.index("Iowa")
        matrix = {str(row[1] or "").strip(): row for row in iterator if len(row) > 1}
        tests = {}
        for col, name in enumerate(names[2:], 2):
            if not name or name == "Iowa" or name not in matrix:
                continue
            for value in (matrix["Iowa"][col], matrix[name][iowa_col]):
                try:
                    tests["National" if name == "Total U.S." else name] = float(value)
                    break
                except (TypeError, ValueError):
                    continue
        key = f"{outcome}|{age}|{period}"
        if key in result:
            raise ValueError(f"Duplicate comparison table for {key}")
        result[key] = {"table": sheet.title, "tests": tests}
    workbook.close()
    return result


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
        age = AGE_TITLE[AGE_PATTERN.search(title).group(1).lower()]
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
                "measure": region_measure(label, age),
                "label": label,
                "table": sheet.title,
                "age": age,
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
        age = AGE_TITLE[AGE_PATTERN.search(title).group(1).lower()]
        measure = region_measure(metric, age)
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

    states = state_records(state_path)
    trends = trend_records(old_path, state_path)
    comparisons = state_comparisons(state_p_path, states)
    regions = region_records(substate_path)
    region_p = substate_pvalues(substate_p_path)
    for row in regions:
        row["pvalue_vs_iowa"] = region_p.get(f"{row['measure']}|{row['region']}")
    write_json(args.out_dir / "state.json", {"rows": states, "ageLabels": AGE_LABELS})
    write_json(args.out_dir / "state_comparisons.json", comparisons)
    write_json(args.out_dir / "trends.json", {"rows": trends, "ageLabels": AGE_LABELS})
    write_json(args.out_dir / "regions.json", {"rows": regions})
    # Current public national recovery figure; the Iowa DAS output is not among
    # the supplied aggregate files and is therefore deliberately left pending.
    write_json(args.out_dir / "recovery.json", {
        "period": "2022–2024",
        "usPercent": 72.8,
        # Published national county-type estimates and SEs, Table A.1.
        "countyTypes": [
            {"label": "Large metro", "estimate": 70.1, "se": 0.83},
            {"label": "Small metro", "estimate": 74.6, "se": 0.89},
            {"label": "Nonmetro, urbanized", "estimate": 79.8, "se": 1.88},
            {"label": "Nonmetro, less urbanized", "estimate": 75.9, "se": 1.84},
            {"label": "Nonmetro, completely rural", "estimate": 84.9, "se": 4.44},
        ],
        "iowaPercent": None,
        "iowaStatus": "DAS result needed; prior prototype showed 75.4% without a supplied reproducible tabulation.",
        "source": "https://www.samhsa.gov/data/report/nsduh-22-24-adult-recovery-mental-health-issue-or-drug-alcohol-problem",
    })
    print(f"Wrote {len(states):,} state rows, {len(trends):,} trend rows, {len(regions):,} Iowa regional rows, {len(comparisons):,} state comparison tables, and {len(region_p):,} Iowa regional comparison p-values.")


if __name__ == "__main__":
    main()
