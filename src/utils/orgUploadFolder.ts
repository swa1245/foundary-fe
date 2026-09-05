/** Sanitize org display name into an ImageKit folder segment. */
export function slugifyOrgName(name: string): string {
  const s = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return s || "default";
}

/**
 * Build `/foundary/{org-slug}/{relativePath}`.
 * ImageKit creates missing folders on upload.
 * @param relativePath e.g. `quality/microstructure` (no leading slash)
 */
export function foundaryOrgFolder(orgName: string, relativePath: string): string {
  const slug = slugifyOrgName(orgName);
  const rel = String(relativePath || "")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "")
    .replace(/\/{2,}/g, "/");
  if (!rel || !/^[a-zA-Z0-9/_-]+$/.test(rel)) {
    throw new Error("Invalid upload folder path.");
  }
  return `/foundary/${slug}/${rel}`;
}
