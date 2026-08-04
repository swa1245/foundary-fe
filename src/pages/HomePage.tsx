import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { FileText, FolderOpen, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalModuleCard, { PORTAL_GRID_CLASS } from "../components/PortalModuleCard";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import DashboardView from "../components/DashboardView";
import FormatDetailModal from "../components/FormatDetailModal";
import {
  QUALITY_CATEGORIES,
  getCategoryById,
  type QualityRecord,
} from "../data/qualityRecords";

export default function HomePage() {
  const { user, loading, logout } = useAuth();
  const [activeCategoryId, setActiveCategoryId] = useState("dashboard");
  const [selectedRecord, setSelectedRecord] = useState<{
    record: QualityRecord;
    categoryName: string;
  } | null>(null);

  const category = useMemo(
    () => getCategoryById(activeCategoryId) || QUALITY_CATEGORIES[0],
    [activeCategoryId]
  );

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
          onOpenRecordModal={(record, categoryName) =>
            setSelectedRecord({ record, categoryName })
          }
        />
      ) : (
        <div className={PORTAL_PAGE_CLASS}>
          <PortalPageHeader
            icon={FolderOpen}
            title={category.name}
            subtitle="Formats and registers under this category"
            countLabel={`${category.records.length} module${
              category.records.length === 1 ? "" : "s"
            }`}
          />

          <section className={PORTAL_GRID_CLASS}>
            {category.records.map((record) => (
              <PortalModuleCard
                key={`${category.id}-${record.refNo}-${record.srNo}`}
                title={record.description}
                description={`${record.refNo} · Rev ${record.revisionNo} · ${record.revDate} · Retention: ${record.retentionPeriod}`}
                icon={FileText}
                meta={`Sr. ${String(record.srNo).padStart(2, "0")}`}
                actionLabel="Open format"
                onClick={() =>
                  setSelectedRecord({
                    record,
                    categoryName: category.name,
                  })
                }
              />
            ))}
          </section>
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
