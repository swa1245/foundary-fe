import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { FileText, FolderOpen, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalModuleCard, { PORTAL_GRID_CLASS } from "../components/PortalModuleCard";
import PortalPageHeader, {
  PORTAL_PAGE_CLASS,
  PortalSectionHeading,
} from "../components/PortalPageHeader";
import DashboardView from "../components/DashboardView";
import FormatDetailModal from "../components/FormatDetailModal";
import {
  QUALITY_CATEGORIES,
  getCategoryRecords,
  type QualityRecord,
} from "../data/qualityRecords";
import { categoriesForUser } from "../utils/access";

const CATEGORY_STORAGE_KEY = "foundary_active_category";

export default function HomePage() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [activeCategoryId, setActiveCategoryId] = useState(() => {
    try {
      return sessionStorage.getItem(CATEGORY_STORAGE_KEY) || "dashboard";
    } catch {
      return "dashboard";
    }
  });
  const [selectedRecord, setSelectedRecord] = useState<{
    record: QualityRecord;
    categoryName: string;
  } | null>(null);

  const visibleCategories = useMemo(
    () => (user ? categoriesForUser(user) : QUALITY_CATEGORIES),
    [user]
  );

  const category = useMemo(
    () =>
      visibleCategories.find((c) => c.id === activeCategoryId) ||
      visibleCategories[0] ||
      QUALITY_CATEGORIES[0],
    [activeCategoryId, visibleCategories]
  );

  const sections = category.sections;
  const hasSections = Boolean(sections?.length);
  const flatRecords = useMemo(() => getCategoryRecords(category), [category]);

  useEffect(() => {
    try {
      sessionStorage.setItem(CATEGORY_STORAGE_KEY, activeCategoryId);
    } catch {
      /* ignore */
    }
  }, [activeCategoryId]);

  useEffect(() => {
    if (!user) return;
    const allowed = categoriesForUser(user).some((c) => c.id === activeCategoryId);
    if (!allowed && activeCategoryId !== "dashboard") {
      setActiveCategoryId("dashboard");
    }
  }, [user, activeCategoryId]);

  /** Clear old section drill-in key if present. */
  useEffect(() => {
    try {
      sessionStorage.removeItem("foundary_active_section");
    } catch {
      /* ignore */
    }
  }, []);

  const openRecord = (record: QualityRecord, categoryName: string) => {
    if (record.path) {
      navigate(record.path);
      return;
    }
    setSelectedRecord({ record, categoryName });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-200 font-jakarta">
        <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-sm">
          <Loader2 className="w-5 h-5 text-[#1b365d] animate-spin" />
          <p className="text-sm font-bold text-slate-600">Loading session…</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  const isDashboard = activeCategoryId === "dashboard";

  return (
    <AppLayout
      user={user}
      activeCategoryId={activeCategoryId}
      onSelectCategory={setActiveCategoryId}
      onLogout={() => void logout()}
    >
      {isDashboard ? (
        <DashboardView
          user={user}
          onSelectCategory={(id) => setActiveCategoryId(id)}
          onOpenRecordModal={(record, categoryName) => openRecord(record, categoryName)}
        />
      ) : (
        <div className={PORTAL_PAGE_CLASS}>
          <PortalPageHeader
            icon={FolderOpen}
            title={category.name}
            subtitle={
              hasSections
                ? "Purchase and Store formats under this category"
                : "Formats and registers under this category"
            }
            countLabel={`${flatRecords.length} module${flatRecords.length === 1 ? "" : "s"}`}
          />

          {hasSections ? (
            <div className="space-y-8">
              {sections!.map((section) => (
                <div key={section.id} className="space-y-4">
                  <PortalSectionHeading
                    title={section.name}
                    subtitle={section.description}
                  />
                  {section.records.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                      <p className="text-slate-500 font-semibold text-sm">
                        No formats in this section yet.
                      </p>
                    </div>
                  ) : (
                    <section className={PORTAL_GRID_CLASS}>
                      {section.records.map((record) => (
                        <PortalModuleCard
                          key={`${category.id}-${section.id}-${record.refNo}-${record.srNo}`}
                          title={record.description}
                          description={undefined}
                          icon={FileText}
                          meta={`Sr. ${String(record.srNo).padStart(2, "0")}`}
                          actionLabel="Open format"
                          onClick={() =>
                            openRecord(record, `${category.name} · ${section.name}`)
                          }
                        />
                      ))}
                    </section>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <section className={PORTAL_GRID_CLASS}>
              {category.records.map((record) => (
                <PortalModuleCard
                  key={`${category.id}-${record.refNo}-${record.srNo}`}
                  title={record.description}
                  description={undefined}
                  icon={FileText}
                  meta={`Sr. ${String(record.srNo).padStart(2, "0")}`}
                  actionLabel="Open format"
                  onClick={() => openRecord(record, category.name)}
                />
              ))}
            </section>
          )}
        </div>
      )}

      {selectedRecord ? (
        <FormatDetailModal
          record={selectedRecord.record}
          categoryName={selectedRecord.categoryName}
          onClose={() => setSelectedRecord(null)}
        />
      ) : null}
    </AppLayout>
  );
}
