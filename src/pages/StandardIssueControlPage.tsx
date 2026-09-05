import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardList,
  FileSpreadsheet,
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
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankStandardIssueRow,
  deleteStandardIssueControl,
  getStandardIssueControl,
  saveStandardIssueControl,
  type StandardIssueRow,
} from "../api/standardIssueControl";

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

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;

export default function StandardIssueControlPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [docRef, setDocRef] = useState("");
  const [rows, setRows] = useState<StandardIssueRow[]>([blankStandardIssueRow(1)]);
  const [found, setFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const load = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getStandardIssueControl();
      setFound(data.found);
      setDocRef(data.docRef || "");
      setRows(data.rows.length ? data.rows : [blankStandardIssueRow(1)]);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setFound(false);
      setDocRef("");
      setRows([blankStandardIssueRow(1)]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const updateRow = <K extends keyof StandardIssueRow>(
    index: number,
    key: K,
    value: StandardIssueRow[K]
  ) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [key]: value };
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, blankStandardIssueRow(prev.length + 1)]);

  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveStandardIssueControl({ docRef, rows });
      setFound(true);
      setDocRef(saved.docRef);
      setRows(saved.rows.length ? saved.rows : [blankStandardIssueRow(1)]);
      setStatus("Standard Issue Control saved.");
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
      await deleteStandardIssueControl();
      setDeleteOpen(false);
      setFound(false);
      setDocRef("");
      setRows([blankStandardIssueRow(1)]);
      setStatus("Standard Issue Control deleted.");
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
        fileName: "Standard_Issue_Control",
        sheetName: "Standard Issue Control",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "NATIONAL / INTERNATIONAL / CUSTOMER STANDARDS ISSUE CONTROL",
        formRef: docRef.trim() || "",
        meta: [{ label: "Doc Ref", value: docRef.trim() || "—" }],
        columns: [
          { header: "Sr No", width: 6 },
          { header: "Issue Date", width: 12 },
          { header: "Name of Copy Holder", width: 20 },
          { header: "Designation", width: 16 },
          { header: "Standard Description", width: 28 },
          { header: "Sign of Recipient", width: 14 },
          { header: "Std. Return Date", width: 12 },
          { header: "Sign of MR", width: 12 },
        ],
        rows: rows.map((r) => [
          r.srNo,
          formatDisplayDate(r.issueDate),
          r.copyHolder,
          r.designation,
          r.description,
          r.signRecipient,
          formatDisplayDate(r.returnDate),
          r.signMr,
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
      activeCategoryId="management-representative"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardList}
          title="National / International / Customer Standards Issue Control"
          subtitle="Management Representative"
          countLabel={`${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={addRow} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add row
              </button>
              <button type="button" onClick={() => void handleExport()} className={EXPORT_BTN_CLASS}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
              {found ? (
                <button type="button" onClick={() => setDeleteOpen(true)} className={PORTAL_BTN_DANGER}>
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              ) : null}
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
            variant={
              statusType === "error" ? "error" : statusType === "saving" ? "saving" : "success"
            }
            className="mb-3"
          />
        ) : null}

        {loading ? (
          <PortalLoadingPanel label="Loading standard issue control…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Standard Issue Control"
            subline="National & international / customer standards"
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={docRef}
                    onChange={(e) => setDocRef(e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="Doc Ref"
                  />
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`}>Sr No</th>
                    <th className={`${th} w-36`}>Issue Date</th>
                    <th className={`${th} w-52`}>Name of Copy Holder</th>
                    <th className={`${th} w-48`}>Designation</th>
                    <th className={th}>Standard Description</th>
                    <th className={`${th} w-44`}>Sign of Recipient</th>
                    <th className={`${th} w-36`}>Std. Return Date</th>
                    <th className={`${th} w-44`}>Sign of MR</th>
                    <th className={`${th} w-12`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`std-${index}`} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className={`${td} text-center font-bold text-slate-600`}>{row.srNo}</td>
                      <td className={td}>
                        <AppDatePicker
                          selected={parseDateString(row.issueDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "issueDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          isClearable
                          placeholderText="Date"
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.copyHolder}
                          onChange={(e) => updateRow(index, "copyHolder", e.target.value)}
                          placeholder="Holder name"
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.designation}
                          onChange={(e) => updateRow(index, "designation", e.target.value)}
                          placeholder="e.g. Quality Head"
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.description}
                          onChange={(e) => updateRow(index, "description", e.target.value)}
                          placeholder="Standard details…"
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.signRecipient}
                          onChange={(e) => updateRow(index, "signRecipient", e.target.value)}
                          placeholder="Signature/Initial"
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <AppDatePicker
                          selected={parseDateString(row.returnDate)}
                          onChange={(date: Date | null) =>
                            updateRow(index, "returnDate", toDateString(date))
                          }
                          dateFormat="dd.MM.yyyy"
                          isClearable
                          placeholderText="Date"
                          className={inputBase}
                        />
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.signMr}
                          onChange={(e) => updateRow(index, "signMr", e.target.value)}
                          placeholder="MR Signature"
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete standard issue control?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              All standard issue entries for this organization will be removed.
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
