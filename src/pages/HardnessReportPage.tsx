import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileSpreadsheet,
  Hammer,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import PortalSheetBanner from "../components/PortalSheetBanner";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_DANGER,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_CATEGORY_SUBTITLE,
  PORTAL_DATE_CHIP,
  PORTAL_DATE_INPUT,
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import HeatNoInput from "../components/HeatNoInput";
import PartMasterSelect, { formatPartLabel } from "../components/PartMasterSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import { resolveHardnessSpecification } from "../utils/gradeHardness";
import {
  blankHardnessHeader,
  blankHardnessRow,
  deleteHardnessReport,
  getHardnessReport,
  listHardnessReportDates,
  READING_COUNT,
  saveHardnessReport,
  type HardnessDateEntry,
  type HardnessHeader,
  type HardnessRow,
} from "../api/hardnessReport";
import { usePartMaster } from "../hooks/usePartMaster";

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseDateString(value: string): Date | null {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const dmy = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (dmy) {
    const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function toDateString(date: Date | null): string {
  if (!date) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDisplayDate(value: string) {
  const date = parseDateString(value);
  if (!date) return value || "—";
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

function splitItemName(raw: string): { partName: string; partNumber: string } {
  const s = String(raw || "").trim();
  if (!s) return { partName: "", partNumber: "" };
  const [partName, ...rest] = s.split(" / ").map((v) => v.trim());
  return { partName: partName || s, partNumber: rest.join(" / ") };
}

/** Ball size 5 → 750 kg, ball size 10 → 3000 kg. Other sizes stay manual. */
function loadKgForBallSize(ballSize: string): string | null {
  const n = Number(String(ballSize || "").trim().replace(",", "."));
  if (n === 5) return "750";
  if (n === 10) return "3000";
  return null;
}

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;

export default function HardnessReportPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const { parts: partMasterRows } = usePartMaster();

  const [reportDate, setReportDate] = useState(todayIso());
  const [header, setHeader] = useState<HardnessHeader>(() =>
    blankHardnessHeader(todayIso())
  );
  const [rows, setRows] = useState<HardnessRow[]>([blankHardnessRow(todayIso())]);
  const [savedDates, setSavedDates] = useState<HardnessDateEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const loadDates = useCallback(async () => {
    try {
      setSavedDates(await listHardnessReportDates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadReport = useCallback(async (date: string) => {
    if (!date) return;
    setLoading(true);
    try {
      const data = await getHardnessReport(date);
      setHeader({ ...blankHardnessHeader(date), ...data.header, reportDate: date });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankHardnessRow(date), ...r }))
          : [blankHardnessRow(date)]
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load report");
      setStatusType("error");
      setHeader(blankHardnessHeader(date));
      setRows([blankHardnessRow(date)]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDates();
  }, [loadDates]);

  useEffect(() => {
    void loadReport(reportDate);
  }, [reportDate, loadReport]);

  const isSelectedSaved = savedDates.some((d) => d.reportDate === reportDate);

  const updateHeader = (field: keyof HardnessHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: keyof HardnessRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      const current = { ...next[index], [field]: value };
      if (field === "ballSize") {
        const autoLoad = loadKgForBallSize(value);
        if (autoLoad != null) current.loadKg = autoLoad;
      }
      next[index] = current;
      return next;
    });
  };

  const updateReading = (index: number, readingIndex: number, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      const readings = [...next[index].readings];
      readings[readingIndex] = value;
      next[index] = { ...next[index], readings };
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankHardnessRow(reportDate)]);
  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.length <= 1
        ? [blankHardnessRow(reportDate)]
        : prev.filter((_, i) => i !== index)
    );
  };

  const handleSave = async () => {
    if (!reportDate) {
      setStatus("Date is required.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveHardnessReport({ ...header, reportDate }, rows);
      setHeader({ ...blankHardnessHeader(reportDate), ...data.header });
      setRows(
        data.rows.length > 0
          ? data.rows.map((r) => ({ ...blankHardnessRow(reportDate), ...r }))
          : [blankHardnessRow(reportDate)]
      );
      await loadDates();
      setStatus("Hardness report saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!reportDate || !isSelectedSaved) return;
    setDeleting(true);
    try {
      await deleteHardnessReport(reportDate);
      setDeleteOpen(false);
      const dates = await listHardnessReportDates();
      setSavedDates(dates);
      const next = dates[0]?.reportDate || todayIso();
      setReportDate(next);
      setStatus("Report deleted.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Delete failed");
      setStatusType("error");
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      await exportFormalExcel({
        fileName: `Hardness_Report_${reportDate || "report"}`,
        sheetName: "Hardness Report",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "HARDNESS TEST REPORT",
        formRef: header.docRef.trim() || undefined,
        meta: [{ label: "Report Date", value: formatDisplayDate(reportDate) }],
        columns: [
          { header: "Date", width: 12 },
          { header: "Item Name", width: 20 },
          { header: "Heat No", width: 12 },
          { header: "Grade", width: 10 },
          { header: "Lot Qty", width: 10 },
          { header: "Hardness specification", width: 20 },
          { header: "Sample Qty", width: 10 },
          { header: "Ball Size", width: 10 },
          { header: "Load in Kg", width: 10 },
          ...Array.from({ length: READING_COUNT }, (_, i) => ({
            header: `Reading ${i + 1}`,
            width: 9,
          })),
          { header: "Remark", width: 14 },
        ],
        rows: rows.map((r) => [
          formatDisplayDate(r.entryDate),
          r.itemName,
          r.heatNo,
          r.grade,
          r.lotQty,
          r.specification,
          r.sampleQty,
          r.ballSize,
          r.loadKg,
          ...Array.from({ length: READING_COUNT }, (_, i) => r.readings[i] || ""),
          r.remark,
        ]),
      });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Excel export failed");
      setStatusType("error");
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-200 font-jakarta">
        <Loader2 className="w-6 h-6 text-[#1b365d] animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <AppLayout
      user={user}
      activeCategoryId="quality-control"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={Hammer}
          title="Hardness Report"
          subtitle={PORTAL_CATEGORY_SUBTITLE}
          countLabel={`${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/")}
                className={PORTAL_BTN_BACK}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={addRow}
                className={PORTAL_BTN_SECONDARY}
              >
                <Plus className="w-3.5 h-3.5" />
                Add row
              </button>
              <button type="button" onClick={() => void handleExport()} className={EXPORT_BTN_CLASS}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || loading}
                className={PORTAL_BTN_PRIMARY}
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {saving ? "Saving…" : "Save report"}
              </button>
            </div>
          }
        />

        {status ? (
          <PortalStatusBanner
            message={status}
            variant={
              statusType === "error" ? "error" : statusType === "saving" ? "saving" : "success"
            }
            className="mb-3"
          />
        ) : null}

        <div className={PORTAL_FILTER_BAR}>
          <div className="flex flex-col min-w-[160px]">
            <label className={fieldLabel}>Report date</label>
            <div className={PORTAL_DATE_CHIP}>
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <AppDatePicker
                selected={parseDateString(reportDate)}
                onChange={(date: Date | null) => {
                  const next = toDateString(date);
                  if (next) setReportDate(next);
                }}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                className={PORTAL_DATE_INPUT}
              />
            </div>
          </div>
          <div className="flex flex-col min-w-[180px]">
            <label className={fieldLabel}>Saved reports</label>
            <PortalSelect
              value={isSelectedSaved ? reportDate : ""}
              onChange={(v) => {
                if (v) setReportDate(v);
              }}
              options={savedDates.map((d) => ({
                value: d.reportDate,
                label: formatDisplayDate(d.reportDate),
              }))}
              placeholder={savedDates.length ? "Open saved date" : "No saved reports yet"}
              searchable
              className="w-44"
              menuTitle="Saved dates"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!isSelectedSaved) {
                setStatus("Select a saved report first.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!isSelectedSaved || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete report
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading hardness report…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Hardness Test Report"
            subline={formatDisplayDate(reportDate)}
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={header.docRef}
                    onChange={(e) => updateHeader("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="Doc Ref"
                  />
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1500px] border-collapse">
                <thead>
                  <tr>
                    <th className={th} rowSpan={2}>
                      Date
                    </th>
                    <th className={th} rowSpan={2}>
                      Item Name
                    </th>
                    <th className={th} rowSpan={2}>
                      Heat No
                    </th>
                    <th className={th} rowSpan={2}>
                      Grade
                    </th>
                    <th className={th} rowSpan={2}>
                      Lot Qty
                    </th>
                    <th className={th} rowSpan={2}>
                      Hardness specification
                    </th>
                    <th className={th} rowSpan={2}>
                      Sample Qty
                    </th>
                    <th className={th} rowSpan={2}>
                      Ball Size
                    </th>
                    <th className={th} rowSpan={2}>
                      Load in Kg
                    </th>
                    <th className={th} colSpan={READING_COUNT}>
                      Readings
                    </th>
                    <th className={th} rowSpan={2}>
                      Remark
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    {Array.from({ length: READING_COUNT }, (_, i) => (
                      <th key={`rh-${i}`} className={th}>
                        {i + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`hr-${index}`} className="odd:bg-white even:bg-slate-50/40">
                      <td className={`${td} min-w-[130px]`}>
                        <AppDatePicker
                          selected={parseDateString(row.entryDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "entryDate", toDateString(date))
                          }
                          dateFormat="dd/MM/yyyy"
                          placeholderText="DD/MM/YYYY"
                          isClearable
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[200px]`}>
                        <PartMasterSelect
                          className="min-w-[180px]"
                          partName={splitItemName(row.itemName).partName}
                          partNumber={splitItemName(row.itemName).partNumber}
                          value={row.itemName}
                          onSelect={(p) => {
                            const name = p.partName.trim().toLowerCase();
                            const number = p.partNumber.trim().toLowerCase();
                            const match = partMasterRows.find((rowPm) => {
                              const pName = rowPm.partName.trim().toLowerCase();
                              const pNumber = rowPm.partNumber.trim().toLowerCase();
                              if (number && pNumber === number) return !name || pName === name;
                              return Boolean(name && pName === name);
                            });
                            setRows((prev) => {
                              const next = [...prev];
                              const grade = match?.grade?.trim() || "";
                              next[index] = {
                                ...next[index],
                                itemName: formatPartLabel(p),
                                grade,
                                specification: resolveHardnessSpecification(
                                  grade,
                                  match?.hardnessSpecification?.trim() || ""
                                ),
                              };
                              return next;
                            });
                          }}
                          placeholder="Select item / part"
                        />
                      </td>
                      <td className={`${td} min-w-[110px]`}>
                        <HeatNoInput
                          value={row.heatNo}
                          date={row.entryDate || reportDate}
                          onChange={(v) => updateRow(index, "heatNo", v)}
                        />
                      </td>
                      <td className={`${td} min-w-[80px]`}>
                        <input
                          type="text"
                          value={row.grade}
                          readOnly
                          tabIndex={-1}
                          title="Auto-filled from Part Master"
                          placeholder="Auto"
                          className={`${inputBase} bg-slate-50 cursor-default`}
                        />
                      </td>
                      <td className={`${td} min-w-[70px]`}>
                        <input
                          type="text"
                          value={row.lotQty}
                          onChange={(e) => updateRow(index, "lotQty", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[140px]`}>
                        <input
                          type="text"
                          value={row.specification}
                          onChange={(e) => updateRow(index, "specification", e.target.value)}
                          placeholder="Auto from grade"
                          title="Hardness specification from grade chart (BHN). Editable override allowed."
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} min-w-[70px]`}>
                        <input
                          type="text"
                          value={row.sampleQty}
                          onChange={(e) => updateRow(index, "sampleQty", e.target.value)}
                          className={`${inputBase} text-center`}
                        />
                      </td>
                      <td className={`${td} min-w-[70px]`}>
                        <input
                          type="text"
                          value={row.ballSize}
                          onChange={(e) => updateRow(index, "ballSize", e.target.value)}
                          className={`${inputBase} text-center`}
                          placeholder="5 / 10 / other"
                        />
                      </td>
                      <td className={`${td} min-w-[70px]`}>
                        <input
                          type="text"
                          value={row.loadKg}
                          readOnly={loadKgForBallSize(row.ballSize) != null}
                          tabIndex={loadKgForBallSize(row.ballSize) != null ? -1 : undefined}
                          onChange={(e) => updateRow(index, "loadKg", e.target.value)}
                          className={`${inputBase} text-center ${
                            loadKgForBallSize(row.ballSize) != null ? "bg-slate-50 cursor-default" : ""
                          }`}
                          title={
                            loadKgForBallSize(row.ballSize) != null
                              ? "Auto from ball size (5 → 750, 10 → 3000)"
                              : "Enter load in kg"
                          }
                          placeholder="Load"
                        />
                      </td>
                      {Array.from({ length: READING_COUNT }, (_, r) => (
                        <td key={`rd-${index}-${r}`} className={`${td} min-w-[52px]`}>
                          <input
                            type="text"
                            value={row.readings[r] || ""}
                            onChange={(e) => updateReading(index, r, e.target.value)}
                            className={`${inputBase} text-center`}
                          />
                        </td>
                      ))}
                      <td className={`${td} min-w-[110px]`}>
                        <input
                          type="text"
                          value={row.remark}
                          onChange={(e) => updateRow(index, "remark", e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className={`${td} text-center`}>
                        <button
                          type="button"
                          onClick={() => removeRow(index)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PortalSheetBanner>
        )}
      </div>

      {deleteOpen ? (
        <div className="fixed inset-0 z-[12000] flex items-center justify-center p-4" role="dialog">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/45"
            aria-label="Close"
            onClick={() => !deleting && setDeleteOpen(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 p-5 w-full max-w-md">
            <h3 className="text-sm font-extrabold text-slate-900">Delete hardness report?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Report for {formatDisplayDate(reportDate)} will be removed permanently.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteOpen(false)}
                className="text-xs font-bold rounded-xl px-3.5 py-2 border border-slate-200 bg-white text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
