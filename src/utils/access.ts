import {
  QUALITY_CATEGORIES,
  type QualityCategory,
  type QualityRecord,
} from "../data/qualityRecords";
import type { FoundaryUser } from "../api/auth";

export function isOrgAdmin(role?: string): boolean {
  return String(role || "").toLowerCase() === "admin";
}

export function isAdminOnlyPath(pathname: string): boolean {
  const path = pathname.split("?")[0] || "";
  return (
    path === "/hr" ||
    path.startsWith("/hr/") ||
    path === "/purchase" ||
    path.startsWith("/purchase/")
  );
}

const CATEGORY_MODULES: Record<string, string[]> = {
  "marketing-development": ["marketing"],
  "management-representative": ["mr"],
  "iqa-qa": ["quality", "mr"],
  "hr-training": ["hr"],
  "quality-control": ["quality"],
  production: ["production"],
  "master-list": ["master_list"],
  "part-master": ["part_master"],
  inventory: ["inventory"],
  store: ["store"],
  purchase: ["purchase"],
  maintenance: ["maintenance"],
};

/** Production shop-floor formats (Production login only). */
const PRODUCTION_PATHS = new Set([
  "/production/heat-report",
  "/production/molding-report",
  "/production/moulding-pin-bush",
  "/production/moulding-setup-prod",
]);

/** Lab shop-floor formats (Lab login only). */
const LAB_PATHS = new Set([
  "/quality/hardness-report",
  "/production/sand-testing",
  "/quality/microstructure-report",
  "/quality/tensile-report-external",
]);

function filterCategoryByPaths(cat: QualityCategory, paths: Set<string>): QualityCategory {
  const records = cat.records.filter((r) => r.path && paths.has(r.path));
  const sections = cat.sections
    ?.map((s) => ({
      ...s,
      records: s.records.filter((r) => r.path && paths.has(r.path)),
    }))
    .filter((s) => s.records.length > 0);
  return { ...cat, records, sections };
}

export function categoriesForRole(role?: string): QualityCategory[] {
  if (isOrgAdmin(role)) return QUALITY_CATEGORIES;
  const r = String(role || "").toLowerCase();
  if (r === "production" || r === "operator") {
    return QUALITY_CATEGORIES.filter((c) => c.id === "production")
      .map((c) => filterCategoryByPaths(c, PRODUCTION_PATHS))
      .filter((c) => c.records.length > 0 || (c.sections && c.sections.length > 0));
  }
  if (r === "quality") {
    return QUALITY_CATEGORIES.filter((c) => c.id === "quality-control");
  }
  if (r === "lab") {
    return QUALITY_CATEGORIES.filter(
      (c) => c.id === "quality-control" || c.id === "production"
    )
      .map((c) => filterCategoryByPaths(c, LAB_PATHS))
      .filter((c) => c.records.length > 0 || (c.sections && c.sections.length > 0));
  }
  return QUALITY_CATEGORIES.filter((c) => c.id !== "hr-training" && c.id !== "purchase");
}

function filterRecords(records: QualityRecord[], sectionSet: Set<string> | null): QualityRecord[] {
  if (!sectionSet) return records;
  return records.filter((r) => {
    const key = r.path || r.featureKey;
    return !key || sectionSet.has(key);
  });
}

/** Role rules + org feature package + per-format sections from Superadmin. */
export function categoriesForUser(
  user?: Pick<FoundaryUser, "role" | "enabledModules" | "enabledSections"> | null
): QualityCategory[] {
  const cats = categoriesForRole(user?.role);
  const modules = user?.enabledModules;
  const moduleSet =
    Array.isArray(modules) && modules.length > 0 ? new Set(modules) : null;
  const sections = user?.enabledSections;
  const sectionSet =
    Array.isArray(sections) && sections.length > 0 ? new Set(sections) : null;

  return cats
    .map((c) => ({
      ...c,
      records: filterRecords(c.records, sectionSet),
      sections: c.sections
        ?.map((s) => ({
          ...s,
          records: filterRecords(s.records, sectionSet),
        }))
        .filter((s) => s.records.length > 0 || !sectionSet),
    }))
    .filter((c) => {
      const need = CATEGORY_MODULES[c.id];
      if (moduleSet && need && !need.some((k) => moduleSet.has(k))) return false;
      if (c.sections) return c.sections.length > 0;
      if (sectionSet) return c.records.length > 0;
      return true;
    });
}

export type SidebarCategoryGroup = {
  label: string;
  categories: QualityCategory[];
};

/** Sidebar section headings — same pattern as ERP MENU_GROUPS. */
const SIDEBAR_CATEGORY_GROUPS: { label: string; categoryIds: string[] }[] = [
  {
    label: "Quality & Production",
    categoryIds: ["production", "quality-control"],
  },
  {
    label: "Master List",
    categoryIds: ["master-list", "part-master"],
  },
  {
    label: "QMS & Planning",
    categoryIds: [
      "marketing-development",
      "management-representative",
      "iqa-qa",
      "hr-training",
    ],
  },
  {
    label: "Inventory & Store",
    categoryIds: ["inventory", "purchase", "store"],
  },
  {
    label: "Maintenance",
    categoryIds: ["maintenance"],
  },
];

export function sidebarGroupsForUser(
  user?: Pick<FoundaryUser, "role" | "enabledModules" | "enabledSections"> | null
): SidebarCategoryGroup[] {
  const categories = categoriesForUser(user);
  const byId = new Map(categories.map((c) => [c.id, c]));

  return SIDEBAR_CATEGORY_GROUPS.map((group) => ({
    label: group.label,
    categories: group.categoryIds
      .map((id) => byId.get(id))
      .filter((c): c is QualityCategory => Boolean(c)),
  })).filter((group) => group.categories.length > 0);
}
