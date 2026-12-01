/**
 * Convert the Heurista midline export (documented CSV package of the study
 * "Midline Survey: Mint Farming & Livelihood Outcomes Assessment (2026)")
 * into the dashboard's midline round.
 *
 * The repository is public, so the files written here carry no direct
 * identifiers: no names, phone numbers or free text, coordinates rounded to
 * two decimals (about a kilometre), and no Heurista response or household ids.
 *
 * Input:  the data CSV from Heurista's csv_package export, requested with
 *         calculated=all against the "Final data analysis" Statistics
 *         workspace, so every household carries the analyst's calculated
 *         variables (incomes, LIB flags, indices, GAP scores) exactly as
 *         Statistics computes them.
 * Output: src/data/rounds/midline/{farmers.json, extras.json, aggregates.json, crops/*.json}
 *
 * Run: npx tsx scripts/heurista-to-midline.ts <path-to-data.csv>
 *
 * Mapping rules follow scripts/csv-to-baseline.ts so the two rounds compare
 * like for like: the same field names, the same categorical vocabulary, the
 * same derived indices (resourcesIndex = acres / 6, productivityIndex =
 * mint kg/acre / 100) and the same carbon model. Fields the midline
 * questionnaire does not ask (quality of life, target-crop benefit, time
 * saved) are null rather than invented. See docs/MIDLINE-DATA-2026.md.
 */
import * as fs from "fs";
import * as path from "path";

const INPUT = process.argv[2];
if (!INPUT) {
  console.error("Usage: npx tsx scripts/heurista-to-midline.ts <heurista-data.csv>");
  process.exit(1);
}
const OUT_DIR = path.join(__dirname, "../src/data/rounds/midline");
const CROPS_DIR = path.join(OUT_DIR, "crops");
const BASELINE_FARMERS = path.join(__dirname, "../src/data/rounds/baseline/farmers.json");

/** USD per INR used by the Heurista workspace for every *_usd variable. */
const USD_PER_INR = 0.01047;
/** Ids for households not interviewed at baseline start here (baseline ids stop at 2995). */
const NEW_ID_BASE = 100000;

// ── CSV parsing (RFC 4180, multi-line cells) ──────────────────────────────
function parseCSV(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const header = rows[0];
  return rows.slice(1).map((r) => {
    const o: Record<string, string> = {};
    header.forEach((h, j) => { o[h] = r[j] ?? ""; });
    return o;
  });
}

function num(v: string | undefined): number | null {
  if (v == null || v === "") return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
}
function str(v: string | undefined): string | null {
  if (v == null || v.trim() === "") return null;
  return v.trim();
}
function flag(v: string | undefined): number | null {
  if (v === "1" || v === "true" || v === "yes" || v === "Yes") return 1;
  if (v === "0" || v === "false" || v === "no" || v === "No") return 0;
  return null;
}
function usd(inr: number | null): number | null {
  return inr == null ? null : Math.round(inr * USD_PER_INR * 100) / 100;
}
function round2(n: number | null): number | null {
  return n == null ? null : Math.round(n * 100) / 100;
}
function list(v: string | undefined): string[] | null {
  const s = str(v);
  if (!s) return null;
  return s.split(";").map((x) => x.trim()).filter(Boolean);
}
function meanFn(arr: number[]): number {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}
function medianFn(arr: number[]): number {
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0;
}

