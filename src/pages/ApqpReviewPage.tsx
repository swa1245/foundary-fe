import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, ClipboardCheck, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalSelect from "../components/PortalSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankApqpHeader,
  blankStageRow,
  blankTeamRow,
  getApqpReview,
  nextPhaseLabel,
  phaseRowSpans,
  saveApqpReview,
  STATUS_OPTIONS,
  statusTone,
  STAGE_TEXT_FIELDS,
  TEAM_TEXT_FIELDS,
  type ApqpReviewHeader,
  type ApqpSavedKey,
  type ApqpStageRow,
  type ApqpTeamRow,
  type StageTextField,
  type TeamTextField,
} from "../api/apqpReview";

const TEAM_NAV = TEAM_TEXT_FIELDS.length;
const STAGE_NAV = STAGE_TEXT_FIELDS.length;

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
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function focusCell(prefix: string, row: number, col: number) {
  const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
    `[data-${prefix}-row="${row}"][data-${prefix}-col="${col}"]`
  );
  if (!el) return;
  el.focus();
  if (el.tagName === "INPUT") (el as HTMLInputElement).select();
}

const th =
  "border border-slate-300 px-1 py-1.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-8 px-1 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-md";
const metaInput =
  "w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10 outline-none font-semibold text-slate-800 text-sm bg-slate-50/50";
const fieldLabel =
  "text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1 block";

