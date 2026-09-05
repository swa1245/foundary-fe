import { useCallback, useEffect, Fragment, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  FileSpreadsheet,
  GraduationCap,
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
  PORTAL_FIELD_LABEL,
  PORTAL_FILTER_BAR,
  PORTAL_HIGHLIGHT_INPUT,
  PORTAL_INPUT,
  PORTAL_TD,
  PORTAL_TH,
} from "../components/portalFormChrome";
import AppDatePicker from "../components/AppDatePicker";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankSkillMatrixData,
  blankSkillMatrixRow,
  cycleSkillRating,
  deleteSkillMatrix,
  getSkillMatrix,
  renumberRows,
  saveSkillMatrix,
  type SkillMatrixData,
  type SkillMatrixRow,
  type SkillRating,
} from "../api/skillMatrix";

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
const fieldLabel = PORTAL_FIELD_LABEL;

function ratingClass(rating: SkillRating) {
  if (rating === "NA") return "bg-slate-200 text-slate-700 border-slate-300";
  if (rating === "3") return "bg-[#1b365d] text-white border-[#1b365d]";
  if (rating === "2") return "bg-sky-100 text-sky-900 border-sky-200";
  if (rating === "1") return "bg-amber-50 text-amber-900 border-amber-200";
  if (rating === "0") return "bg-rose-50 text-rose-800 border-rose-200";
  return "bg-white text-slate-300 border-transparent hover:border-slate-200";
}

