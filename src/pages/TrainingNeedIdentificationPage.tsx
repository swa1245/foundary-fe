import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  Plus,
  Save,
  Trash2,
  UserPlus,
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
  PORTAL_FIELD_LABEL,
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankTrainingNeedData,
  blankTrainingNeedRow,
  deleteTrainingNeedIdentification,
  getTrainingNeedIdentification,
  saveTrainingNeedIdentification,
  type TrainingNeedData,
  type TrainingNeedRow,
} from "../api/trainingNeedIdentification";

const th = PORTAL_TH;
const td = PORTAL_TD;
const inputBase = PORTAL_INPUT;
const fieldLabel = PORTAL_FIELD_LABEL;

export default function TrainingNeedIdentificationPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<TrainingNeedData>(() => blankTrainingNeedData());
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
      setData(await getTrainingNeedIdentification());
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setData(blankTrainingNeedData());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const setEmployees = (employees: string[]) => {
    setData((prev) => ({
      ...prev,
      employees,
      rows: prev.rows.map((r) => ({
        ...r,
        marks: Array.from({ length: employees.length }, (_, i) => Boolean(r.marks[i])),
      })),
    }));
  };

  const updateEmployeeName = (index: number, name: string) => {
    setData((prev) => {
      const employees = [...prev.employees];
      employees[index] = name;
      return { ...prev, employees };
    });
  };

  const addEmployee = () => {
    setEmployees([...data.employees, ""]);
  };

  const removeEmployee = (index: number) => {
    if (data.employees.length <= 1) return;
    setData((prev) => ({
      ...prev,
      employees: prev.employees.filter((_, i) => i !== index),
      rows: prev.rows.map((r) => ({
        ...r,
        marks: r.marks.filter((_, i) => i !== index),
      })),
    }));
  };

  const updateRow = <K extends keyof TrainingNeedRow>(
    index: number,
    key: K,
    value: TrainingNeedRow[K]
  ) => {
    setData((prev) => {
      const rows = [...prev.rows];
      rows[index] = { ...rows[index], [key]: value };
      return { ...prev, rows };
    });
  };

  const toggleMark = (rowIndex: number, empIndex: number) => {
    setData((prev) => {
      const rows = [...prev.rows];
      const marks = [...rows[rowIndex].marks];
      marks[empIndex] = !marks[empIndex];
      rows[rowIndex] = { ...rows[rowIndex], marks };
      return { ...prev, rows };
    });
  };

  const addRow = () => {
    setData((prev) => ({
      ...prev,
      rows: [...prev.rows, blankTrainingNeedRow(prev.rows.length + 1, prev.employees.length)],
    }));
  };

  const removeRow = (index: number) => {
    setData((prev) => ({
      ...prev,
      rows: prev.rows
        .filter((_, i) => i !== index)
        .map((r, i) => ({ ...r, srNo: i + 1 })),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const saved = await saveTrainingNeedIdentification({
        docRef: data.docRef,
        employees: data.employees,
        rows: data.rows,
        preparedBy: data.preparedBy,
        verifiedBy: data.verifiedBy,
      });
      setData(saved);
      setStatus("Training Need Identification saved.");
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
      await deleteTrainingNeedIdentification();
      setDeleteOpen(false);
      setData(blankTrainingNeedData());
      setStatus("Training Need Identification deleted.");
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
        fileName: "Training_Need_Identification",
        sheetName: "Training Need ID",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "TRAINING NEED IDENTIFICATION",
        formRef: data.docRef.trim() || "",
        meta: [
          { label: "Prepared By", value: data.preparedBy || "—" },
          { label: "Verified By", value: data.verifiedBy || "—" },
        ],
        columns: [
          { header: "Sr No", width: 6 },
          { header: "Training topic", width: 28 },
          ...data.employees.map((name, i) => ({
            header: name.trim() || `Emp ${i + 1}`,
            width: 10,
          })),
        ],
        rows: data.rows.map((r) => [
          r.srNo,
          r.topic,
          ...r.marks.map((m) => (m ? "✓" : "")),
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
      activeCategoryId="hr-training"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={GraduationCap}
          title="Training Need Identification"
          subtitle="HR And Training"
          countLabel={`${data.rows.length} topic${data.rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={addRow} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add topic
              </button>
              <button type="button" onClick={addEmployee} className={PORTAL_BTN_SECONDARY}>
                <UserPlus className="w-3.5 h-3.5" />
                Add employee
              </button>
              <button type="button" onClick={() => void handleExport()} className={EXPORT_BTN_CLASS}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel
              </button>
              {data.found ? (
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
          <PortalLoadingPanel label="Loading training need identification…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Training Need Identification"
            subline="Topic × employee matrix"
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={data.docRef}
                    onChange={(e) => setData((prev) => ({ ...prev, docRef: e.target.value }))}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="Doc Ref"
                  />
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`} rowSpan={2}>
                      Sr No
                    </th>
                    <th className={`${th} min-w-[200px]`} rowSpan={2}>
                      Training topic
                    </th>
                    <th className={th} colSpan={data.employees.length}>
                      Name of Employee
                    </th>
                    <th className={`${th} w-12`} rowSpan={2} />
                  </tr>
                  <tr>
                    {data.employees.map((name, empIndex) => (
                      <th key={`emp-h-${empIndex}`} className={`${th} min-w-[88px] p-1 align-bottom`}>
                        <div className="flex flex-col gap-1">
                          <input
                            type="text"
                            value={name}
                            onChange={(e) => updateEmployeeName(empIndex, e.target.value)}
                            placeholder={`Emp ${empIndex + 1}`}
                            className="w-full px-1 py-1 text-[10px] font-bold text-slate-700 border border-slate-200 rounded-md bg-white outline-none focus:border-[#1b365d]"
                          />
                          {data.employees.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => removeEmployee(empIndex)}
                              className="text-[9px] font-bold text-rose-500 hover:underline"
                            >
                              Remove
                            </button>
                          ) : null}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row, rowIndex) => (
                    <tr key={`tni-${rowIndex}`} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className={`${td} text-center font-bold text-slate-600`}>{row.srNo}</td>
                      <td className={td}>
                        <input
                          type="text"
                          value={row.topic}
                          onChange={(e) => updateRow(rowIndex, "topic", e.target.value)}
                          placeholder="Training topic…"
                          className={`${inputBase} text-left`}
                        />
                      </td>
                      {row.marks.map((marked, empIndex) => (
                        <td key={`mark-${rowIndex}-${empIndex}`} className={`${td} text-center`}>
                          <input
                            type="checkbox"
                            checked={marked}
                            onChange={() => toggleMark(rowIndex, empIndex)}
                            className="w-4 h-4 text-[#1b365d] border-slate-300 rounded cursor-pointer"
                            title={
                              data.employees[empIndex]?.trim()
                                ? data.employees[empIndex]
                                : `Employee ${empIndex + 1}`
                            }
                          />
                        </td>
                      ))}
                      <td className={`${td} text-center`}>
                        <button
                          type="button"
                          onClick={() => removeRow(rowIndex)}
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border-t border-slate-200 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Prepared By</label>
                <input
                  type="text"
                  value={data.preparedBy}
                  onChange={(e) => setData((prev) => ({ ...prev, preparedBy: e.target.value }))}
                  className={inputBase}
                  placeholder="Prepared By"
                />
              </div>
              <div>
                <label className={fieldLabel}>Verified By</label>
                <input
                  type="text"
                  value={data.verifiedBy}
                  onChange={(e) => setData((prev) => ({ ...prev, verifiedBy: e.target.value }))}
                  className={inputBase}
                  placeholder="Verified By"
                />
              </div>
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
            <h3 className="text-sm font-extrabold text-slate-900">
              Delete training need identification?
            </h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              Saved matrix data for this organization will be removed.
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
