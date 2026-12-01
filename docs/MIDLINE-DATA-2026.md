# Midline 2026 data — source, mapping and limits

**Date:** 1 December 2026
**Replaces:** the synthetic midline that `scripts/generate-midline.ts` used to jitter out of the baseline (script removed in this change).

## Source

The midline round now holds the real 2026 survey, exported from Heurista on 1 December 2026:

| | |
|---|---|
| Study | "Midline Survey: Mint Farming & Livelihood Outcomes Assessment (2026)" in Heurista (study id and export recipe in the internal handoff notes, not here) |
| Export | Heurista's documented CSV package with all calculated variables of the analysis workspace |
| Calculated variables | the 318 variables of the "Final data analysis" Statistics workspace (the analyst's income, LIB, GAP and empowerment definitions), computed per household exactly as Heurista's Statistics computes them |
| Households | 2,158 completed interviews; 2,112 in the analysis sample (46 Control households have no small/large cell and are kept with group Control) |
| Exchange rate | 0.01047 USD per INR, the workspace's own rate for every `*_usd` variable |
| Converter | `scripts/heurista-to-midline.ts <data.csv>` writes `src/data/rounds/midline/` (`farmers.json`, `aggregates.json`, `crops/*.json`, and `extras.json` with the midline-only measures keyed by farmer id, served by `/api/data/extras`) |

The raw export (data, dictionary with every formula, QC tables, README) is kept outside the repository because it carries names, phone numbers and GPS points. This repository is public, so the committed midline files carry no direct identifiers: names are replaced by `Farmer <id>`, coordinates are rounded to two decimals (about a kilometre, enough for the village map), and the Heurista response and 2024 household ids are not included. The converter refuses to run if a name or phone column reaches the output. On 1 December 2026 the 2024 baseline file was de-identified the same way: every `name` is now `Farmer <id>`, where the id is the baseline household id (the trailing number of the programme's household code, for example 1299 in 01-01-001-1299). The same id identifies the household in both rounds, so matching across rounds is unchanged. Earlier commits still hold the baseline names; the repository was taken private the same day.

## Sample

| | Households |
|---|---:|
| Total | 2,158 |
| T-1 (legacy, joined 2017–18) | 631 |
| T-2 (new intake, 2024 or after) | 662 |
| Control | 865 (597 T-1-type, 222 T-2-type, 46 untyped) |
| Interviewed at the 2024 baseline (panel) | 989 |
| New in 2026 | 1,169 |
| Women's module answered by an adult woman | 1,930 |
| Flagged "suspect" by the study's QC rules (unreviewed) | 731 |
| Income missing a component (wheat or livestock form) | 333 |

Every one of the 989 panel households links to a baseline record through the analyst's `hhid_2024` field (the trailing number of the 2024 household id), and all 989 sit in the same study group in both rounds. Panel records keep their baseline `id`, so the Segments page and any by-id join work. Households new in 2026 get ids from 100001 upward.

The midline interviewed Barabanki only (the baseline had 114 Sitapur households) and records 17 blocks under their current names, so block and village filters differ between rounds by design. Enumerator spellings of the same block are folded (`HAIRDERGARH` → `HAIDARGARH`, four spellings of `BANI KODAR`).

## Field mapping

The converter follows `scripts/csv-to-baseline.ts` so the rounds compare like for like.

| Dashboard field | Midline source | Note |
|---|---|---|
| `totalNetIncomeUsd`, `totalExpensesUsd` | `total_net_income_usd`, `total_expenses_usd` | analyst's household income definition |
| `totalIncomeUsd` | `total_income_inr` × 0.01047 | |
| `{crop}NetIncome` | `{crop}_net_income_usd` | 0 for non-growers, as at baseline |
| `offFarmNetIncome`, `offFarmIncome`, `offFarmExpenses` | `netofffarm_income_usd`, `offfarm_income`, `expenses_offfarm` + `rent_paid` | |
| `livestockIncome`, `livestockExpenses` | `livestock_income_inr`, `livestock_expenses_inr` | |
| `netIncomeDaily`, `netIncomeDailyIndividual` | net income ÷ 365 (÷ household size) | USD/day, as at baseline (Heurista's own daily variables are INR) |
| `resourcesIndex` | `total_acre` ÷ 6 | reproduces the baseline definition exactly (r = 1.000 against the 2024 file) |
| `productivityIndex` | `mint_productivity_kgacre` ÷ 100, capped at 1 | reproduces the baseline definition exactly (r = 1.000); 2026 yields above 100 kg/acre cap at 1 |
| `womenEmpowerment` | `women_empowerment` | 0–8 score from N7–N14, "equal influence" or more |
| `aboveLIB` | `income_category = "At or above LIB"` | the same rule the baseline converter used; equals `abovelib_basedon_hhsize` (provisional 2026 LIB $5,996.5 for six persons, scaled to household size) |
| `incomeCategory` | `income_category` relabelled | Heurista's bands mapped to the baseline's wording |
| `farmSizeCategory` | from `total_acre` | the baseline's bands (0-2, 2-2.5, 2.5-5, >5 acres), not Heurista's 0-3/3-5 |
| `fpcMember` | `fpc_member` → "1.Yes" / "2.No" | baseline vocabulary |
| `practiceAdoptRateMint`, `practiceAdoption` | `gap_adoptionrate_mint`, `gap_adoption_category` relabelled | share of the 17 recommended mint practices |
| `trainingParticipation` | `trained_any` | "1. Yes, Shubh Mint/ Tannager" for T-1/T-2, "2. Yes, Other" for Control, else "3. No" (the midline did not ask who trained) |
| `womenQ1`–`womenQ8` | N7–N14 as "n. label" Likert strings | a different question set from 2024; labels in `WOMEN_EMPOWERMENT_QUESTIONS_MIDLINE`; Q6 reverse-coded like the baseline's |
| `womenHours*` | `household_chores`, `water_livestock`, `income_generating` | bucket midpoints in hours, with the bucket label |
| `womenIncomeAmountUsd` | `women_contribution_usd` | USD per month |
| carbon fields | the baseline's component model with the same factors and a fixed random seed | |
| `qualityOfLife`, `targetCropBenefit`, `timeChange`, `irrigationSession` | not asked in 2026 | null; the Perspectives card says so |
| `extras.json` → `midline.*` | see `MidlineExtras` in `src/lib/data/types.ts` | everything the 2026 round measured that 2024 did not; kept in a separate file so `farmers.json` stays about 4.5 MB |
| `name`, `lat`, `lon` | `Farmer <id>`; GPS to 2 decimals | public repository, see above |

### Crop files

One record per grower (`mint_farmer = 1` etc.), with farmer id and group, yield per acre (kg for mint, quintals for rice, potato and mustard; wheat has no area in the midline), area, revenue (`{crop}_income_inr`, `revenue_potato`, `wheat_income_inr`), season cost (`{crop}_expenses_inr_lastyr`) and net income, all in USD.

## Headline numbers written by the converter (verification run, 1 Dec 2026)

- Above LIB: 341 of 2,158 households, 15.8 % (2024 baseline: 377 of 2,579, 14.6 %).
- Mean household net income $3,078; median $2,191.
- Growers: mint 2,158, rice 2,148, mustard 1,637, potato 1,300, wheat 1,242.

## LIB calculator

The calculator anchors on the active round: with the midline selected it projects from the 2026 incomes, shows 2024 as a reported year from the baseline file, and starts the T2 intake and offboarding schedules in 2027. Without an Annual Lock, the LIB for the anchor year is the round's own benchmark (2024: $4,933.5; 2026: Heurista's provisional $5,996.5). When an Annual Lock exists it wins, as before.

## Limits to keep in mind

- The 2026 benchmark is provisional until the Anker living income study for Barabanki and Sitapur reports; the Midline tab also shows the share above the 2024 benchmark held constant.
- 731 interviews carry unreviewed "suspect" QC flags and 333 are missing an income component; both are included, flagged in `midline.qualityStatus` and `midline.incomeIncomplete`, and the Midline tab reports the counts.
- Training provider, quality of life, crop benefit and time saved were not asked in 2026.
- The women's influence questions differ between rounds; the comparative Women tab compares only the five topics both rounds asked.