export default function SkillMatrixPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<SkillMatrixData>(() => blankSkillMatrixData());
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
      setData(await getSkillMatrix());
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setData(blankSkillMatrixData());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const updateMeta = <K extends keyof SkillMatrixData>(key: K, value: SkillMatrixData[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
  };

  const updateSkill = (index: number, value: string) => {
    setData((prev) => {
      const skills = [...prev.skills];
      skills[index] = value;
      return { ...prev, skills };
    });
  };

  const addSkill = () => {
    setData((prev) => ({
      ...prev,
      skills: [...prev.skills, ""],
      rows: prev.rows.map((r) => ({ ...r, ratings: [...r.ratings, "" as SkillRating] })),
    }));
  };

  const removeSkill = (index: number) => {
    if (data.skills.length <= 1) return;
    setData((prev) => ({
      ...prev,
      skills: prev.skills.filter((_, i) => i !== index),
      rows: prev.rows.map((r) => ({
        ...r,
        ratings: r.ratings.filter((_, i) => i !== index),
      })),
    }));
  };

  const updateRow = <K extends keyof SkillMatrixRow>(
    index: number,
    key: K,
    value: SkillMatrixRow[K]
  ) => {
    setData((prev) => {
      const rows = [...prev.rows];
      rows[index] = { ...rows[index], [key]: value };
      return { ...prev, rows };
    });
  };

  const cycleRating = (rowIndex: number, skillIndex: number) => {
    setData((prev) => {
      const rows = [...prev.rows];
      const ratings = [...rows[rowIndex].ratings] as SkillRating[];
      ratings[skillIndex] = cycleSkillRating(ratings[skillIndex] || "");
      rows[rowIndex] = { ...rows[rowIndex], ratings };
      return { ...prev, rows };
    });
  };

  const addEmployeeToSection = (section: string) => {
    setData((prev) => {
      const next = blankSkillMatrixRow(0, prev.skills.length, section);
      const lastInSection = [...prev.rows].reverse().findIndex((r) => r.section === section);
      const insertAt =
        lastInSection === -1
          ? prev.rows.length
          : prev.rows.length - lastInSection;
      const rows = [...prev.rows];
      rows.splice(insertAt, 0, next);
      return { ...prev, rows: renumberRows(rows) };
    });
  };

  const addSection = () => {
    setData((prev) => {
      let n = prev.sections.length + 1;
      let name = `SECTION ${n}`;
      const used = new Set(prev.sections.map((s) => s.toUpperCase()));
      while (used.has(name.toUpperCase())) {
        n += 1;
        name = `SECTION ${n}`;
      }
      return { ...prev, sections: [...prev.sections, name] };
    });
  };

  const renameSection = (index: number, value: string) => {
    setData((prev) => {
      const oldName = prev.sections[index];
      const sections = [...prev.sections];
      sections[index] = value;
      return {
        ...prev,
        sections,
        rows: prev.rows.map((r) =>
          r.section === oldName ? { ...r, section: value } : r
        ),
      };
    });
  };

  const removeSection = (index: number) => {
    setData((prev) => {
      const name = prev.sections[index];
      return {
        ...prev,
        sections: prev.sections.filter((_, i) => i !== index),
        rows: renumberRows(prev.rows.filter((r) => r.section !== name)),
      };
    });
  };

  const removeRow = (index: number) => {
    setData((prev) => ({
      ...prev,
      rows: renumberRows(prev.rows.filter((_, i) => i !== index)),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const { found: _f, ...payload } = data;
      const saved = await saveSkillMatrix(payload);
      setData(saved);
      setStatus("Skill Matrix saved.");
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
      await deleteSkillMatrix();
      setDeleteOpen(false);
      setData(blankSkillMatrixData());
      setStatus("Skill Matrix deleted.");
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
        fileName: "Skill_Matrix",
        sheetName: "Skill Matrix",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "SKILLS MATRIX",
        formRef: data.docRef.trim() || "",
        meta: [
          { label: "Period", value: data.periodLabel || "—" },
          { label: "Date", value: formatDisplayDate(data.matrixDate) },
          { label: "Prepared By", value: data.preparedBy || "—" },
          { label: "Approved By", value: data.approvedBy || "—" },
          {
            label: "Legend",
            value: "0 Cannot Do · 1 Unskilled · 2 Skilled · 3 Expert · NA Not Applicable",
          },
        ],
        columns: [
          { header: "Sr", width: 6 },
          { header: "Section", width: 18 },
          { header: "Employee Name", width: 22 },
          { header: "Designation", width: 18 },
          ...data.skills.map((s, i) => ({
            header: s.trim() || `Skill ${i + 1}`,
            width: 12,
          })),
        ],
        rows: data.rows.map((r) => [
          r.srNo,
          r.section,
          r.employeeName,
          r.designation,
          ...r.ratings.map((x) => x || ""),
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
          title="Skill Matrix"
          subtitle="HR And Training"
          countLabel={`${data.rows.length} employee${data.rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigate("/")} className={PORTAL_BTN_BACK}>
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button type="button" onClick={addSection} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add section
              </button>
              <button type="button" onClick={addSkill} className={PORTAL_BTN_SECONDARY}>
                <Plus className="w-3.5 h-3.5" />
                Add skill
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

        <div className={PORTAL_FILTER_BAR}>
          <div className="flex flex-col min-w-[200px] flex-1">
            <label className={fieldLabel}>Period</label>
            <input
              type="text"
              value={data.periodLabel}
              onChange={(e) => updateMeta("periodLabel", e.target.value)}
              placeholder="e.g. OCT25 TO APR 25"
              className={inputBase}
            />
          </div>
          <div className="flex flex-col min-w-[150px]">
            <label className={fieldLabel}>Date</label>
            <AppDatePicker
              selected={parseDateString(data.matrixDate)}
              onChange={(date: Date | null) => updateMeta("matrixDate", toDateString(date))}
              dateFormat="dd.MM.yyyy"
              isClearable
              placeholderText="Date"
              className={inputBase}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 mb-3 text-[11px] font-semibold text-slate-600 shadow-sm">
          <span className="font-extrabold uppercase tracking-wider text-slate-500 mr-2">Legend</span>
          <span className="mr-3"><strong>0</strong> Cannot Do</span>
          <span className="mr-3"><strong>1</strong> Can just do but unskilled</span>
          <span className="mr-3"><strong>2</strong> Skilled</span>
          <span className="mr-3"><strong>3</strong> Expert (can train others)</span>
          <span className="mr-3"><strong>NA</strong> Not Applicable</span>
          <span className="text-slate-400">· Click cell to cycle</span>
        </div>

        {loading ? (
          <PortalLoadingPanel label="Loading skill matrix…" />
        ) : (
          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Skills Matrix"
            subline={data.periodLabel || "Employee proficiency ratings"}
            metaFields={[
              {
                label: "Doc Ref",
                children: (
                  <input
                    type="text"
                    value={data.docRef}
                    onChange={(e) => updateMeta("docRef", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="Doc Ref"
                  />
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left border-collapse">
                <thead>
                  <tr>
                    <th className={`${th} w-12`}>Sr</th>
                    <th className={`${th} min-w-[160px]`}>Employee Name</th>
                    <th className={`${th} min-w-[140px]`}>Designation</th>
                    {data.skills.map((skill, skillIndex) => (
                      <th key={`sk-${skillIndex}`} className={`${th} w-14 p-1 align-bottom`}>
                        <div className="flex flex-col items-center gap-1 min-h-[120px] justify-end">
                          <input
                            type="text"
                            value={skill}
                            onChange={(e) => updateSkill(skillIndex, e.target.value)}
                            placeholder={`Skill ${skillIndex + 1}`}
                            className="w-10 h-24 text-[9px] font-bold text-slate-700 bg-white border border-slate-200 rounded-md px-0.5 outline-none focus:border-[#1b365d]"
                            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                          />
                          {data.skills.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => removeSkill(skillIndex)}
                              className="text-[8px] font-bold text-rose-500 hover:underline"
                            >
                              ×
                            </button>
                          ) : null}
                        </div>
                      </th>
                    ))}
                    <th className={`${th} w-12`} />
                  </tr>
                </thead>
                <tbody>
                  {data.sections.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3 + data.skills.length + 1}
                        className="px-4 py-12 text-center border border-slate-200"
                      >
                        <p className="text-sm font-bold text-slate-600">No sections yet</p>
                        <p className="mt-1 text-xs font-semibold text-slate-400">
                          Add a section first, then add employees in that section.
                        </p>
                        <button
                          type="button"
                          onClick={addSection}
                          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-[#1b365d] text-white hover:bg-[#152c4f]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add section
                        </button>
                      </td>
                    </tr>
                  ) : (
                    data.sections.map((section, sectionIndex) => {
                    const sectionRows = data.rows
                      .map((row, index) => ({ row, index }))
                      .filter(({ row }) => row.section === section);
                    const colSpan = 3 + data.skills.length + 1;
                    return (
                      <Fragment key={`sec-${sectionIndex}`}>
                        <tr className="bg-[#1b365d]">
                          <td colSpan={colSpan} className="px-3 py-1.5 border border-slate-300">
                            <div className="flex items-center gap-2 min-h-[32px]">
                              <input
                                type="text"
                                value={section}
                                onChange={(e) => renameSection(sectionIndex, e.target.value)}
                                className="flex-1 min-w-[160px] max-w-md h-8 px-2 text-[11px] font-extrabold uppercase tracking-wide text-white bg-white/10 border border-white/20 rounded-lg outline-none focus:bg-white/20"
                              />
                              <button
                                type="button"
                                onClick={() => addEmployeeToSection(section)}
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white text-[#1b365d] text-[11px] font-extrabold hover:bg-sky-50"
                                title={`Add employee to ${section}`}
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Add
                              </button>
                              {data.sections.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => removeSection(sectionIndex)}
                                  className="p-1.5 rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
                                  title="Remove section"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                        {sectionRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={colSpan}
                              className="px-4 py-3 text-[11px] font-semibold text-slate-400 border border-slate-200"
                            >
                              No employees in this section. Click Add.
                            </td>
                          </tr>
                        ) : (
                          sectionRows.map(({ row, index }) => (
                            <tr
                              key={`sm-${index}`}
                              className="border-b border-slate-100 hover:bg-slate-50/60"
                            >
                              <td className={`${td} text-center font-bold text-slate-600`}>
                                {row.srNo}
                              </td>
                              <td className={td}>
                                <input
                                  type="text"
                                  value={row.employeeName}
                                  onChange={(e) =>
                                    updateRow(index, "employeeName", e.target.value)
                                  }
                                  placeholder="Employee name"
                                  className={`${inputBase} text-left`}
                                />
                              </td>
                              <td className={td}>
                                <input
                                  type="text"
                                  value={row.designation}
                                  onChange={(e) =>
                                    updateRow(index, "designation", e.target.value)
                                  }
                                  placeholder="Designation"
                                  className={`${inputBase} text-left`}
                                />
                              </td>
                              {row.ratings.map((rating, skillIndex) => (
                                <td
                                  key={`rt-${index}-${skillIndex}`}
                                  className={`${td} p-0.5 text-center`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => cycleRating(index, skillIndex)}
                                    className={`w-full min-h-[34px] rounded-md text-[11px] font-black border transition-colors ${ratingClass(rating)}`}
                                    title="Click to cycle rating"
                                  >
                                    {rating || "·"}
                                  </button>
                                </td>
                              ))}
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
                          ))
                        )}
                      </Fragment>
                    );
                  })
                  )}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border-t border-slate-200 bg-slate-50/40">
              <div>
                <label className={fieldLabel}>Prepared By</label>
                <input
                  type="text"
                  value={data.preparedBy}
                  onChange={(e) => updateMeta("preparedBy", e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label className={fieldLabel}>Approved By</label>
                <input
                  type="text"
                  value={data.approvedBy}
                  onChange={(e) => updateMeta("approvedBy", e.target.value)}
                  className={inputBase}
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
            <h3 className="text-sm font-extrabold text-slate-900">Delete skill matrix?</h3>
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