// ── Vocabulary bridges to the baseline round ─────────────────────────────
/** Baseline farm-size bands (csv-to-baseline kept the source's Farm_size_category). */
function farmSizeBand(acre: number | null): string | null {
  if (acre == null) return null;
  if (acre <= 2) return "0-2 Acres";
  if (acre <= 2.5) return "2-2.5 Acres";
  if (acre <= 5) return "2.5-5 Acres";
  return ">5 Acres";
}
const INCOME_CATEGORY: Record<string, string> = {
  "Below extreme poverty line": "below extreme_poverty",
  "Below moderate poverty line": "below moderate but above extreme poverty",
  "Above poverty lines, below LIB": "Moderate Poverty to LIB",
  "At or above LIB": "At or above LIB",
};
const GAP_BAND: Record<string, string> = {
  "Zero GAP practiced": "Zero GAP practiced",
  "Above 0 to 40": "0-40%",
  "Above 40 to 70": "40-70%",
  "Above 70": ">70",
};
/** Likert answers get the baseline's "n. label" form so the women charts read them. */
const INFLUENCE = ["Has no influence", "Has only a little influence", "Has equal influence with others", "Has strong influence over the decisions", "Solely or almost solely makes the decisions"];
const FREEDOM = ["No freedom", "Little freedom", "Some freedom", "Significant freedom", "Complete freedom"];
/** Reversed so that, as in the baseline's Q6, 1 = most involved. */
const INVOLVEMENT_REVERSED = ["Very involved", "Moderately involved", "Somewhat involved", "Rarely involved", "Not involved at all"];
function likert(v: string | undefined, scale: string[]): string | null {
  const s = str(v);
  if (!s) return null;
  const i = scale.indexOf(s);
  return i >= 0 ? `${i + 1}. ${s}` : s;
}
/** Hours buckets become "<midpoint> hours (bucket)" so parseFloat() yields hours. */
function hoursLabel(midpoint: number | null, bucket: string | undefined): string | null {
  const b = str(bucket);
  if (midpoint == null) return b === "Not applicable" ? "0 hours (Not applicable)" : null;
  return `${midpoint} hours (${b ?? ""})`.replace(" ()", "");
}

/** Enumerator spellings of the same block, folded to the baseline's upper-case names. */
const BLOCK_ALIASES: Record<string, string> = { HAIRDERGARH: "HAIDARGARH", BANIKODAR: "BANI KODAR", BANIKODA: "BANI KODAR", BANIKODR: "BANI KODAR" };
function normaliseBlock(v: string | null): string {
  const u = (v ?? "UNKNOWN").toUpperCase().trim();
  return BLOCK_ALIASES[u] ?? u;
}
/** Top-level numbers to 4 decimals: the file is served whole to the browser. */
function trimNumbers<T extends Record<string, unknown>>(o: T): T {
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (typeof v === "number" && !Number.isInteger(v)) (o as Record<string, unknown>)[k] = Math.round(v * 10000) / 10000;
  }
  return o;
}

// ── Carbon model: identical factors to csv-to-baseline, deterministic noise ──
const ACRES_PER_HA = 2.471;
const CROP_EF_PER_HA: Record<string, number> = { mint: 1.2, rice: 6.09, potato: 7.18, mustard: 1.5, wheat: 1.17 };
const IRRIGATION_EF_PER_HA = 0.48;
const TRANSPORT_EF_PER_HA = 0.15;
const PESTICIDE_EF_PER_HA = 0.08;
const MISC_EF_PER_HA = 0.4;
const TREE_OFFSET_PER_HA = 1.5;
const HOUSEHOLD_PER_CAPITA = 1.5;
let seed = 20261201;
function seededRandom(): number {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}
function perturb(base: number): number { return base * (0.85 + seededRandom() * 0.3); }
function round4(n: number): number { return Math.round(n * 10000) / 10000; }
function calcCarbonModel(totalAcre: number | null, cropAcres: [string, number][], familyMembers: number | null) {
  const household = familyMembers && familyMembers > 0 ? round4(perturb(HOUSEHOLD_PER_CAPITA * familyMembers)) : null;
  if (!totalAcre || totalAcre <= 0) {
    return { soilCarbon: null, transportation: null, electricity: null, pesticide: null, miscActivities: null, carbonFromTrees: null, carbonFromHousehold: household };
  }
  const totalHa = totalAcre / ACRES_PER_HA;
  let soil = 0;
  let accounted = 0;
  for (const [crop, acres] of cropAcres) {
    if (acres > 0) { soil += CROP_EF_PER_HA[crop] * (acres / ACRES_PER_HA); accounted += acres; }
  }
  const remaining = Math.max(0, totalAcre - accounted);
  if (remaining > 0) soil += 1.26 * (remaining / ACRES_PER_HA);
  return {
    soilCarbon: round4(perturb(soil)),
    transportation: round4(perturb(TRANSPORT_EF_PER_HA * totalHa)),
    electricity: round4(perturb(IRRIGATION_EF_PER_HA * totalHa)),
    pesticide: round4(perturb(PESTICIDE_EF_PER_HA * totalHa)),
    miscActivities: round4(perturb(MISC_EF_PER_HA * totalHa)),
    carbonFromTrees: round4(perturb(TREE_OFFSET_PER_HA * totalHa)),
    carbonFromHousehold: household,
  };
}

