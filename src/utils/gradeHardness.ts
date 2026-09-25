/**
 * Grade → Hardness Specification (BHN) — production reference chart.
 * Supports labels like "SG 500", "500/7", "FG200", "FG260 / FG300".
 */

const GRADE_HARDNESS_SPEC: Array<{ keys: string[]; range: string }> = [
  { keys: ["sg400", "sg 400", "400"], range: "130-180 BHN" },
  { keys: ["sg450", "sg 450", "450"], range: "160-210 BHN" },
  { keys: ["sg500", "sg 500", "500"], range: "160-240 BHN" },
  { keys: ["sg550", "sg 550", "550"], range: "195-255 BHN" },
  { keys: ["sg600", "sg 600", "600"], range: "190-270 BHN" },
  { keys: ["sg700", "sg 700", "700"], range: "229-285 BHN" },
  { keys: ["fg200", "fg 200"], range: "160-220 BHN" },
  { keys: ["fg260", "fg 260", "fg300", "fg 300", "fg260/fg300", "fg260 / fg300"], range: "180-230 BHN" },
  { keys: ["fc250", "fc 250"], range: "212-277 BHN" },
];

function normalizeGradeKey(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractGradeNumber(norm: string): string | null {
  const slash = norm.match(/^(\d{3})\s*\/\s*\d+/);
  if (slash) return slash[1];
  const sg = norm.match(/\bsg\s*(\d{3})\b/);
  if (sg) return sg[1];
  const bare = norm.match(/^(\d{3})$/);
  if (bare) return bare[1];
  return null;
}

export function hardnessSpecFromGrade(grade: string): string {
  const norm = normalizeGradeKey(grade);
  if (!norm) return "";

  for (const entry of GRADE_HARDNESS_SPEC) {
    if (entry.keys.some((k) => k === norm || norm === k.replace(/\s/g, ""))) {
      return entry.range;
    }
  }

  if (/\bfg\s*260\b/.test(norm) || /\bfg\s*300\b/.test(norm)) {
    return "180-230 BHN";
  }

  const num = extractGradeNumber(norm);
  if (num) {
    const hit = GRADE_HARDNESS_SPEC.find((e) => e.keys.includes(num) || e.keys.includes(`sg${num}`));
    if (hit) return hit.range;
  }

  const sgSlash = norm.match(/\bsg\s*(\d{3})\s*\/\s*\d+/);
  if (sgSlash) {
    const hit = GRADE_HARDNESS_SPEC.find((e) => e.keys.includes(sgSlash[1]));
    if (hit) return hit.range;
  }

  return "";
}

export function resolveHardnessSpecification(grade: string, existingHardness = ""): string {
  const fromGrade = hardnessSpecFromGrade(grade);
  if (fromGrade) return fromGrade;
  return String(existingHardness || "").trim();
}
