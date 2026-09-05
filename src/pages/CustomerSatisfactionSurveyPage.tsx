import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ExternalLink,
  Loader2,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankSurveyRow,
  getCustomerSurvey,
  saveCustomerSurvey,
  uploadSurveyFile,
  type CustomerSurveyRow,
} from "../api/customerSurvey";

const th =
  "border border-slate-300 px-1.5 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg";

export default function CustomerSatisfactionSurveyPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadRowIndexRef = useRef<number | null>(null);

  const [rows, setRows] = useState<CustomerSurveyRow[]>([blankSurveyRow(1)]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingRow, setUploadingRow] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const uploadedCount = useMemo(() => rows.filter((r) => r.fileUrl).length, [rows]);

  const load = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const list = await getCustomerSurvey();
      setRows(list.length ? list : [blankSurveyRow(1)]);
    } catch (err) {
      console.error(err);
      setRows([blankSurveyRow(1)]);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const updateRow = (index: number, field: keyof CustomerSurveyRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => [...prev, blankSurveyRow(prev.length + 1)]);
  };

  const removeRow = (index: number) => {
    setRows((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const openFilePicker = (index: number) => {
    uploadRowIndexRef.current = index;
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const index = uploadRowIndexRef.current;
    event.target.value = "";
    if (!file || index == null) return;

    setUploadingRow(index);
    setStatus(`Uploading ${file.name}…`);
    setStatusType("saving");
    try {
      const result = await uploadSurveyFile(file);
      setRows((prev) => {
        const next = [...prev];
        next[index] = {
          ...next[index],
          fileUrl: result.url,
          fileName: result.fileName || file.name,
          title: next[index].title || file.name.replace(/\.[^.]+$/, ""),
        };
        return next;
      });
      setStatus("File uploaded. Click Save to store.");
      setStatusType("success");
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Upload failed");
      setStatusType("error");
    } finally {
      setUploadingRow(null);
      uploadRowIndexRef.current = null;
    }
  };

  const clearFile = (index: number) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], fileUrl: "", fileName: "" };
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveCustomerSurvey(rows);
      setRows(saved.length ? saved : [blankSurveyRow(1)]);
      setStatus("Customer Satisfaction Survey saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to save");
      setStatusType("error");
    } finally {
      setSaving(false);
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
      activeCategoryId="marketing-development"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={Star}
          title="Customer Satisfaction Survey"
          subtitle="Marketing & Development · Upload any file type"
          countLabel={`${uploadedCount} file${uploadedCount === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigate("/");
                  sessionStorage.setItem(
                    "foundary_active_category",
                    "marketing-development"
                  );
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#1b365d] hover:text-white transition-all"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                Add row
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || loading}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-[#1b365d] text-white hover:bg-[#152c4f] disabled:opacity-60 transition-all"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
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
          />
        ) : null}

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => void handleFileSelected(e)}
        />

        {loading ? (
          <PortalLoadingPanel message="Loading surveys…" />
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200">
              <div className="sm:col-span-5 px-4 py-3 bg-slate-50">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                  Uploads
                </p>
                <p className="text-sm font-black tracking-wide text-[#1b365d]">
                  {rows.length} row{rows.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="sm:col-span-7 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  Any file type · max 25 MB
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Customer Satisfaction Survey
                </h2>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse">
                <thead>
                  <tr>
                    <th className={th}>Sr.</th>
                    <th className={`${th} text-left`}>Title / Description</th>
                    <th className={th}>File</th>
                    <th className={`${th} text-left`}>Remarks</th>
                    <th className={th}> </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => (
                    <tr key={`cs-${idx}`} className="hover:bg-slate-50/80">
                      <td className={`${td} text-center text-[11px] font-bold text-slate-500 w-12`}>
                        {row.srNo}
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.title}
                          onChange={(e) => updateRow(idx, "title", e.target.value)}
                          className={inputBase}
                          placeholder="Survey title / period"
                        />
                      </td>
                      <td className={`${td} px-2 py-1.5`}>
                        <div className="flex flex-wrap items-center gap-2 justify-center">
                          {row.fileUrl ? (
                            <>
                              <a
                                href={row.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1b365d] hover:underline max-w-[160px] truncate"
                                title={row.fileName || "Open file"}
                              >
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                {row.fileName || "Open"}
                              </a>
                              <button
                                type="button"
                                onClick={() => clearFile(idx)}
                                className="text-[10px] font-bold text-rose-600 hover:underline"
                              >
                                Remove
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openFilePicker(idx)}
                              disabled={uploadingRow === idx}
                              className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3 py-1.5 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] disabled:opacity-60"
                            >
                              {uploadingRow === idx ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Upload className="w-3.5 h-3.5" />
                              )}
                              {uploadingRow === idx ? "Uploading…" : "Upload"}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.remarks}
                          onChange={(e) => updateRow(idx, "remarks", e.target.value)}
                          className={inputBase}
                          placeholder="Remarks"
                        />
                      </td>
                      <td className={`${td} text-center w-12`}>
                        <button
                          type="button"
                          onClick={() => removeRow(idx)}
                          className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          aria-label="Remove row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