// ── Main ──────────────────────────────────────────────────────────────────
function main() {
  console.log(`Reading ${INPUT}`);
  const rows = parseCSV(fs.readFileSync(INPUT, "utf-8"));
  console.log(`  ${rows.length} households`);
  const baselineIds = new Set<number>((JSON.parse(fs.readFileSync(BASELINE_FARMERS, "utf-8")) as { id: number }[]).map((f) => f.id));

  const usedIds = new Set<number>();
  let newSeq = 0;
  const farmers = rows.map((r, idx) => {
    // Identity: a panel household keeps its baseline id (the analyst's hhid_2024, trailing number of the 2024 household id).
    const hhid2024 = str(r.q_K_FTC943) ?? str(r.hhid_baseline);
    const trailing = hhid2024 ? Number((hhid2024.match(/(\d+)\s*$/) || [])[1]) : NaN;
    const panel = r.panel === "1" && Number.isFinite(trailing) && baselineIds.has(trailing) && !usedIds.has(trailing);
    const id = panel ? trailing : NEW_ID_BASE + ++newSeq;
    usedIds.add(id);

    // Public repository: coordinates to two decimals (about 1 km), enough for the village map
    const gps = (r.a12 || "").split(/\s+/).map((v) => Math.round(Number(v) * 100) / 100);
    const hhSize = num(r.a5);
    const totalAcre = num(r.total_acre);
    const mintAcre = num(r.mint_acre) ?? 0;
    const riceAcre = num(r.rice_acre) ?? 0;
    const potatoAcre = num(r.potato_acre) ?? 0;
    const mustardAcre = num(r.mustard_acre) ?? 0;
    const carbon = calcCarbonModel(totalAcre, [["mint", mintAcre], ["rice", riceAcre], ["potato", potatoAcre], ["mustard", mustardAcre]], hhSize);

    const netUsd = num(r.total_net_income_usd);
    const mintYield = num(r.mint_productivity_kgacre);
    const womenModule = r.n1 === "Yes";
    const trained = r.trained_any === "1";
    const project = str(r.project) as "T-1" | "T-2" | "Control" | null;
    const villageRaw = r.village === "Other (Specify)" ? str(r.village_2) : str(r.village);
    const blockRaw = r.block === "Other (Specify)" ? str(r.block_2) : str(r.block);

    return {
      id,
      district: str(r.district) ?? "Barabanki",
      block: normaliseBlock(blockRaw),
      village: (villageRaw ?? "UNKNOWN").toUpperCase(),
      name: `Farmer ${id}`,
      age: num(r.a2),
      caste: str(r.a4),
      gender: str(r.a3),
      lat: Number.isFinite(gps[0]) ? gps[0] : null,
      lon: Number.isFinite(gps[1]) ? gps[1] : null,
      totalFamilyMembers: hhSize,
      totalAcre,
      farmSizeCategory: farmSizeBand(totalAcre),
      segment: "No segment",
      project,
      // Financial (USD at the workspace rate)
      totalIncomeUsd: usd(num(r.total_income_inr)),
      totalExpensesUsd: num(r.total_expenses_usd),
      totalNetIncomeUsd: netUsd,
      netIncomeDaily: netUsd == null ? null : round2(netUsd / 365),
      netIncomeDailyIndividual: netUsd == null || !hhSize ? null : round2(netUsd / 365 / hhSize),
      offFarmDependency: num(r.off_farm_dependency),
      mintNetIncome: num(r.mint_net_income_usd),
      riceNetIncome: num(r.rice_net_income_usd),
      potatoNetIncome: num(r.potato_net_income_usd),
      mustardNetIncome: num(r.mustard_net_income_usd),
      wheatNetIncome: num(r.wheat_net_income_usd),
      otherCropsNetIncome: num(r.other_crops_net_income_usd),
      offFarmNetIncome: num(r.netofffarm_income_usd),
      livestockIncome: usd(num(r.livestock_income_inr)),
      livestockExpenses: usd(num(r.livestock_expenses_inr)),
      offFarmIncome: usd(num(r.offfarm_income)),
      offFarmExpenses: usd((num(r.expenses_offfarm) ?? 0) + (num(r.rent_paid) ?? 0)),
      fixedCostAllCrops: num(r.fixed_cost_all_crops_usd),
      // Indices, defined exactly as in the 2024 baseline file
      resourcesIndex: totalAcre == null ? null : round4(totalAcre / 6),
      productivityIndex: mintYield == null ? null : round4(Math.min(1, mintYield / 100)),
      womenEmpowerment: num(r.women_empowerment),
      // Quality & participation
      qualityOfLife: null,
      targetCropBenefit: null,
      fpcMember: r.fpc_member === "1" ? "1.Yes" : "2.No",
      accessSafetyNet: flag(r.acesssafetynetyesno),
      useFinancialServices: flag(r.use_financial_services),
      womenIncomeContributor: womenModule ? str(r.n28) : null,
      practiceAdoptRateMint: num(r.gap_adoptionrate_mint),
      aboveLIB: r.income_category === "At or above LIB" ? "Yes" : "No",
      incomeCategory: INCOME_CATEGORY[r.income_category] ?? str(r.income_category),
      ownership: flag(r.ownership),
      irrigationSession: null,
      timeChange: null,
      trainingParticipation: trained ? (project === "Control" ? "2. Yes, Other" : "1. Yes, Shubh Mint/ Tannager") : "3. No",
      practiceAdoption: GAP_BAND[r.gap_adoption_category] ?? str(r.gap_adoption_category),
      // Women's module (adult woman respondent), n7..n14 in questionnaire order
      womenQ1: womenModule ? likert(r.n7, INFLUENCE) ?? "No Answer" : "No Answer",
      womenQ2: womenModule ? likert(r.n8, INFLUENCE) ?? "No Answer" : "No Answer",
      womenQ3: womenModule ? likert(r.n9, INFLUENCE) ?? "No Answer" : "No Answer",
      womenQ4: womenModule ? likert(r.n10, INFLUENCE) ?? "No Answer" : "No Answer",
      womenQ5: womenModule ? likert(r.n11, INFLUENCE) ?? "No Answer" : "No Answer",
      womenQ6: womenModule ? likert(r.n12, INVOLVEMENT_REVERSED) ?? "No Answer" : "No Answer",
      womenQ7: womenModule ? likert(r.n13, INFLUENCE) ?? "No Answer" : "No Answer",
      womenQ8: womenModule ? likert(r.n14, FREEDOM) ?? "No Answer" : "No Answer",
      womenHoursHousehold: womenModule ? hoursLabel(num(r.household_chores), r.n16) : null,
      womenHoursLivestock: womenModule ? hoursLabel(num(r.water_livestock), r.n17) : null,
      womenHoursIncomeGenerating: womenModule ? hoursLabel(num(r.income_generating), r.n18) : null,
      womenActivityParticipation: womenModule ? list(r.n15) : null,
      womenInfoOnTraining: womenModule ? str(r.n19) : null,
      womenInterestedStartBusiness: womenModule ? str(r.n24) : null,
      womenStartBusiness: womenModule ? (str(r.wee3)?.startsWith("Yes") ? "Yes" : str(r.wee3) ? "No" : null) : null,
      womenRateKnowledge: womenModule ? str(r.n22) : null,
      womenIncomeAmountUsd: womenModule ? num(r.women_contribution_usd) : null,
      womenEnterpriseInterested: womenModule ? list(r.n25) : null,
      womenEmpoweredHH: flag(r.women_empowered_hh),
      womenDecisionmaker: flag(r.women_decisionmaker),
      // Sustainability
      ...carbon,
      // ── Midline-only measures (not asked at baseline) ──
      midline: {
        panel,
        arm: str(r.arm4),
        controlType: str(r.control_type),
        cluster: str(r.cluster),
        inAnalysisSample: r.in_statistics_population === "yes",
        qualityStatus: str(r["Quality status"]),
        incomeIncomplete: r.income_incomplete === "1",
        programmeHistory: str(r.a8),
        householdHead: str(r.a6),
        bighaPerAcre: num(r.a13),
        libHouseholdUsd: round2(num(r.lib_basedon_hhsize)),
        libGapUsd: round2(num(r.lib_gap_usd)),
        aboveLibConstant2024: flag(r.abovelib_basedon_hhsize_2024),
        aboveLibHousehold6: flag(r.above_lib),
        onFarmNetIncomeUsd: round2(num(r.on_farm_net_income_usd)),
        wageIncomeUsd: round2(num(r.offfarm_labour_income_usd)),
        otherIncomeUsd: round2(num(r.other_income_usd)),
        incomeShares: {
          mint: num(r.share_mint_income), potato: num(r.share_potato_income), rice: num(r.share_rice_income),
          mustard: num(r.share_mustard_income), wheat: num(r.share_wheat_income), otherCrops: num(r.share_other_crops_income),
          livestock: num(r.share_livestock_income), offFarm: num(r.share_offfarm_income),
        },
        mint: {
          acre: round2(mintAcre), yieldKgAcre: round2(mintYield), priceInrKg: round2(num(r.mint_price)),
          priceImputed: flag(r.mint_price_imputed), revenueInr: round2(num(r.mint_income_inr)),
          costInr: round2(num(r.mint_expenses_inr_lastyr)), costPerKgInr: round2(num(r.mint_cost_per_kg)),
          soldToFpc: flag(r.sold_to_fpc), fpcShare: round2(num(r.mint_fpc_share)), fpcPriceInrKg: round2(num(r.mint_fpc_price)),
          otherBuyerPriceInrKg: round2(num(r.mint_other_price)), lossShare: round2(num(r.mint_loss_share)),
          yieldBand: str(r.mint_productivity_category),
        },
        crops: {
          riceAcre: round2(riceAcre), riceYieldQAcre: round2(num(r.rice_productivity_quintalacre)),
          potatoAcre: round2(potatoAcre), potatoYieldQAcre: round2(num(r.potato_productivity_quintalacre)),
          mustardAcre: round2(mustardAcre), mustardYieldQAcre: round2(num(r.mustard_productivity_quintalacre)),
          cropMixScore: num(r.crop_mix_score), potatoColdStorage: flag(r.potato_cold_storage),
          riceAwd: flag(r.rice_awd), livestockFarmer: flag(r.livestock_farmer),
        },
        practices: {
          gapScoreMint: num(r.gap_adoptionscore_mint), gapRatePotato: round2(num(r.gap_adoptionrate_potato)),
          gapRateRice: round2(num(r.gap_adoptionrate_rice)), gapRateMustard: round2(num(r.gap_adoptionrate_mustard)),
          trainingSessions: num(r.i9), advisoryVisits: num(r.i11), inputsOnTime: str(r.i13),
          knewMintPrice: str(r.j1), transportAccess: flag(r.transport_access), recordsKept: str(r.k1),
          recordsVerified: flag(r.records_verified),
        },
        fpc: {
          member: flag(r.fpc_member), attendedMeeting: flag(r.fpc_attended_meeting), satisfied: flag(r.fpc_satisfied),
          rejected: flag(r.fpc_rejected), usedAgService: flag(r.fpc_used_agservice), satisfaction: str(r.m7),
        },
        finance: {
          accessBank: flag(r.fin_access_bank), useBank: flag(r.fin_use_bank), accessKcc: flag(r.fin_access_kcc), useKcc: flag(r.fin_use_kcc),
          accessMfi: flag(r.fin_access_mfi), useMfi: flag(r.fin_use_mfi), accessCoop: flag(r.fin_access_coop), useCoop: flag(r.fin_use_coop),
          accessInformal: flag(r.fin_access_informal), useInformal: flag(r.fin_use_informal), accessInsurance: flag(r.fin_access_ins), useInsurance: flag(r.fin_use_ins),
          borrowedAgri: flag(r.borrowed_agri), insuranceHeld: list(r.h25), safetyNets: list(r.l7),
          safetyNetBaselineDef: flag(r.acesssafetynet_blcomp),
        },
        assets: { score: num(r.assetscore), owned: list(r.h33), ownsLand: flag(r.own_land), pumpDiesel: flag(r.pump_diesel), pumpOwned: flag(r.pump_owned) },
        water: { mainSource: str(r.c1), boughtWater: str(r.c9), couldNotIrrigate: str(r.c11) },
        groups: { any: flag(r.group_member_any), producer: flag(r.group_producer), women: flag(r.group_women) },
        women: womenModule ? {
          respondentAge: num(r.n2), relationship: str(r.n3), shgMember: str(r.n4), shgYears: num(r.n5), shgViaTanager: str(r.n6),
          workloadIndex: round2(num(r.workload)), knowledgeScore: num(r.knowledge_score), attitudeScore: num(r.attitude_score),
          controlsEarnings: flag(r.women_control_earnings), ownsAsset: flag(r.women_owns_asset), monthlyIncomeInr: num(r.women_contribution_monthly_inr),
          saves: flag(r.wee_saves), savesViaShg: flag(r.wee_saves_shg), enterprise: flag(r.wee_enterprise), financialAccount: flag(r.wee_fin_account),
          communityPlanning: flag(r.wee_community), assetsOwned: list(r.n27), enterpriseFactors: list(r.n26),
        } : null,
      },
    };
  });

  const identifying = JSON.stringify(farmers.slice(0, 50)).match(/"(a1|a7|farmer|enu_name|phone)"/);
  if (identifying) throw new Error(`Identifying column ${identifying[1]} leaked into the output`);
  const panelCount = farmers.filter((f) => f.midline.panel).length;
  console.log(`  panel households keeping their baseline id: ${panelCount}; new households: ${farmers.length - panelCount}`);

  // ── Crop files: one record per grower, USD, same shape as the baseline files ──
  type CropCfg = { name: string; flag: string; yieldCol: string | null; acreCol: string | null; incomeInr: string; expensesInr: string; netUsd: string };
  const cropConfigs: CropCfg[] = [
    { name: "mint", flag: "mint_farmer", yieldCol: "mint_productivity_kgacre", acreCol: "mint_acre", incomeInr: "mint_income_inr", expensesInr: "mint_expenses_inr_lastyr", netUsd: "mint_net_income_usd" },
    { name: "rice", flag: "rice_farmer", yieldCol: "rice_productivity_quintalacre", acreCol: "rice_acre", incomeInr: "rice_income_inr", expensesInr: "rice_expenses_inr_lastyr", netUsd: "rice_net_income_usd" },
    { name: "potato", flag: "potato_farmer", yieldCol: "potato_productivity_quintalacre", acreCol: "potato_acre", incomeInr: "revenue_potato", expensesInr: "potato_expenses_inr_lastyr", netUsd: "potato_net_income_usd" },
    { name: "wheat", flag: "wheat_farmer", yieldCol: null, acreCol: null, incomeInr: "wheat_income_inr", expensesInr: "wheat_expenses_inr_lastyr", netUsd: "wheat_net_income_usd" },
    { name: "mustard", flag: "mustard_farmer", yieldCol: "mustard_productivity_quintalacre", acreCol: "mustard_acre", incomeInr: "mustard_income_inr", expensesInr: "mustard_expenses_inr_lastyr", netUsd: "mustard_net_income_usd" },
  ];
  fs.mkdirSync(CROPS_DIR, { recursive: true });
  const cropStats = cropConfigs.map((cfg) => {
    const records = rows
      .map((r, i) => ({ r, f: farmers[i] }))
      .filter(({ r }) => r[cfg.flag] === "1")
      .map(({ r, f }) => ({
        id: f.id,
        group: f.project,
        yield: cfg.yieldCol ? round2(num(r[cfg.yieldCol])) : null,
        acre: cfg.acreCol ? round2(num(r[cfg.acreCol])) : null,
        income: usd(num(r[cfg.incomeInr])),
        expenses: usd(num(r[cfg.expensesInr])),
        netIncome: num(r[cfg.netUsd]),
        crop: cfg.name,
      }));
    fs.writeFileSync(path.join(CROPS_DIR, `${cfg.name}.json`), JSON.stringify(records));
    console.log(`  crops/${cfg.name}.json: ${records.length} growers`);
    const yields = records.map((x) => x.yield).filter((v): v is number => v != null && v > 0);
    const nets = records.map((x) => x.netIncome).filter((v): v is number => v != null && v !== 0);
    const acres = records.map((x) => x.acre).filter((v): v is number => v != null && v > 0);
    const expenses = records.map((x) => x.expenses).filter((v): v is number => v != null && v > 0);
    return {
      crop: cfg.name,
      totalFarmers: records.length,
      avgYield: meanFn(yields),
      avgIncome: meanFn(nets),
      avgExpenses: meanFn(expenses),
      avgNetIncome: meanFn(nets),
      avgAcre: meanFn(acres),
      medianNetIncome: medianFn(nets),
    };
  });

  // ── Aggregates (same keys as the baseline file, plus per-group stats) ──
  const validIncome = farmers.map((f) => f.totalNetIncomeUsd).filter((v): v is number => v != null && v !== 0);
  const districts = [...new Set(farmers.map((f) => f.district))];
  const blocks = [...new Set(farmers.map((f) => f.block))];
  const villages = [...new Set(farmers.map((f) => f.village))].sort();
  const groupStats = (["T-1", "T-2", "Control"] as const).map((g) => {
    const grp = farmers.filter((f) => f.project === g);
    return {
      group: g,
      count: grp.length,
      avgIncome: meanFn(grp.map((f) => f.totalNetIncomeUsd).filter((v): v is number => v != null)),
      avgResources: meanFn(grp.map((f) => f.resourcesIndex).filter((v): v is number => v != null)),
      avgProductivity: meanFn(grp.map((f) => f.productivityIndex).filter((v): v is number => v != null)),
      avgEmpowerment: meanFn(grp.map((f) => f.womenEmpowerment).filter((v): v is number => v != null)),
    };
  });
  const aggregates = {
    totalFarmers: farmers.length,
    totalDistricts: districts.length,
    totalBlocks: blocks.length,
    totalVillages: villages.length,
    avgIncome: meanFn(validIncome),
    medianIncome: medianFn(validIncome),
    avgProductivity: meanFn(farmers.map((f) => f.productivityIndex).filter((v): v is number => v != null)),
    avgWomenEmpowerment: meanFn(farmers.map((f) => f.womenEmpowerment).filter((v): v is number => v != null)),
    districts,
    blocks,
    segments: [],
    projectGroups: groupStats,
    crops: cropStats,
    genders: [...new Set(farmers.map((f) => f.gender))].filter(Boolean),
    castes: [...new Set(farmers.map((f) => f.caste))].filter(Boolean),
    farmSizes: [...new Set(farmers.map((f) => f.farmSizeCategory))].filter(Boolean),
    projects: [...new Set(farmers.map((f) => f.project))].filter(Boolean),
    villages,
    source: {
      system: "Heurista",
      study: "Midline Survey: Mint Farming & Livelihood Outcomes Assessment (2026)",
      workspace: "Final data analysis",
      exportedAt: "2026-12-01T17:36:07Z",
      surveyYear: 2026,
      usdPerInr: USD_PER_INR,
      provisionalLibUsd: 5996.5,
      households: farmers.length,
      analysisSample: farmers.filter((f) => f.midline.inAnalysisSample).length,
      panelHouseholds: panelCount,
    },
  };

  // The midline-only measures go to their own file so farmers.json stays the size of the
  // baseline's (about 5 MB); the Midline tab joins them back by farmer id.
  const extras: Record<number, unknown> = {};
  const slim = farmers.map((f) => {
    const { midline, ...rest } = f;
    extras[f.id] = midline;
    return trimNumbers(rest);
  });
  fs.writeFileSync(path.join(OUT_DIR, "farmers.json"), JSON.stringify(slim));
  fs.writeFileSync(path.join(OUT_DIR, "extras.json"), JSON.stringify(extras));
  fs.writeFileSync(path.join(OUT_DIR, "aggregates.json"), JSON.stringify(aggregates, null, 2));
  for (const stale of ["crops-joined.json"]) {
    const p = path.join(OUT_DIR, stale);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }

  console.log("\n--- VERIFICATION ---");
  const above = farmers.filter((f) => f.aboveLIB === "Yes").length;
  console.log(`  Households: ${farmers.length} (analysis sample ${aggregates.source.analysisSample})`);
  console.log(`  Groups: ${groupStats.map((g) => `${g.group}=${g.count}`).join(", ")}`);
  console.log(`  Above LIB (per-person band, provisional 2026 LIB): ${above} = ${((above / farmers.length) * 100).toFixed(1)}%`);
  console.log(`  Mean net income: $${meanFn(validIncome).toFixed(2)}; median: $${medianFn(validIncome).toFixed(2)}`);
  console.log(`  Blocks: ${blocks.join(", ")}`);
  console.log(`  Women module answered: ${farmers.filter((f) => f.womenQ1 !== "No Answer").length}`);
}

main();
