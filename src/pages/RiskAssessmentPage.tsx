import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Plus, Save, ShieldAlert, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import AppDatePicker from "../components/AppDatePicker";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  blankRiskGroup,
  blankRiskHeader,
  blankRiskLine,
  getRiskAssessment,
  riskFactor,
  riskFactorTone,
  riskLevelLabel,
  saveRiskAssessment,
  type RiskAssessmentHeader,
  type RiskGroup,
  type RiskLine,
} from "../api/riskAssessment";

type RiskTab = "record" | "criteria";

const TABS: Array<{ id: RiskTab; label: string }> = [
  { id: "record", label: "Record" },
  { id: "criteria", label: "Risk Assessment Criteria" },
];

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

function tabClass(active: boolean) {
  return `px-4 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider border transition-all ${
    active
      ? "bg-[#1b365d] text-white border-[#1b365d] shadow-sm"
      : "bg-white text-[#1b365d] border-[#1b365d]/20 hover:bg-[#eef3f9]"
  }`;
}

const th =
  "border border-slate-300 px-1 py-1.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-700 bg-slate-50 text-center align-middle";
const td = "border border-slate-200 p-0.5 align-middle";
const inputBase =
  "w-full h-8 px-1 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-md";
const metaInput =
  "w-full max-w-xs px-3 py-2 rounded-xl border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10 outline-none font-semibold text-slate-800 text-sm bg-slate-50/50";

