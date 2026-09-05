import { useEffect, useState } from "react";
import { getPartMaster, type PartMasterRow } from "../api/partMaster";

let cached: PartMasterRow[] | null = null;
let inflight: Promise<PartMasterRow[]> | null = null;

async function fetchParts(): Promise<PartMasterRow[]> {
  if (cached) return cached;
  if (!inflight) {
    inflight = getPartMaster()
      .then((rows) => {
        cached = rows.filter((p) => p.partName.trim() || p.partNumber.trim());
        return cached;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function usePartMaster() {
  const [parts, setParts] = useState<PartMasterRow[]>(cached || []);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    let alive = true;
    void fetchParts().then((rows) => {
      if (!alive) return;
      setParts(rows);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  return { parts, loading };
}

export function invalidatePartMasterCache() {
  cached = null;
}
