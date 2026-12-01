/**
 * Round Configuration — Single Source of Truth
 *
 * Each survey round (baseline, midline, endline) is defined here.
 * To add a new round: add an entry to ROUNDS[] and place data files
 * in src/data/rounds/<id>/.
 */

export interface RoundDef {
  /** Unique identifier used in URLs, state, and data paths */
  id: string;
  /** Human-readable label (e.g. "Baseline") */
  label: string;
  /** Short label for charts (e.g. "B") */
  shortLabel: string;
  /** Brand color for this timepoint in charts */
  color: string;
  /** Relative path inside src/data/ */
  dataDir: string;
  /** Whether this round's data is available */
  available: boolean;
  /** Calendar year the round's income data describes (the LIB calculator anchors here) */
  surveyYear: number;
  /** Living income benchmark (household, USD/yr) the round's above-LIB flags were computed against */
  libUsd: number;
  /** The same benchmark per person, as the map legend and income waterfall quote it */
  libPerCapitaUsd: number;
  /** Where the round's records come from */
  source: string;
  /** True while the round's benchmark is a provisional figure */
  libProvisional?: boolean;
}

export type RoundId = "baseline" | "midline" | "endline";

export const ROUNDS: RoundDef[] = [
  {
    id: "baseline",
    label: "Baseline",
    shortLabel: "B",
    color: "#007BFF",
    dataDir: "rounds/baseline",
    available: true,
    surveyYear: 2024,
    libUsd: 4933.5,
    libPerCapitaUsd: 830,
    source: "2024 baseline panel (Datadashboarddata), 2,579 households",
  },
  {
    id: "midline",
    label: "Midline",
    shortLabel: "M",
    color: "#00A17D",
    dataDir: "rounds/midline",
    available: true,
    surveyYear: 2026,
    libUsd: 5996.5,
    libPerCapitaUsd: 999.4,
    source: "Heurista midline study (Mint Farming & Livelihood Outcomes Assessment 2026), Final data analysis workspace, exported 2026-12-01, 2,158 households",
    /** The 2026 benchmark is provisional until the Anker living income study for Barabanki and Sitapur reports */
    libProvisional: true,
  },
  // Uncomment when endline data arrives:
  // {
  //   id: "endline",
  //   label: "Endline",
  //   shortLabel: "E",
  //   color: "#FFB703",
  //   dataDir: "rounds/endline",
  //   available: false,
  //   surveyYear: 2028,
  //   libUsd: 0,
  //   libPerCapitaUsd: 0,
  //   source: "",
  // },
];

/** Helper: get a round definition by id */
export function getRoundDef(id: string): RoundDef | undefined {
  return ROUNDS.find((r) => r.id === id);
}

/** All round IDs that are currently available */
export function availableRoundIds(): string[] {
  return ROUNDS.filter((r) => r.available).map((r) => r.id);
}