export default function RiskAssessmentPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<RiskTab>("record");
  const [header, setHeader] = useState<RiskAssessmentHeader>(() => blankRiskHeader());
  const [groups, setGroups] = useState<RiskGroup[]>([blankRiskGroup(1)]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");

  const load = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const data = await getRiskAssessment();
      setHeader(data.header);
      setGroups(data.groups.length ? data.groups : [blankRiskGroup(1)]);
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load");
      setStatusType("error");
      setHeader(blankRiskHeader());
      setGroups([blankRiskGroup(1)]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  const updateGroup = (gIndex: number, field: keyof RiskGroup, value: string) => {
    setGroups((prev) => {
      const next = [...prev];
      next[gIndex] = { ...next[gIndex], [field]: value };
      return next;
    });
  };

  const updateRisk = (
    gIndex: number,
    rIndex: number,
    field: keyof RiskLine,
    value: string
  ) => {
    setGroups((prev) => {
      const next = [...prev];
      const risks = [...next[gIndex].risks];
      risks[rIndex] = { ...risks[rIndex], [field]: value };
      next[gIndex] = { ...next[gIndex], risks };
      return next;
    });
  };

  const addGroup = () => {
    setGroups((prev) => [...prev, blankRiskGroup(prev.length + 1)]);
  };

  const removeGroup = (gIndex: number) => {
    setGroups((prev) =>
      prev.filter((_, i) => i !== gIndex).map((g, i) => ({ ...g, srNo: i + 1 }))
    );
  };

  const addRisk = (gIndex: number) => {
    setGroups((prev) => {
      const next = [...prev];
      next[gIndex] = {
        ...next[gIndex],
        risks: [...next[gIndex].risks, blankRiskLine()],
      };
      return next;
    });
  };

  const removeRisk = (gIndex: number, rIndex: number) => {
    setGroups((prev) => {
      const next = [...prev];
      const risks = next[gIndex].risks.filter((_, i) => i !== rIndex);
      next[gIndex] = {
        ...next[gIndex],
        risks: risks.length ? risks : [blankRiskLine()],
      };
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      await saveRiskAssessment(header, groups);
      await load();
      setStatus("Risk Assessment Record saved.");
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

  const activeLabel = TABS.find((t) => t.id === activeTab)?.label || "";
  const riskCount = groups.reduce((n, g) => n + g.risks.length, 0);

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
          icon={ShieldAlert}
          title="Risk Assessment"
          subtitle="Marketing & Development"
          countLabel={
            activeTab === "record"
              ? `${groups.length} process · ${riskCount} risk${riskCount === 1 ? "" : "s"}`
              : activeLabel
          }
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
              {activeTab === "record" ? (
                <>
                  <button
                    type="button"
                    onClick={addGroup}
                    className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#eef3f9] transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add process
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
                </>
              ) : null}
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

        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={tabClass(activeTab === tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "criteria" ? (
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200">
              <div className="sm:col-span-5 px-4 py-3 bg-slate-50">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                  Section
                </p>
                <p className="text-sm font-black tracking-wide text-[#1b365d]">
                  Risk Assessment Criteria
                </p>
              </div>
              <div className="sm:col-span-7 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                  Risk Factor = S × P
                </p>
                <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  Criteria Matrix
                </h2>
              </div>
            </div>

            <div className="p-4 md:p-6 space-y-8">
              <div className="overflow-x-auto">
                <div className="inline-block min-w-[420px]">
                  <p className="text-center text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                    Probability (P) →
                  </p>
                  <table className="border-collapse mx-auto">
                    <thead>
                      <tr>
                        <th className="p-2 text-[10px] font-extrabold text-slate-500 align-bottom">
                          Severity (S) ↓
                        </th>
                        <th className={`${th} min-w-[88px] bg-slate-100`}>L (1)</th>
                        <th className={`${th} min-w-[88px] bg-slate-100`}>M (2)</th>
                        <th className={`${th} min-w-[88px] bg-slate-100`}>H (3)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(
                        [
                          [1, ["L (1)", "L (2)", "M (3)"], [1, 2, 3]],
                          [2, ["L (2)", "M (4)", "H (6)"], [2, 4, 6]],
                          [3, ["M (3)", "H (6)", "H (9)"], [3, 6, 9]],
                        ] as const
                      ).map(([s, labels, factors]) => (
                        <tr key={`s-${s}`}>
                          <th className={`${th} bg-slate-100 min-w-[72px]`}>
                            {s === 1 ? "L (1)" : s === 2 ? "M (2)" : "H (3)"}
                          </th>
                          {factors.map((f, i) => (
                            <td key={`c-${s}-${i}`} className={`${td} p-0`}>
                              <div
                                className={`h-16 min-w-[88px] flex items-center justify-center text-sm font-black ${riskFactorTone(f)}`}
                              >
                                {labels[i]}
                              </div>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 text-center text-xs font-bold text-sky-700">
                    ↗ Increasing Risk (Low → High)
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-extrabold text-slate-900 mb-3 uppercase tracking-wide">
                  Ranking Scales
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] border-collapse max-w-2xl">
                    <thead>
                      <tr>
                        <th className={th}>Value</th>
                        <th className={th}>Severity (S)</th>
                        <th className={th}>Probability (P)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ["0", "NO SEVERITY", "NO PROBABILITY"],
                        ["1", "L — LOW", "L — LOW"],
                        ["2", "M — MEDIUM", "M — MEDIUM"],
                        ["3", "H — HIGH", "H — HIGH"],
                      ].map(([v, s, p]) => (
                        <tr key={v} className="hover:bg-slate-50/80">
                          <td className={`${td} text-center text-[12px] font-extrabold text-slate-800 py-2`}>
                            {v}
                          </td>
                          <td className={`${td} text-center text-[11px] font-bold text-slate-700 py-2`}>
                            {s}
                          </td>
                          <td className={`${td} text-center text-[11px] font-bold text-slate-700 py-2`}>
                            {p}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 flex flex-wrap gap-3 text-[11px] font-bold">
                  <span className={`px-3 py-1.5 rounded-lg ${riskFactorTone(1)}`}>L (1–2) Low</span>
                  <span className={`px-3 py-1.5 rounded-lg ${riskFactorTone(3)}`}>
                    M (3–4) Medium
                  </span>
                  <span className={`px-3 py-1.5 rounded-lg ${riskFactorTone(6)}`}>
                    H (6–9) High
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : loading ? (
          <PortalLoadingPanel message="Loading risk record…" />
        ) : (
          <>
            <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3 shadow-sm flex flex-wrap items-end gap-3 justify-between">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Doc / Rec. No.
                </span>
                <input
                  type="text"
                  value={header.docRef}
                  onChange={(e) =>
                    setHeader((prev) => ({ ...prev, docRef: e.target.value }))
                  }
                  className={metaInput}
                  placeholder="e.g. MF/MR/F-10 R.00"
                />
              </div>
              <p className="text-[11px] font-semibold text-slate-500 pb-1">
                Risk Factor = Severity × Probability (auto)
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden">
              <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200">
                <div className="sm:col-span-5 px-4 py-3 bg-slate-50">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">
                    Record
                  </p>
                  <p className="text-sm font-black tracking-wide text-[#1b365d]">
                    Scroll horizontally →
                  </p>
                </div>
                <div className="sm:col-span-7 px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
                    {user.organizationName || "Foundary"}
                  </p>
                  <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                    Risk Assessment Record
                  </h2>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[1600px] border-collapse">
                  <thead>
                    <tr>
                      <th className={`${th} w-10`} rowSpan={2}>
                        Sr No.
                      </th>
                      <th className={`${th} min-w-[110px]`} rowSpan={2}>
                        Date
                      </th>
                      <th className={`${th} min-w-[160px]`} rowSpan={2}>
                        Process / Activity / Interested Party Issue
                      </th>
                      <th className={`${th} min-w-[100px]`} rowSpan={2}>
                        Internal / External
                      </th>
                      <th className={`${th} min-w-[200px]`} rowSpan={2}>
                        Risks
                      </th>
                      <th className={`${th} min-w-[70px]`} rowSpan={2}>
                        Severity (S)
                      </th>
                      <th className={`${th} min-w-[70px]`} rowSpan={2}>
                        Probability (P)
                      </th>
                      <th className={`${th} min-w-[80px]`} rowSpan={2}>
                        Risk Factor (S × P)
                      </th>
                      <th className={`${th} min-w-[80px]`} rowSpan={2}>
                        Take Risk (Y/N)
                      </th>
                      <th className={th} colSpan={2}>
                        If Risk is not taken then
                      </th>
                      <th className={`${th} min-w-[100px]`} rowSpan={2}>
                        Resp.
                      </th>
                      <th className={`${th} w-20`} rowSpan={2}>
                        {" "}
                      </th>
                    </tr>
                    <tr>
                      <th className={`${th} min-w-[180px]`}>Mitigation Action</th>
                      <th className={`${th} min-w-[180px]`}>Contingency Plan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((group, gIndex) =>
                      group.risks.map((risk, rIndex) => {
                        const factor = riskFactor(risk.severity, risk.probability);
                        const isFirst = rIndex === 0;
                        const rowSpan = group.risks.length;
                        return (
                          <tr
                            key={`g${gIndex}-r${rIndex}`}
                            className="hover:bg-slate-50/80"
                          >
                            {isFirst ? (
                              <>
                                <td
                                  className={`${td} text-center text-[11px] font-bold text-slate-500 align-top`}
                                  rowSpan={rowSpan}
                                >
                                  {group.srNo}
                                </td>
                                <td
                                  className={`${td} overflow-visible align-top`}
                                  rowSpan={rowSpan}
                                >
                                  <AppDatePicker
                                    selected={parseDateString(group.assessmentDate)}
                                    onChange={(date: Date | null) =>
                                      updateGroup(
                                        gIndex,
                                        "assessmentDate",
                                        toDateString(date)
                                      )
                                    }
                                    dateFormat="dd/MM/yyyy"
                                    placeholderText="DD/MM/YYYY"
                                    isClearable
                                    className={`${inputBase} text-center`}
                                  />
                                </td>
                                <td className={`${td} align-top`} rowSpan={rowSpan}>
                                  <textarea
                                    value={group.processActivity}
                                    onChange={(e) =>
                                      updateGroup(gIndex, "processActivity", e.target.value)
                                    }
                                    className={`${inputBase} h-auto min-h-[64px] py-1.5 resize-y`}
                                    rows={3}
                                    placeholder="Process / Activity"
                                  />
                                </td>
                                <td className={`${td} align-top`} rowSpan={rowSpan}>
                                  <select
                                    value={group.internalExternal}
                                    onChange={(e) =>
                                      updateGroup(gIndex, "internalExternal", e.target.value)
                                    }
                                    className={`${inputBase} text-center`}
                                  >
                                    <option value="">—</option>
                                    <option value="Internal">Internal</option>
                                    <option value="External">External</option>
                                  </select>
                                </td>
                              </>
                            ) : null}
                            <td className={td}>
                              <input
                                type="text"
                                value={risk.riskText}
                                onChange={(e) =>
                                  updateRisk(gIndex, rIndex, "riskText", e.target.value)
                                }
                                className={inputBase}
                                placeholder={`${rIndex + 1}. Risk`}
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={risk.severity}
                                onChange={(e) =>
                                  updateRisk(gIndex, rIndex, "severity", e.target.value)
                                }
                                className={`${inputBase} text-center`}
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={risk.probability}
                                onChange={(e) =>
                                  updateRisk(gIndex, rIndex, "probability", e.target.value)
                                }
                                className={`${inputBase} text-center`}
                              />
                            </td>
                            <td className={td}>
                              <div
                                className={`h-8 flex items-center justify-center rounded-md text-[11px] font-extrabold ${riskFactorTone(factor)}`}
                              >
                                {factor == null
                                  ? "—"
                                  : `${riskLevelLabel(factor)} (${factor})`}
                              </div>
                            </td>
                            <td className={td}>
                              <select
                                value={risk.takeRisk}
                                onChange={(e) =>
                                  updateRisk(gIndex, rIndex, "takeRisk", e.target.value)
                                }
                                className={`${inputBase} text-center`}
                              >
                                <option value="">—</option>
                                <option value="Y">Y</option>
                                <option value="N">N</option>
                              </select>
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                value={risk.mitigation}
                                onChange={(e) =>
                                  updateRisk(gIndex, rIndex, "mitigation", e.target.value)
                                }
                                className={inputBase}
                                placeholder="Mitigation"
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                value={risk.contingency}
                                onChange={(e) =>
                                  updateRisk(gIndex, rIndex, "contingency", e.target.value)
                                }
                                className={inputBase}
                                placeholder="Contingency"
                              />
                            </td>
                            <td className={td}>
                              <input
                                type="text"
                                value={risk.responsibility}
                                onChange={(e) =>
                                  updateRisk(
                                    gIndex,
                                    rIndex,
                                    "responsibility",
                                    e.target.value
                                  )
                                }
                                className={`${inputBase} text-center`}
                              />
                            </td>
                            <td className={`${td} text-center`}>
                              <div className="flex flex-col items-center gap-1 py-0.5">
                                <button
                                  type="button"
                                  onClick={() => addRisk(gIndex)}
                                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#1b365d] hover:bg-[#eef3f9]"
                                  title="Add risk under this process"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeRisk(gIndex, rIndex)}
                                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                                  title="Remove risk"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                                {isFirst ? (
                                  <button
                                    type="button"
                                    onClick={() => removeGroup(gIndex)}
                                    className="text-[9px] font-bold text-rose-600 hover:underline"
                                    title="Remove process"
                                  >
                                    Del process
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-2.5 border-t border-slate-200 flex justify-end">
                <span className="text-[11px] font-bold text-slate-500">
                  {header.docRef.trim() || "—"}
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
