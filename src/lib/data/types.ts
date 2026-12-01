export type ProjectGroup = "T-1" | "T-2" | "Control";

export interface Farmer {
  id: number;
  district: string;
  block: string;
  village: string;
  name: string;
  age: number;
  caste: string;
  gender: string;
  lat: number | null;
  lon: number | null;
  totalFamilyMembers: number;
  totalAcre: number;
  farmSizeCategory: string;
  segment: string; // legacy — no longer used for segmentation
  project: ProjectGroup;
  // Financial
  totalIncomeUsd: number | null;
  totalExpensesUsd: number | null;
  totalNetIncomeUsd: number | null;
  netIncomeDaily: number | null;
  netIncomeDailyIndividual: number | null;
  offFarmDependency: number | null;
  // Per-crop net income
  mintNetIncome: number | null;
  riceNetIncome: number | null;
  potatoNetIncome: number | null;
  mustardNetIncome: number | null;
  wheatNetIncome: number | null;
  // Other income
  otherCropsNetIncome: number | null;
  offFarmNetIncome: number | null;
  livestockIncome: number | null;
  livestockExpenses: number | null;
  offFarmIncome: number | null;
  offFarmExpenses: number | null;
  fixedCostAllCrops: number | null;
  // Indices
  resourcesIndex: number;
  productivityIndex: number;
  womenEmpowerment: number;
  // Quality & participation
  qualityOfLife: string;
  targetCropBenefit: string;
  fpcMember: string;
  accessSafetyNet: number;
  useFinancialServices: number;
  womenIncomeContributor: string;
  practiceAdoptRateMint: number | null;
  aboveLIB: string | number;
  incomeCategory: string;
  ownership: number;
  irrigationSession: string;
  timeChange: string;
  trainingParticipation: string;
  practiceAdoption: string;
  // Women empowerment survey
  womenQ1: string;
  womenQ2: string;
  womenQ3: string;
  womenQ4: string;
  womenQ5: string;
  womenQ6: string;
  womenQ7: string;
  womenQ8: string;
  womenHoursHousehold: string;
  womenHoursLivestock: string;
  womenHoursIncomeGenerating: string;
  womenActivityParticipation: string[];
  womenInfoOnTraining: string;
  womenInterestedStartBusiness: string;
  womenStartBusiness: string;
  womenRateKnowledge: string;
  womenIncomeAmountUsd: number;
  womenEnterpriseInterested: string[];
  // Sustainability
  soilCarbon: number | null;
  transportation: number | null;
  electricity: number | null;
  pesticide: number | null;
  miscActivities: number | null;
  carbonFromTrees: number | null;
  carbonFromHousehold: number | null;
  /** Measures only the 2026 midline asked (Heurista study s_tLDtrv_QNJwG); absent on baseline records */
  midline?: MidlineExtras;
}

