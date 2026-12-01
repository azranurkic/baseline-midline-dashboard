export function mean(arr: number[]): number {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

export function median(arr: number[]): number {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function percentile(arr: number[], p: number): number {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(idx);
  const frac = idx - lower;
  if (lower + 1 >= sorted.length) return sorted[lower];
  return sorted[lower] + frac * (sorted[lower + 1] - sorted[lower]);
}

export function sum(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0);
}

/** Consistent check for whether a farmer is above the Living Income Benchmark.
 *  The data field may use "Yes"/"Above" (string) or 1 (number) depending on the data source.
 *  Also checks income_category === "At or above LIB" when available. */
/** FPC membership is stored as "1.Yes" / "2.No" (baseline vocabulary); older files used "Yes". */
export function isFpcMember(v: string | number | null | undefined): boolean {
  if (typeof v === "number") return v === 1;
  return typeof v === "string" && /yes/i.test(v);
}

/** Training strings look like "1. Yes, Shubh Mint/ Tannager", "2. Yes, Other" or "3. No". */
export function hasTraining(v: string | null | undefined): boolean {
  return typeof v === "string" && v !== "" && !v.startsWith("3.") && !/^no$/i.test(v);
}

/** GAP adoption is a band ("0-40%", "40-70%", ">70", "Zero GAP practiced"); any band above zero counts. */
export function hasGapAdoption(v: string | null | undefined): boolean {
  return typeof v === "string" && v !== "" && v !== "No crops" && v !== "No answer" && v !== "Zero GAP practiced";
}

export function isAboveLIB(aboveLIB: string | number | undefined | null): boolean {
  if (typeof aboveLIB === "number") return aboveLIB === 1;
  if (typeof aboveLIB === "string") return aboveLIB === "Yes" || aboveLIB === "Above" || aboveLIB === "At or above LIB";
  return false;
}
