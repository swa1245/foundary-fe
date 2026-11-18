import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, ClipboardList, FileSpreadsheet, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import PortalSheetBanner from "../components/PortalSheetBanner";
import AppDatePicker from "../components/AppDatePicker";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_DANGER,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import { exportFormalExcel, EXPORT_BTN_CLASS } from "../utils/formalExcelExport";
import {
  blankPoint,
  blankSection,
  deletePreventiveWorkInstruction,
  getPreventiveWorkInstruction,
  savePreventiveWorkInstruction,
  type WorkInstructionRow,
} from "../api/preventiveWorkInstruction";

const inputCls = `${PORTAL_INPUT} h-10 px-3 text-sm`;
const cellInput = `${PORTAL_INPUT} text-left`;

function parseDateString(value: string): Date | null {
  const iso = String(value || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return null;
  const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function toDateString(date: Date | null): string {
  if (!date) return "";
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

function displayDate(value: string) {
  const date = parseDateString(value);
  if (!date) return value || "";
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

export default function PreventiveWorkInstructionPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [refNo, setRefNo] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [revNo, setRevNo] = useState("");
  const [revDate, setRevDate] = useState("");
  const [rows, setRows] = useState<WorkInstructionRow[]>([]);
  const [found, setFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const applySheet = (sheet: {
    found?: boolean;
    refNo?: string;
    issueDate?: string;
    revNo?: string;
    revDate?: string;
    rows?: WorkInstructionRow[];
  }) => {
    setFound(Boolean(sheet.found));
    setRefNo(sheet.refNo || "");
    setIssueDate(sheet.issueDate || "");
    setRevNo(sheet.revNo || "");
    setRevDate(sheet.revDate || "");
    setRows(sheet.rows || []);
  };

  const loadSheet = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      applySheet(await getPreventiveWorkInstruction());
    } catch (err) {
      setRows([]);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadSheet();
  }, [user, loadSheet]);

  const updateRow = (index: number, patch: Partial<WorkInstructionRow>) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await savePreventiveWorkInstruction({ refNo, issueDate, revNo, revDate, rows });
      applySheet(saved);
      setStatus(saved.message || "Work instruction saved.");
      setStatusType("success");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const reset = await deletePreventiveWorkInstruction();
      setDeleteOpen(false);
      applySheet(reset);
      setStatus("Saved copy removed.");
      setStatusType("success");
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
        fileName: "Preventive_Maintenance_Work_Instruction",
        sheetName: "Work Instruction",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "WORK INSTRUCTION FOR PREVENTIVE MAINTENANCE",
        formRef: refNo,
        meta: [
          { label: "Issue date", value: displayDate(issueDate) },
          { label: "Rev. no.", value: revNo },
          { label: "Rev. date", value: displayDate(revDate) },
        ],
        columns: [
          { header: "Sr No", width: 10 },
          { header: "Maintenance Points", width: 62 },
          { header: "Freq.", width: 10 },
          { header: "Remarks", width: 28 },
        ],
        rows: rows.map((row) =>
          row.kind === "section"
            ? { section: true, label: row.title || "Section" }
            : [row.srNo, row.point, row.freq, row.remarks]
        ),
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

  const pointCount = rows.filter((row) => row.kind === "point").length;

  return (
    <AppLayout
      user={user}
      activeCategoryId="maintenance"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardList}
          title="Work Instruction for Preventive Maintenance"
          subtitle="Maintenance"
          countLabel={`${pointCount} point${pointCount === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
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
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          }
        />

        {status ? (
          <PortalStatusBanner
            message={status}
            variant={statusType === "error" ? "error" : statusType === "saving" ? "saving" : "success"}
            className="mb-3"
          />
        ) : null}

        {loading ? (
          <PortalLoadingPanel message="Loading work instruction…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Work Instruction for Preventive Maintenance"
            metaFields={[
              {
                label: "Ref. No.",
                children: (
                  <input value={refNo} onChange={(e) => setRefNo(e.target.value)} className={inputCls} />
                ),
              },
              {
                label: "Issue",
                children: (
                  <AppDatePicker
                    selected={parseDateString(issueDate)}
                    onChange={(date: Date | null) => setIssueDate(toDateString(date))}
                    dateFormat="dd.MM.yyyy"
                    placeholderText="Issue date"
                    className={inputCls}
                    isClearable
                  />
                ),
              },
              {
                label: "Rev. No.",
                children: (
                  <input value={revNo} onChange={(e) => setRevNo(e.target.value)} className={inputCls} />
                ),
              },
              {
                label: "Rev. Dt.",
                children: (
                  <AppDatePicker
                    selected={parseDateString(revDate)}
                    onChange={(date: Date | null) => setRevDate(toDateString(date))}
                    dateFormat="dd.MM.yyyy"
                    placeholderText="Rev. date"
                    className={inputCls}
                    isClearable
                  />
                ),
              },
            ]}
          >
            <div className="px-4 py-3 flex flex-wrap items-center justify-end gap-3 border-b border-slate-200">
              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, blankSection(1)])}
                className={PORTAL_BTN_SECONDARY}
              >
                <Plus className="w-3.5 h-3.5" />
                Add section
              </button>
              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, blankPoint()])}
                className={PORTAL_BTN_SECONDARY}
              >
                <Plus className="w-3.5 h-3.5" />
                Add point
              </button>
              {found ? (
                <button type="button" onClick={() => setDeleteOpen(true)} className={PORTAL_BTN_DANGER}>
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete saved
                </button>
              ) : null}
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-[860px] w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className={`${PORTAL_TH} w-16`}>Sr No</th>
                    <th className={`${PORTAL_TH} text-left`}>Maintenance Points</th>
                    <th className={`${PORTAL_TH} w-20`}>Freq.</th>
                    <th className={`${PORTAL_TH} min-w-[180px]`}>Remarks</th>
                    <th className={`${PORTAL_TH} w-12 print:hidden`}> </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) =>
                    row.kind === "section" ? (
                      <tr key={`s-${index}`} className="bg-[#eef3f9]">
                        <td colSpan={4} className="px-3 py-2">
                          <input
                            value={row.title}
                            onChange={(e) => updateRow(index, { title: e.target.value })}
                            className={`${cellInput} font-extrabold text-[#1b365d] ${row.level === 2 ? "pl-6" : ""}`}
                            placeholder="Section"
                          />
                        </td>
                        <td className={`${PORTAL_TD} print:hidden`}>
                          <button
                            type="button"
                            onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
                            className="w-full h-9 text-rose-600 hover:bg-rose-50 rounded-lg"
                            title="Remove section"
                          >
                            <Trash2 className="w-3.5 h-3.5 mx-auto" />
                          </button>
                        </td>
                      </tr>
                    ) : (
                      <tr key={`p-${index}`} className="bg-white">
                        <td className={PORTAL_TD}>
                          <input
                            value={row.srNo}
                            onChange={(e) => updateRow(index, { srNo: e.target.value })}
                            className={`${cellInput} text-center`}
                          />
                        </td>
                        <td className={PORTAL_TD}>
                          <input
                            value={row.point}
                            onChange={(e) => updateRow(index, { point: e.target.value })}
                            className={cellInput}
                          />
                        </td>
                        <td className={PORTAL_TD}>
                          <input
                            value={row.freq}
                            onChange={(e) => updateRow(index, { freq: e.target.value })}
                            className={`${cellInput} text-center`}
                          />
                        </td>
                        <td className={PORTAL_TD}>
                          <input
                            value={row.remarks}
                            onChange={(e) => updateRow(index, { remarks: e.target.value })}
                            className={cellInput}
                          />
                        </td>
                        <td className={`${PORTAL_TD} print:hidden`}>
                          <button
                            type="button"
                            onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
                            className="w-full h-9 text-rose-600 hover:bg-rose-50 rounded-lg"
                            title="Remove point"
                          >
                            <Trash2 className="w-3.5 h-3.5 mx-auto" />
                          </button>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </PortalSheetBanner>
        )}
      </div>

      {deleteOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-black text-slate-900">Remove the saved copy?</h3>
            <p className="mt-2 text-sm font-medium text-slate-600">
              The saved work instruction is deleted. The maintenance points are shown again. Frequency is filled only for Micrometal.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteOpen(false)} className={PORTAL_BTN_SECONDARY}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={deleting}
                className={PORTAL_BTN_DANGER}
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
