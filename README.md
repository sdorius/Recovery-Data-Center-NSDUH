# Iowa Recovery Data Center — NSDUH dashboard

A static GitHub Pages dashboard built from SAMHSA published aggregate NSDUH estimates. It has no server component and does not contain respondent-level or restricted-use data.

## Preview locally

From this folder, run:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`. Serve the files over HTTP; opening `index.html` directly can prevent the browser from loading the JSON data files.

## Publish with GitHub Pages

The site is ready to publish from the repository root. In the repository’s GitHub Pages settings, choose **Deploy from a branch**, select the default branch, and select **/(root)**. The site files are `index.html`, `styles.css`, `app.js`, and `data/`.

If the repository already has a Pages workflow, the files can also be published through that workflow. No build step is required for the hosted dashboard because the generated JSON is included.

## Rebuild the data JSON

The static site already contains the JSON used by the current build. To regenerate it, install the Python packages and place these published aggregate files in a local `source_data/` folder:

- `NSDUH_99_19_state_saes_final.dta`
- `state_saes_final_2124.dta`
- `2024-nsduh-sae-p-value-tables.xlsx`
- `2023-nsduh-sae-sub-percent-tabs.xlsx`
- `2023-nsduh-sae-sub-p-value-tabs.xlsx`

Then run:

```bash
python -m pip install -r scripts/requirements.txt
python scripts/build_data.py --source-dir source_data --out-dir data
```

`source_data/` is intentionally excluded from Git. These source workbooks and Stata files are public aggregate data, but the compiled JSON keeps the Pages repository smaller and avoids duplicating all of SAMHSA’s source downloads.

## What the dashboard includes

- Overview and five-step prevention-to-recovery continuum
- Geographic state choropleth with Alaska and Hawaii insets, an Iowa highlight, a Midwest and U.S. benchmark, a ranked interval plot, and a data table with published tests against Iowa
- Nine featured Iowa and U.S. trend charts, with measure and age filters and detailed data tables
- Iowa’s seven 2021–2023 substate regions as a choropleth and interval plot with a statewide reference and published regional comparison tests
- Plain and technical display modes, shareable selections, and redirects for bookmarked original pages

Trend points are placed at each pooled period’s midpoint. Lines break at the 2021 survey redesign, the 2015 binge drinking definition change, and missing periods. The historical substance use disorder series uses an earlier definition. Substate data are 2021–2023 and state estimates are primarily 2023–2024; those periods are not combined as if they were a single release.

The U.S. map uses FIPS-linked Census cartographic boundaries from [US Atlas 3.0.1](https://github.com/topojson/us-atlas), projected using Albers USA with Alaska and Hawaii insets. The legend uses five equal-width bins within the current selection. Run `python scripts/build_state_map.py states-albers-10m.json` to regenerate the map from the [projected source](https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-albers-10m.json). The upstream license is in `data/us-atlas-LICENSE.txt`.

State p-values come from SAMHSA’s geographic comparison workbook, joined by table, age and period. Region estimates and tests are keyed by measure and age, including separately labeled ages 12–20 versions.

The Iowa region map uses the seven Iowa polygons extracted from SAMHSA’s 2021–2023 national substate shapefile. The official archive is 61.58 MB; this repository keeps the Iowa GeoJSON subset needed for the map. SAMHSA documents the boundary file and attributes on its [shapefile description page](https://www.samhsa.gov/data/sites/default/files/reports/rpt56951/2023-sae-sub-region-shape-file/2023-sae-sub-region-shape-file.htm) and [2021–2023 substate release page](https://www.samhsa.gov/data/data-we-collect/nsduh-national-survey-drug-use-and-health/substate-releases/2021-2023).

To regenerate the Iowa-only GeoJSON from the downloaded archive, extract the shapefile components and run GDAL’s `ogr2ogr`:

```bash
ogr2ogr -f GeoJSON -where "ST='IA'" -select ST,ST_NAME,ST_FIPS,SR_NAME -t_srs EPSG:4326 data/iowa_regions.geojson SubstateRegionData212223.shp
```

## Recovery estimate status

SAMHSA’s public 2022–2024 report provides the national adult recovery estimate (72.8%) and subgroup results by county type. The Iowa DAS tabulation shown in the older dashboard was not among the supplied aggregate files. This rebuild leaves Iowa’s recovery estimate pending rather than treating the older prototype value as verified.

## Sources

- [SAMHSA 2023–2024 state data tables and reports](https://www.samhsa.gov/data/data-we-collect/nsduh-national-survey-drug-use-and-health/state-releases/2023-2024)
- [SAMHSA 2021–2023 substate releases](https://www.samhsa.gov/data/data-we-collect/nsduh-national-survey-drug-use-and-health/substate-releases/2021-2023)
- [SAMHSA adult recovery report, pooled 2022–2024](https://www.samhsa.gov/data/report/nsduh-22-24-adult-recovery-mental-health-issue-or-drug-alcohol-problem)
- [SAMHSA NSDUH analysis tools](https://www.samhsa.gov/data/data-we-collect/nsduh-national-survey-drug-use-and-health/analyze)

## Limitations

NSDUH estimates describe the civilian, noninstitutionalized population. Published model-based state and substate estimates are subject to sampling and model uncertainty. The data do not measure local service quality, availability, or recovery outcomes. Review SAMHSA’s measure definitions and methodology before using any estimate for public reporting.
