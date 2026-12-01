"use client";

import { useEffect, useState } from "react";
import { loadExtras } from "@/lib/data/loader";
import type { MidlineExtras } from "@/lib/data/types";

type ExtrasMap = Record<string, MidlineExtras>;

let cached: ExtrasMap | null = null;
let inflight: Promise<ExtrasMap> | null = null;

/**
 * The midline-only measures (extras.json), keyed by farmer id, fetched once per
 * session and shared by every component that shows 2026-only data.
 */
export function useMidlineExtras(): { extras: ExtrasMap | null; error: string | null } {
  const [extras, setExtras] = useState<ExtrasMap | null>(cached);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cached) return;
    let cancelled = false;
    inflight = inflight ?? loadExtras("midline").then((e) => { cached = e; return e; });
    inflight
      .then((e) => { if (!cancelled) setExtras(e); })
      .catch((err) => {
        inflight = null;
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load midline measures");
      });
    return () => { cancelled = true; };
  }, []);

  return { extras, error };
}