export default function ApqpReviewPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [header, setHeader] = useState<ApqpReviewHeader>(() => blankApqpHeader());
  const [team, setTeam] = useState<ApqpTeamRow[]>([]);
  const [stages, setStages] = useState<ApqpStageRow[]>([]);
  const [savedKeys, setSavedKeys] = useState<ApqpSavedKey[]>([]);
  const [loadKey, setLoadKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const savedOptions = useMemo(
    () => [
      { value: "", label: "New / blank" },
      ...savedKeys.map((k) => ({
        value: k.key,
        label: `${k.componentName} · ${k.customerName}`,
      })),
    ],
    [savedKeys]
  );

  const load = useCallback(async (componentName = "", customerName = "") => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getApqpReview(componentName, customerName);
      setHeader(data.header);
      setTeam(data.team);
      setStages(data.stages);
      setSavedKeys(data.savedKeys);
      if (data.header.componentName && data.header.customerName) {
        setLoadKey(`${data.header.componentName}::${data.header.customerName}`);
      }
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankApqpHeader());
      setTeam([]);
      setStages([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const setHeaderField = <K extends keyof ApqpReviewHeader>(key: K, value: ApqpReviewHeader[K]) => {
    setHeader((h) => ({ ...h, [key]: value }));
  };

  const updateTeam = (index: number, field: keyof ApqpTeamRow, value: string) => {
    setTeam((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updateStage = (index: number, field: keyof ApqpStageRow, value: string) => {
    setStages((prev) => {
      const next = [...prev];
      if (field === "phaseLabel") {
        const oldLabel = String(next[index].phaseLabel || "").trim();
        const newLabel = value;
        // Keep the whole phase group on one label when renaming
        if (oldLabel) {
          for (let i = index; i < next.length; i++) {
            if (String(next[i].phaseLabel || "").trim() !== oldLabel) break;
            next[i] = { ...next[i], phaseLabel: newLabel };
          }
        } else {
          next[index] = { ...next[index], phaseLabel: newLabel };
        }
        return next;
      }
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addTeamRow = useCallback(() => {
    setTeam((prev) => {
      const next = [...prev, blankTeamRow(prev.length + 1)];
      requestAnimationFrame(() => focusCell("tm", next.length - 1, 0));
      return next;
    });
  }, []);

  const removeTeamRow = (index: number) => {
    setTeam((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const addPhase = useCallback(() => {
    setStages((prev) => {
      const label = nextPhaseLabel(prev);
      const next = [
        ...prev,
        blankStageRow(prev.length + 1, { phaseLabel: label, stageName: "" }),
      ];
      requestAnimationFrame(() => focusCell("st", next.length - 1, 1));
      return next;
    });
  }, []);

  const addStageRow = useCallback(() => {
    setStages((prev) => {
      const last = prev[prev.length - 1];
      const phaseLabel = last?.phaseLabel?.trim() || nextPhaseLabel(prev);
      const next = [
        ...prev,
        blankStageRow(prev.length + 1, { phaseLabel, stageName: "" }),
      ];
      requestAnimationFrame(() => focusCell("st", next.length - 1, 1));
      return next;
    });
  }, []);

  const removeStageRow = (index: number) => {
    setStages((prev) =>
      prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const handleNavKey = (
    e: KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
    prefix: string,
    rowIndex: number,
    colIndex: number,
    rowCount: number,
    colCount: number,
    onAdd?: () => void
  ) => {
    const key = e.key;
    const isNav =
      key === "ArrowUp" ||
      key === "ArrowDown" ||
      key === "ArrowLeft" ||
      key === "ArrowRight" ||
      key === "Enter" ||
      key === "Tab";
    if (!isNav) return;

    if (e.currentTarget.tagName === "INPUT") {
      const input = e.currentTarget as HTMLInputElement;
      const start = input.selectionStart ?? 0;
      const end = input.selectionEnd ?? 0;
      const len = input.value.length;
      if (key === "ArrowLeft" || key === "ArrowRight") {
        if (start !== end) return;
        if (key === "ArrowLeft" && start > 0) return;
        if (key === "ArrowRight" && end < len) return;
      }
    }

    e.preventDefault();
    let nextRow = rowIndex;
    let nextCol = colIndex;
    const lastCol = colCount - 1;

    if (key === "ArrowUp") nextRow = Math.max(0, rowIndex - 1);
    else if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) {
      if (rowIndex >= rowCount - 1) {
        onAdd?.();
        return;
      }
      nextRow = rowIndex + 1;
    } else if (key === "Enter" && e.shiftKey) nextRow = Math.max(0, rowIndex - 1);
    else if (key === "ArrowLeft" || (key === "Tab" && e.shiftKey)) {
      if (colIndex > 0) nextCol = colIndex - 1;
      else if (rowIndex > 0) {
        nextRow = rowIndex - 1;
        nextCol = lastCol;
      }
    } else if (key === "ArrowRight" || (key === "Tab" && !e.shiftKey)) {
      if (colIndex < lastCol) nextCol = colIndex + 1;
      else if (rowIndex >= rowCount - 1) {
        onAdd?.();
        return;
      } else {
        nextRow = rowIndex + 1;
        nextCol = 0;
      }
    }

    focusCell(prefix, nextRow, nextCol);
  };

  const handleSave = async () => {
    if (!header.componentName.trim() || !header.customerName.trim()) {
      setStatus("Enter Component Name and Customer before saving.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveApqpReview(header, team, stages);
      setHeader(data.header);
      setTeam(data.team);
      setStages(data.stages);
      setSavedKeys(data.savedKeys);
      setLoadKey(`${data.header.componentName}::${data.header.customerName}`);
      setStatus("APQP Review Sheet saved.");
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

  const onPickSaved = (key: string) => {
    setLoadKey(key);
    if (!key) {
      setHeader(blankApqpHeader());
      setTeam([]);
      setStages([]);
      return;
    }
    const found = savedKeys.find((k) => k.key === key);
    if (found) void load(found.componentName, found.customerName);
  };

  const teamInput = (
    rowIndex: number,
    colIndex: number,
    field: TeamTextField,
    value: string
  ) => (
    <td className={td}>
      <input
        type="text"
        data-tm-row={rowIndex}
        data-tm-col={colIndex}
        value={value}
        onChange={(e) => updateTeam(rowIndex, field, e.target.value)}
        onKeyDown={(e) =>
          handleNavKey(e, "tm", rowIndex, colIndex, team.length, TEAM_NAV, addTeamRow)
        }
        className={inputBase}
      />
    </td>
  );

  const phaseSpans = useMemo(() => phaseRowSpans(stages), [stages]);

  const stageTextInput = (
    rowIndex: number,
    colIndex: number,
    field: StageTextField,
    value: string,
    opts?: { w?: string; center?: boolean }
  ) => (
    <td className={`${td} ${opts?.w || ""}`}>
      <input
        type="text"
        data-st-row={rowIndex}
        data-st-col={colIndex}
        value={value}
        onChange={(e) => updateStage(rowIndex, field, e.target.value)}
        onKeyDown={(e) =>
          handleNavKey(e, "st", rowIndex, colIndex, stages.length, STAGE_NAV, addStageRow)
        }
        className={`${inputBase} ${opts?.center ? "text-center" : ""}`}
      />
    </td>
  );

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f7fb]">
        <Loader2 className="w-8 h-8 animate-spin text-[#1b365d]" />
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
          icon={ClipboardCheck}
          title="APQP Review Sheet"
          subtitle="MF/DEVP/F-07 · APQP Phase wise review"
          actions={
            <>
              <button
                type="button"
                onClick={() => navigate("/")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || loading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold text-white bg-[#1b365d] hover:bg-[#152a4a] disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save
              </button>
            </>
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

        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3 shadow-sm flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5 min-w-[220px]">
            <span className={fieldLabel}>Open saved</span>
            <PortalSelect
              value={loadKey}
              onChange={onPickSaved}
              options={savedOptions}
              placeholder="New / blank"
            />
          </div>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading APQP review…" />
        ) : (
          <>
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
              <div className="px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  APQP Phase wise review
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  {header.componentName.trim() || "Component"} ·{" "}
                  {header.customerName.trim() || "Customer"}
                </h2>
              </div>

              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className={fieldLabel}>Component Name</label>
                  <input
                    type="text"
                    value={header.componentName}
                    onChange={(e) => setHeaderField("componentName", e.target.value)}
                    className={metaInput}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Customer</label>
                  <input
                    type="text"
                    value={header.customerName}
                    onChange={(e) => setHeaderField("customerName", e.target.value)}
                    className={metaInput}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Date</label>
                  <AppDatePicker
                    selected={parseDateString(header.reviewDate)}
                    onChange={(date: Date | null) =>
                      setHeaderField("reviewDate", toDateString(date ?? null))
                    }
                    dateFormat="dd/MM/yyyy"
                    placeholderText="DD/MM/YYYY"
                    isClearable
                  />
                </div>
                <div>
                  <label className={fieldLabel}>H Code</label>
                  <input
                    type="text"
                    value={header.hCode}
                    onChange={(e) => setHeaderField("hCode", e.target.value)}
                    className={metaInput}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Drawing Number</label>
                  <input
                    type="text"
                    value={header.drawingNumber}
                    onChange={(e) => setHeaderField("drawingNumber", e.target.value)}
                    className={metaInput}
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Revision</label>
                  <input
                    type="text"
                    value={header.revision}
                    onChange={(e) => setHeaderField("revision", e.target.value)}
                    className={metaInput}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={fieldLabel}>Supplier Name</label>
                  <input
                    type="text"
                    value={header.supplierName}
                    onChange={(e) => setHeaderField("supplierName", e.target.value)}
                    className={metaInput}
                  />
                </div>
              </div>

              <div className="px-4 pb-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 border border-slate-200 rounded-xl overflow-hidden">
                  {(
                    [
                      ["riskAssessment", "Risk assessment"],
                      ["site", "Site"],
                      ["technology", "Technology"],
                      ["process", "Process"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="bg-slate-50/80">
                      <p className="px-2 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-600 border-b border-slate-200 bg-amber-50">
                        {label}
                      </p>
                      <input
                        type="text"
                        value={header[key]}
                        onChange={(e) => setHeaderField(key, e.target.value)}
                        className="w-full h-9 px-2 text-[11px] font-bold bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/15"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                <p className="text-sm font-black tracking-wide text-[#1b365d]">Team Members</p>
                <button
                  type="button"
                  onClick={addTeamRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-extrabold text-[#1b365d] bg-white border border-[#1b365d]/20 hover:bg-[#eef3f9]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add row
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse">
                  <thead>
                    <tr>
                      <th className={`${th} w-12`}>Sr. No</th>
                      <th className={th}>Team Member</th>
                      <th className={th}>Company</th>
                      <th className={th}>Title / Position</th>
                      <th className={th}>Contact</th>
                      <th className={th}>Sign</th>
                      <th className={`${th} w-10`} />
                    </tr>
                  </thead>
                  <tbody>
                    {team.map((row, index) => (
                      <tr key={`tm-${index}`} className="hover:bg-slate-50/80">
                        <td
                          className={`${td} text-center text-[11px] font-extrabold text-slate-600 py-1`}
                        >
                          {row.srNo}
                        </td>
                        {teamInput(index, 0, "teamMember", row.teamMember)}
                        {teamInput(index, 1, "company", row.company)}
                        {teamInput(index, 2, "titlePosition", row.titlePosition)}
                        {teamInput(index, 3, "contact", row.contact)}
                        {teamInput(index, 4, "sign", row.sign)}
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            onClick={() => removeTeamRow(index)}
                            className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50"
                            aria-label="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {team.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className={`${td} text-center text-[11px] font-semibold text-slate-400 py-4`}
                        >
                          No team members yet — click Add row
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-black tracking-wide text-[#1b365d]">
                  Phases &amp; Stages
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={addPhase}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-extrabold text-white bg-[#1b365d] hover:bg-[#152a4a]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add phase
                  </button>
                  <button
                    type="button"
                    onClick={addStageRow}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-extrabold text-[#1b365d] bg-white border border-[#1b365d]/20 hover:bg-[#eef3f9]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add stage
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] border-collapse">
                  <thead>
                    <tr>
                      <th className={th}>Phase</th>
                      <th className={th}>Stages</th>
                      <th className={`${th} w-16`}>Status</th>
                      <th className={th}>Plan Date</th>
                      <th className={th}>Closed Date</th>
                      <th className={th}>Responsible</th>
                      <th className={th}>Reviewed</th>
                      <th className={th}>Remarks</th>
                      <th className={`${th} w-10`} />
                    </tr>
                  </thead>
                  <tbody>
                    {stages.map((row, index) => {
                      const span = phaseSpans[index] || 0;
                      return (
                        <tr key={`st-${index}`} className="hover:bg-slate-50/80">
                          {span > 0 ? (
                            <td
                              rowSpan={span}
                              className={`${td} align-middle bg-slate-50/90 min-w-[100px] border-r border-slate-300`}
                            >
                              <input
                                type="text"
                                value={row.phaseLabel}
                                onChange={(e) =>
                                  updateStage(index, "phaseLabel", e.target.value)
                                }
                                placeholder="Phase"
                                className={`${inputBase} text-center font-extrabold text-[#1b365d] bg-transparent h-full min-h-[2rem]`}
                                title="Same phase is shared across stages below"
                              />
                            </td>
                          ) : null}
                          {stageTextInput(index, 0, "stageName", row.stageName, {
                            w: "min-w-[180px]",
                          })}
                          <td className={`${td} ${statusTone(row.status)}`}>
                            <PortalSelect
                              value={row.status}
                              onChange={(v) => updateStage(index, "status", v)}
                              options={[...STATUS_OPTIONS]}
                              placeholder="—"
                            />
                          </td>
                          <td className={`${td} min-w-[120px]`}>
                            <AppDatePicker
                              selected={parseDateString(row.planDate)}
                              onChange={(date: Date | null) =>
                                updateStage(index, "planDate", toDateString(date ?? null))
                              }
                              dateFormat="dd/MM/yyyy"
                              placeholderText="DD/MM/YYYY"
                              isClearable
                            />
                          </td>
                          <td className={`${td} min-w-[120px]`}>
                            <AppDatePicker
                              selected={parseDateString(row.closedDate)}
                              onChange={(date: Date | null) =>
                                updateStage(index, "closedDate", toDateString(date ?? null))
                              }
                              dateFormat="dd/MM/yyyy"
                              placeholderText="DD/MM/YYYY"
                              isClearable
                            />
                          </td>
                          {stageTextInput(index, 1, "responsible", row.responsible, {
                            w: "min-w-[120px]",
                          })}
                          <td className={`${td} min-w-[120px]`}>
                            <AppDatePicker
                              selected={parseDateString(row.reviewed)}
                              onChange={(date: Date | null) =>
                                updateStage(index, "reviewed", toDateString(date ?? null))
                              }
                              dateFormat="dd/MM/yyyy"
                              placeholderText="DD/MM/YYYY"
                              isClearable
                            />
                          </td>
                          {stageTextInput(index, 2, "remarks", row.remarks, {
                            w: "min-w-[160px]",
                          })}
                          <td className={`${td} text-center`}>
                            <button
                              type="button"
                              onClick={() => removeStageRow(index)}
                              className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50"
                              aria-label="Remove stage"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {stages.length === 0 ? (
                      <tr>
                        <td
                          colSpan={9}
                          className={`${td} text-center text-[11px] font-semibold text-slate-400 py-4`}
                        >
                          No phases yet — click Add phase
                        </td>
                      </tr>
                    ) : null}
                    <tr className="bg-slate-50">
                      <td
                        colSpan={2}
                        className={`${td} px-3 py-2 text-[11px] font-black uppercase tracking-wide text-slate-800`}
                      >
                        Phase review
                      </td>
                      <td className={`${td} ${statusTone(header.phaseReviewStatus)}`}>
                        <PortalSelect
                          value={header.phaseReviewStatus}
                          onChange={(v) => setHeaderField("phaseReviewStatus", v)}
                          options={[...STATUS_OPTIONS]}
                          placeholder="—"
                        />
                      </td>
                      <td colSpan={4} className={td} />
                      <td className={td} colSpan={2}>
                        <input
                          type="text"
                          value={header.phaseReviewResult}
                          onChange={(e) => setHeaderField("phaseReviewResult", e.target.value)}
                          placeholder="Result"
                          className={`${inputBase} font-extrabold uppercase ${
                            header.phaseReviewResult.trim().toUpperCase() === "COMPLETED"
                              ? "bg-emerald-400 text-emerald-950"
                              : ""
                          }`}
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