/** Midline-only measures, grouped by questionnaire module. Flags are 1/0, null when not asked. */
export interface MidlineExtras {
  responseId: string | null;
  /** Interviewed at the 2024 baseline; the record keeps its baseline id */
  panel: boolean;
  baselineHouseholdId: string | null;
  /** Analysis-plan arm: T-1, T-2, Control-T1type, Control-T2type */
  arm: string | null;
  controlType: string | null;
  cluster: string | null;
  inAnalysisSample: boolean;
  qualityStatus: string | null;
  incomeIncomplete: boolean;
  programmeHistory: string | null;
  householdHead: string | null;
  bighaPerAcre: number | null;
  libHouseholdUsd: number | null;
  libGapUsd: number | null;
  aboveLibConstant2024: number | null;
  aboveLibHousehold6: number | null;
  onFarmNetIncomeUsd: number | null;
  wageIncomeUsd: number | null;
  otherIncomeUsd: number | null;
  incomeShares: Record<"mint" | "potato" | "rice" | "mustard" | "wheat" | "otherCrops" | "livestock" | "offFarm", number | null>;
  mint: {
    acre: number | null; yieldKgAcre: number | null; priceInrKg: number | null; priceImputed: number | null;
    revenueInr: number | null; costInr: number | null; costPerKgInr: number | null; soldToFpc: number | null;
    fpcShare: number | null; fpcPriceInrKg: number | null; otherBuyerPriceInrKg: number | null; lossShare: number | null;
    yieldBand: string | null;
  };
  crops: {
    riceAcre: number | null; riceYieldQAcre: number | null; potatoAcre: number | null; potatoYieldQAcre: number | null;
    mustardAcre: number | null; mustardYieldQAcre: number | null; cropMixScore: number | null; potatoColdStorage: number | null;
    riceAwd: number | null; livestockFarmer: number | null;
  };
  practices: {
    gapScoreMint: number | null; gapRatePotato: number | null; gapRateRice: number | null; gapRateMustard: number | null;
    trainingSessions: number | null; advisoryVisits: number | null; inputsOnTime: string | null; knewMintPrice: string | null;
    transportAccess: number | null; recordsKept: string | null; recordsVerified: number | null;
  };
  fpc: { member: number | null; attendedMeeting: number | null; satisfied: number | null; rejected: number | null; usedAgService: number | null; satisfaction: string | null };
  finance: {
    accessBank: number | null; useBank: number | null; accessKcc: number | null; useKcc: number | null; accessMfi: number | null; useMfi: number | null;
    accessCoop: number | null; useCoop: number | null; accessInformal: number | null; useInformal: number | null; accessInsurance: number | null;
    useInsurance: number | null; borrowedAgri: number | null; insuranceHeld: string[] | null; safetyNets: string[] | null; safetyNetBaselineDef: number | null;
  };
  assets: { score: number | null; owned: string[] | null; ownsLand: number | null; pumpDiesel: number | null; pumpOwned: number | null };
  water: { mainSource: string | null; boughtWater: string | null; couldNotIrrigate: string | null };
  groups: { any: number | null; producer: number | null; women: number | null };
  women: {
    respondentAge: number | null; relationship: string | null; shgMember: string | null; shgYears: number | null; shgViaTanager: string | null;
    workloadIndex: number | null; knowledgeScore: number | null; attitudeScore: number | null; controlsEarnings: number | null; ownsAsset: number | null;
    monthlyIncomeInr: number | null; saves: number | null; savesViaShg: number | null; enterprise: number | null; financialAccount: number | null;
    communityPlanning: number | null; assetsOwned: string[] | null; enterpriseFactors: string[] | null;
  } | null;
}

export interface CropRecord {
  id: number; // farmer id (joins to Farmer.id)
  yield: number;
  acre: number;
  income: number;
  expenses: number;
  netIncome: number;
  crop: string;
  /** Project group (T-1 / T-2 / Control) — present on baseline records */
  group?: string;
  /** True when the row sits in an equal-netIncome run where farmer attribution can permute */
  joinAmbiguous?: boolean;
}

export interface ProjectGroupStat {
  group: ProjectGroup;
  count: number;
  avgIncome: number;
  avgResources: number;
  avgProductivity: number;
  avgEmpowerment: number;
}

export interface CropStat {
  crop: string;
  totalFarmers: number;
  avgYield: number;
  avgIncome: number;
  avgExpenses: number;
  avgNetIncome: number;
  avgAcre: number;
  medianNetIncome: number;
}

export interface Aggregates {
  totalFarmers: number;
  totalDistricts: number;
  totalBlocks: number;
  totalVillages: number;
  avgIncome: number;
  medianIncome: number;
  avgProductivity: number;
  avgWomenEmpowerment: number;
  districts: string[];
  blocks: string[];
  /** Present on rounds built by scripts/heurista-to-midline.ts; the baseline file carries legacy `segments` instead */
  projectGroups?: ProjectGroupStat[];
  crops: CropStat[];
  genders: string[];
  castes: string[];
  farmSizes: string[];
  projects: string[];
  villages: string[];
  /** Provenance of the round's data (midline only) */
  source?: {
    system: string; studyId: string; study: string; workspace: string; exportedAt: string;
    surveyYear: number; usdPerInr: number; provisionalLibUsd: number; households: number; analysisSample: number; panelHouseholds: number;
  };
}

export interface FilterState {
  districts: string[];
  blocks: string[];
  villages: string[];
  projectGroups: string[];
  genders: string[];
  castes: string[];
  farmSizes: string[];
  projects: string[];
}

export interface Insight {
  type: "anomaly" | "trend" | "comparison" | "highlight";
  icon: string;
  title: string;
  body: string;
  severity: "info" | "warning" | "success";
}
