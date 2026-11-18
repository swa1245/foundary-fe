import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import PortalSheetBanner from "../components/PortalSheetBanner";
import {
  PORTAL_BTN_BACK,
  PORTAL_BTN_PRIMARY,
  PORTAL_BTN_SECONDARY,
  PORTAL_CATEGORY_SUBTITLE,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankQualityUploadRow,
  getQualityUploadRegister,
  QUALITY_UPLOAD_REGISTERS,
  saveQualityUploadRegister,
  uploadQualityRegisterFile,
  type QualityUploadRegisterKey,
  type QualityUploadRow,
} from "../api/qualityUploadRegister";

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;

function getFileIconLabel(fileName: string) {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  if (["pdf"].includes(ext)) return "PDF";
  if (["xls", "xlsx", "csv"].includes(ext)) return "XLS";
  if (["doc", "docx"].includes(ext)) return "DOC";
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return "IMG";
  return "FILE";
}

type Props = {
  registerKey: QualityUploadRegisterKey;
  categoryId?: string;
  subtitle?: string;
};

export default function QualityUploadRegisterPage({
  registerKey,
  categoryId = "quality-control",
  subtitle = PORTAL_CATEGORY_SUBTITLE,
}: Props) {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const meta = QUALITY_UPLOAD_REGISTERS[registerKey];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadRowIndexRef = useRef<number | null>(null);

  const [rows, setRows] = useState<QualityUploadRow[]>([blankQualityUploadRow(1)]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingRow, setUploadingRow] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";
  const uploadedCount = useMemo(() => rows.filter((r) => r.fileUrl).length, [rows]);

  const load = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const list = await getQualityUploadRegister(registerKey);
      setRows(list.length ? list : [blankQualityUploadRow(1)]);
    } catch (err) {
      console.error(err);
      setRows([blankQualityUploadRow(1)]);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
    } finally {
      setLoading(false);
    }
  }, [registerKey]);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const updateRow = (index: number, field: keyof QualityUploadRow, value: string) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => [...prev, blankQualityUploadRow(prev.length + 1)]);
  };

  const removeRow = (index: number) => {
    setRows((prev) => {
      if (prev.length <= 1) return [blankQualityUploadRow(1)];
      return prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }));
    });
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
      const result = await uploadQualityRegisterFile(registerKey, file);
      setRows((prev) => {
        const next = [...prev];
        next[index] = {
          ...next[index],
          fileUrl: result.url,
          fileName: next[index].fileName || result.fileName || file.name,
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
      next[index] = { ...next[index], fileUrl: "" };
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveQualityUploadRegister(registerKey, rows);
      setRows(saved.length ? saved : [blankQualityUploadRow(1)]);
      setStatus(`${meta.title} saved.`);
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
      activeCategoryId={categoryId}
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={FileText}
          title={meta.title}
          subtitle={subtitle}
          countLabel={`${uploadedCount} file${uploadedCount === 1 ? "" : "s"}`}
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

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => void handleFileSelected(e)}
        />

        {loading ? (
          <PortalLoadingPanel message={`Loading ${meta.title}…`} />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title={meta.title}
            subline="Document name + upload · max 25 MB"
            metaFields={[
              {
                label: "Files",
                children: (
                  <span className="text-xs font-bold text-slate-700">
                    {uploadedCount} / {rows.length}
                  </span>
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`}>Sr.</th>
                    <th className={`${th} w-[45%]`}>Document / File Name</th>
                    <th className={th}>File</th>
                    <th className={`${th} w-12`} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={`${registerKey}-${index}`}
                      className="border-b border-slate-100 hover:bg-slate-50/60"
                    >
                      <td className={`${td} text-center font-bold text-slate-600`}>{row.srNo}</td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.fileName}
                          onChange={(e) => updateRow(index, "fileName", e.target.value)}
                          placeholder="Enter document name"
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      <td className={`${td} px-3`}>
                        {row.fileUrl ? (
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-100 text-xs font-bold text-slate-700 max-w-[220px]">
                              <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span className="text-[9px] font-extrabold text-emerald-700 uppercase">
                                {getFileIconLabel(row.fileName)}
                              </span>
                              <span className="truncate">{row.fileName || "File"}</span>
                            </span>
                            <a
                              href={row.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#1b365d] bg-[#1b365d]/[0.06] hover:bg-[#1b365d]/10"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Open
                            </a>
                            <button
                              type="button"
                              onClick={() => openFilePicker(index)}
                              className="text-xs font-bold text-slate-500 hover:text-slate-800 hover:underline px-1"
                            >
                              Replace
                            </button>
                            <button
                              type="button"
                              onClick={() => clearFile(index)}
                              className="text-xs font-bold text-rose-500 hover:text-rose-700 hover:underline px-1"
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openFilePicker(index)}
                            disabled={uploadingRow === index}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-dashed border-[#1b365d]/25 bg-[#eef3f9]/50 text-[#1b365d] text-xs font-bold hover:bg-[#eef3f9] disabled:opacity-60"
                          >
                            {uploadingRow === index ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            {uploadingRow === index ? "Uploading…" : "Select & Upload File"}
                          </button>
                        )}
                      </td>
                      <td className={`${td} text-center`}>
                        <button
                          type="button"
                          onClick={() => removeRow(index)}
                          className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                          title="Remove row"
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
    </AppLayout>
  );
}
