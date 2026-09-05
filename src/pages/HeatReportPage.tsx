import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileSpreadsheet,
  Flame,
  History,
  Loader2,
  Plus,
  Save,
  Trash2,
  ChevronDown,
  ChevronRight,
  ArrowDownToLine,
  Info,
  X,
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
import PartMasterSelect, {
  formatPartPicksLabel,
  parsePartPicks,
  stringifyPartPicks,
  type PartPick,
} from "../components/PartMasterSelect";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  ADDITION_TOTAL_FIELDS,
  blankBreakdownRows,
  blankHeatBreakdownRow,
  blankHeatHeader,
  blankHeatRow,
  deleteHeatReport,
  HEAT_ROW_FIELDS,
  listHeatReport,
  listHeatReportDates,
  saveHeatReport,
  SHIFT_OPTIONS,
  sumAdditionColumns,
  computeTotalCastingKgs,
  computeKwhDifference,
  computeGoodCastingWt,
  computeTotalWt,
  type HeatBreakdownRow,
  type HeatHeader,
  type HeatRow,
  type HeatRowField,
  type HeatSavedEntry,
} from "../api/heatReport";
import { formatHeatNo } from "../utils/heatNo";
import { usePartMaster } from "../hooks/usePartMaster";
import type { PartMasterRow } from "../api/partMaster";

/** Client-only link so multi-part rows share one heat number. */
type HeatRowUi = HeatRow & { heatGroupId?: string };

function newHeatGroupId() {
  return `hg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function stripHeatGroup(rows: HeatRowUi[]): HeatRow[] {
  return rows.map(({ heatGroupId: _g, ...row }) => row);
}

/** Link consecutive rows that already share the same heat number. */
function attachHeatGroups(rows: HeatRow[]): HeatRowUi[] {
  const out: HeatRowUi[] = [];
  let i = 0;
  while (i < rows.length) {
    const heat = String(rows[i].heatNo || "").trim();
    if (!heat) {
      out.push({ ...rows[i] });
      i += 1;
      continue;
    }
    let j = i + 1;
    while (j < rows.length && String(rows[j].heatNo || "").trim() === heat) j += 1;
    if (j - i > 1) {
      const gid = newHeatGroupId();
      for (let k = i; k < j; k++) out.push({ ...rows[k], heatGroupId: gid });
    } else {
      out.push({ ...rows[i] });
    }
    i = j;
  }
  return out;
}

/** rowSpan for Heat No. cell: >0 render, 0 skip (covered by previous rowspan). */
function heatNoRowSpan(rows: HeatRowUi[], index: number): number {
  const row = rows[index];
  if (!row) return 1;

  const gid = row.heatGroupId;
  if (gid) {
    let start = index;
    while (start > 0 && rows[start - 1]?.heatGroupId === gid) start -= 1;
    if (start !== index) return 0;
    let end = index;
    while (end < rows.length - 1 && rows[end + 1]?.heatGroupId === gid) end += 1;
    return end - start + 1;
  }

  const heat = String(row.heatNo || "").trim();
  if (!heat) return 1;
  let start = index;
  while (start > 0 && String(rows[start - 1]?.heatNo || "").trim() === heat) start -= 1;
  if (start !== index) return 0;
  let end = index;
  while (end < rows.length - 1 && String(rows[end + 1]?.heatNo || "").trim() === heat) end += 1;
  return end - start + 1;
}

function matchPartRow(pick: PartPick, parts: PartMasterRow[]): PartMasterRow | undefined {
  const name = pick.partName.trim().toLowerCase();
  const number = pick.partNumber.trim().toLowerCase();
  const code = pick.code.trim().toLowerCase();
  const card = pick.cardNo.trim().toLowerCase();

  const scored = parts
    .map((p) => {
      const pName = p.partName.trim().toLowerCase();
      const pNumber = p.partNumber.trim().toLowerCase();
      const pCode = p.code.trim().toLowerCase();
      const pCard = p.cardNo.trim().toLowerCase();
      let score = 0;
      if (number && pNumber && number === pNumber) score += 4;
      if (name && pName && name === pName) score += 3;
      if (code && pCode && code === pCode) score += 2;
      if (card && pCard && card === pCard) score += 1;
      if (pick.listType && p.listType && pick.listType === p.listType) score += 0.5;
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored[0]?.p;
}

function fillFromPartMaster(picks: PartPick[], parts: PartMasterRow[]) {
  const grades: string[] = [];
  const cavities: string[] = [];
  let castingWtSum = 0;
  let castingWtAny = false;
  let bunchWtSum = 0;
  let bunchWtAny = false;

  for (const pick of picks) {
    const row = matchPartRow(pick, parts);
    if (!row) continue;
    const g = row.grade.trim();
    const c = row.castingCavity.trim();
    if (g && !grades.includes(g)) grades.push(g);
    if (c && !cavities.includes(c)) cavities.push(c);
    const wt = Number(String(row.castingWt || "").trim().replace(",", "."));
    if (Number.isFinite(wt)) {
      castingWtSum += wt;
      castingWtAny = true;
    }
    const bunch = Number(String(row.bunchWt || "").trim().replace(",", "."));
    if (Number.isFinite(bunch)) {
      bunchWtSum += bunch;
      bunchWtAny = true;
    }
  }

  return {
    grade: grades.join(", "),
    cavity: cavities.join(", "),
    castingWt: castingWtAny ? String(Math.round(castingWtSum * 1000) / 1000) : "",
    bunchWt: bunchWtAny ? String(Math.round(bunchWtSum * 1000) / 1000) : "",
  };
}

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
  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function toDateString(date: Date | null): string {
  if (!date) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function hydrateHeatRow(r: HeatRow, date: string): HeatRow {
  const row = { ...blankHeatRow(), ...r };
  row.heatNo = formatHeatNo(row.heatNo, date);
  row.totalCastingKgs = computeTotalCastingKgs(row);
  row.timeTaken = computeKwhDifference(row);
  row.goodCastingWt = computeGoodCastingWt(row.totalCastingKgs || "", row.castingWt || "");
  row.totalWt = computeTotalWt(row.bunchWt || "", row.totalBox || "");
  return row;
}

function formatDisplayDate(value: string) {
  const date = parseDateString(value);
  if (!date) return value || "—";
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

const th = PORTAL_TH;
const thGroup =
  "border border-slate-300 px-1 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white bg-[#1b365d] text-center";
const td = PORTAL_TD;
const inputBase =
  `${PORTAL_INPUT} min-w-[52px] text-[11px] focus:!ring-0 focus:!shadow-[inset_0_0_0_1px_rgba(27,54,93,0.35)]`;
const fieldLabel = PORTAL_FIELD_LABEL;

/** Freeze identity columns while the rest of the sheet scrolls horizontally. */
const stickySrTh =
  `${th} sticky left-0 z-40 min-w-[2rem] w-8 !bg-slate-50`;
const stickyHeatTh =
  `${th} sticky left-8 z-40 min-w-[5.5rem] !bg-slate-50`;
const stickyGradeTh =
  `${th} sticky left-[7.5rem] z-40 min-w-[4.5rem] !bg-slate-50`;
const stickyCavityTh =
  `${th} sticky left-[12rem] z-40 min-w-[4.5rem] !bg-slate-50`;
const stickyPartTh =
  `${th} sticky left-[16.5rem] z-40 min-w-[12.5rem] !bg-slate-50`;

const STICKY_TD: Partial<Record<"heatNo" | "grade" | "cavity" | "partNames", string>> = {
  heatNo: "sticky left-8 z-20 min-w-[5.5rem]",
  grade: "sticky left-[7.5rem] z-20 min-w-[4.5rem]",
  cavity: "sticky left-[12rem] z-20 min-w-[4.5rem]",
  partNames: "sticky left-[16.5rem] z-20 min-w-[12.5rem]",
};

function stickyRowBg(index: number) {
  return index % 2 === 0 ? "!bg-white" : "!bg-slate-50";
}

const FIELD_LABELS: Record<HeatRowField, string> = {
  heatNo: "Heat No.",
  grade: "Grade",
  cavity: "Cavity",
  partNames: "Match Plate Name",
  castingWt: "Casting WT.",
  pig: "Pig",
  crca: "CRCA",
  rr: "R.R.",
  boring: "Boring",
  shellCoke: "Shell Coke",
  fesi: "FeSi",
  fesiMg: "FeSi Mg.",
  covering: "Covering",
  othersCu: "Cu",
  othersInno: "Inno",
  othersMn: "Mn",
  othersCr: "Cr",
  tappingTemp: "Tapping Temp.",
  pouringTimeTemp: "Pouring Time",
  furnaceStartTime: "Furnace Start KWH",
  furnaceEndTime: "Furnace End KWH",
  timeTaken: "Difference KWH",
  unitConsumption: "Unit Consumption",
  firstBoxTemp: "First Box Temp.",
  totalBox: "Total Box",
  lastBoxTemp: "Last Box Temp.",
  qtyPerBox: "Qty / Box",
  totalCastingKgs: "Total Casting (Kgs)",
  goodCastingWt: "Good Casting Wt.",
  totalWt: "Total Wt.",
  reqCe: "CE",
  reqC: "C",
  reqSi: "Si",
  corrCe: "CE",
  corrC: "C",
  corrSi: "Si",
  testBar: "Test Bar",
  remark: "Remarks",
};

const WIDE: HeatRowField[] = [
  "pouringTimeTemp",
  "heatNo",
  "grade",
  "partNames",
  "furnaceStartTime",
  "furnaceEndTime",
  "timeTaken",
  "unitConsumption",
  "firstBoxTemp",
  "lastBoxTemp",
  "remark",
];

/** Columns that should not Excel-fill (auto / unique per part). */
const NO_FILL_FIELDS = new Set<HeatRowField>([
  "heatNo",
  "grade",
  "cavity",
  "partNames",
  "castingWt",
  "timeTaken",
  "totalCastingKgs",
  "goodCastingWt",
  "totalWt",
]);

const FILLABLE_FIELDS: HeatRowField[] = HEAT_ROW_FIELDS.filter((f) => !NO_FILL_FIELDS.has(f));

function applyFieldValue(row: HeatRowUi, field: HeatRowField, value: string): HeatRowUi {
  const next: HeatRowUi = { ...row, [field]: value };
  if (field === "furnaceStartTime" || field === "furnaceEndTime") {
    next.timeTaken = computeKwhDifference(next);
  }
  if (field === "totalBox" || field === "cavity" || field === "castingWt") {
    next.totalCastingKgs = computeTotalCastingKgs(next);
    next.goodCastingWt = computeGoodCastingWt(next.totalCastingKgs || "", next.castingWt || "");
  }
  if (field === "totalBox") {
    next.totalWt = computeTotalWt(next.bunchWt || "", next.totalBox || "");
  }
  return next;
}

function fillTargetsBelow(
  rows: HeatRowUi[],
  fromIndex: number,
  mode: "group" | "all"
): number[] {
  const targets: number[] = [];
  const groupId = rows[fromIndex]?.heatGroupId;
  for (let i = fromIndex + 1; i < rows.length; i++) {
    if (mode === "group" && groupId) {
      if (rows[i].heatGroupId !== groupId) break;
    }
    targets.push(i);
  }
  return targets;
}

export default function HeatReportPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const { parts: partMasterRows } = usePartMaster();

  const [filterDate, setFilterDate] = useState(todayIso());
  const [filterShift, setFilterShift] = useState("A");
  const [header, setHeader] = useState<HeatHeader>(() => blankHeatHeader("A"));
  const [rows, setRows] = useState<HeatRowUi[]>([blankHeatRow()]);
  const [breakdownRows, setBreakdownRows] = useState<HeatBreakdownRow[]>(() => blankBreakdownRows(4));
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [savedEntries, setSavedEntries] = useState<HeatSavedEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "saving">("success");
  /** Excel multi-select: columns on one source row to fill down together. */
  const [selRow, setSelRow] = useState<number | null>(null);
  const [selFields, setSelFields] = useState<HeatRowField[]>([]);
  const [selAnchor, setSelAnchor] = useState<HeatRowField | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const orgTitle = user?.organizationName || "Foundary";
  const orgAddress = user?.organizationAddress || "";

  const setShift = (shift: string) => {
    setFilterShift(shift);
    setHeader((prev) => ({ ...prev, shift }));
  };

  const loadDates = useCallback(async () => {
    try {
      setSavedEntries(await listHeatReportDates());
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadSheet = useCallback(async (date: string, shift: string) => {
    if (!date) return;
    setLoading(true);
    try {
      const data = await listHeatReport(date, shift);
      setHeader({ ...blankHeatHeader(shift), ...data.header, shift });
      setRows(
        data.rows.length > 0
          ? attachHeatGroups(data.rows.map((r) => hydrateHeatRow(r, date)))
          : [blankHeatRow()]
      );
      setBreakdownRows(
        data.breakdownRows.length > 0 ? data.breakdownRows.map((r) => ({ ...blankHeatBreakdownRow(), ...r })) : blankBreakdownRows(4)
      );
    } catch (err) {
      console.error(err);
      setStatus(err instanceof Error ? err.message : "Failed to load sheet");
      setStatusType("error");
      setHeader(blankHeatHeader(shift));
      setRows([blankHeatRow()]);
      setBreakdownRows(blankBreakdownRows(4));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDates();
  }, [loadDates]);

  useEffect(() => {
    void loadSheet(filterDate, filterShift);
  }, [filterDate, filterShift, loadSheet]);

  const savedEntryKey = `${filterDate}::${filterShift}`;
  const savedEntryOptions = useMemo(
    () =>
      savedEntries.map((e) => ({
        value: `${e.date}::${e.shift}`,
        label: `${formatDisplayDate(e.date)} · ${e.shift}`,
      })),
    [savedEntries]
  );

  const isSelectedSaved = savedEntries.some(
    (e) => e.date === filterDate && e.shift === filterShift
  );

  const additionColumnTotals = useMemo(() => sumAdditionColumns(rows), [rows]);

  const heatNoSpans = useMemo(
    () => rows.map((_, index) => heatNoRowSpan(rows, index)),
    [rows]
  );

  const updateHeader = (field: keyof HeatHeader, value: string) => {
    setHeader((prev) => ({ ...prev, [field]: value }));
  };

  const updateRow = (index: number, field: HeatRowField, value: string) => {
    setRows((prev) => {
      // Same heat no. for all rows created from one multi-part selection
      if (field === "heatNo") {
        const groupId = prev[index]?.heatGroupId;
        if (groupId) {
          return prev.map((row) =>
            row.heatGroupId === groupId ? { ...row, heatNo: value } : row
          );
        }
      }

      const next = [...prev];
      next[index] = applyFieldValue(next[index], field, value);
      return next;
    });
  };

  /** Excel-style fill down for one or many columns. */
  const fillFieldsDown = useCallback(
    (fromIndex: number, fields: HeatRowField[], mode: "group" | "all" = "group") => {
      const list = fields.filter((f) => !NO_FILL_FIELDS.has(f));
      if (list.length === 0) return;
      setRows((prev) => {
        const targets = fillTargetsBelow(prev, fromIndex, mode);
        if (targets.length === 0) return prev;
        const next = [...prev];
        for (const i of targets) {
          let row = next[i];
          for (const field of list) {
            row = applyFieldValue(row, field, String(prev[fromIndex]?.[field] ?? ""));
          }
          next[i] = row;
        }
        return next;
      });
      setStatus(
        list.length === 1
          ? mode === "all"
            ? `Filled “${FIELD_LABELS[list[0]]}” down to all rows below.`
            : `Filled “${FIELD_LABELS[list[0]]}” down to other parts in this heat.`
          : mode === "all"
            ? `Filled ${list.length} columns down to all rows below.`
            : `Filled ${list.length} columns down to other parts in this heat.`
      );
      setStatusType("success");
      window.setTimeout(() => setStatus(""), 2500);
    },
    []
  );

  const selectCell = (index: number, field: HeatRowField, e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => {
    if (NO_FILL_FIELDS.has(field)) return;
    const mod = e.ctrlKey || e.metaKey;

    if (mod) {
      if (selRow !== null && selRow !== index) {
        setSelRow(index);
        setSelFields([field]);
        setSelAnchor(field);
        return;
      }
      setSelRow(index);
      setSelFields((prev) =>
        prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
      );
      setSelAnchor(field);
      return;
    }

    if (e.shiftKey && selRow === index && selAnchor) {
      const a = FILLABLE_FIELDS.indexOf(selAnchor);
      const b = FILLABLE_FIELDS.indexOf(field);
      if (a >= 0 && b >= 0) {
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        setSelFields(FILLABLE_FIELDS.slice(lo, hi + 1));
      }
      return;
    }

    setSelRow(index);
    setSelFields([field]);
    setSelAnchor(field);
  };

  const onFillableKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    index: number,
    field: HeatRowField
  ) => {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;

    if (e.key === "d" || e.key === "D") {
      e.preventDefault();
      const mode = e.shiftKey ? "all" : "group";
      const fields =
        selRow === index && selFields.length > 0
          ? selFields
          : [field];
      fillFieldsDown(index, fields, mode);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      const mode = e.shiftKey ? "all" : "group";
      const fields =
        selRow === index && selFields.length > 0
          ? selFields
          : [field];
      fillFieldsDown(index, fields, mode);
    }
  };

  const addRow = () => setRows((prev) => [...prev, blankHeatRow()]);
  const removeRow = (index: number) => {
    setRows((prev) => {
      if (prev.length <= 1) return [blankHeatRow()];
      return prev.filter((_, i) => i !== index);
    });
  };

  const updateBreakdownRow = (index: number, field: keyof HeatBreakdownRow, value: string) => {
    setBreakdownRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addBreakdownRow = () => setBreakdownRows((prev) => [...prev, blankHeatBreakdownRow()]);
  const removeBreakdownRow = (index: number) => {
    setBreakdownRows((prev) => {
      if (prev.length <= 1) return [blankHeatBreakdownRow()];
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSave = async () => {
    if (!filterDate) {
      setStatus("Select a date.");
      setStatusType("error");
      return;
    }
    setSaving(true);
    setStatus("Saving…");
    setStatusType("saving");
    try {
      const data = await saveHeatReport(
        filterDate,
        {
          ...header,
          shift: filterShift,
          companyName: orgTitle,
          companyAddress: orgAddress,
        },
        stripHeatGroup(rows).map((r) => ({
          ...r,
          heatNo: formatHeatNo(r.heatNo, filterDate),
        })),
        breakdownRows
      );
      setHeader({ ...blankHeatHeader(filterShift), ...data.header });
      setRows(
        data.rows.length > 0
          ? attachHeatGroups(data.rows.map((r) => hydrateHeatRow(r, filterDate)))
          : [blankHeatRow()]
      );
      setBreakdownRows(
        data.breakdownRows.length > 0
          ? data.breakdownRows.map((r) => ({ ...blankHeatBreakdownRow(), ...r }))
          : blankBreakdownRows(4)
      );
      await loadDates();
      setStatus("Production log sheet saved.");
      setStatusType("success");
      setTimeout(() => setStatus(""), 3000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSheet = async () => {
    if (!filterDate || !isSelectedSaved) return;
    setDeleting(true);
    try {
      await deleteHeatReport(filterDate, filterShift);
      setDeleteOpen(false);
      const entries = await listHeatReportDates();
      setSavedEntries(entries);
      const next = entries[0];
      if (next) {
        setFilterDate(next.date);
        setShift(next.shift);
      } else {
        setFilterDate(todayIso());
        setShift("A");
        setHeader(blankHeatHeader("A"));
        setRows([blankHeatRow()]);
        setBreakdownRows(blankBreakdownRows(4));
      }
      setStatus("Sheet deleted.");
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
    setExporting(true);
    try {
      const headers = ["Sr", ...HEAT_ROW_FIELDS.map((f) => FIELD_LABELS[f])];
      const body = rows.map((r, i) => [
        i + 1,
        ...HEAT_ROW_FIELDS.map((f) =>
          f === "partNames" ? formatPartPicksLabel(parsePartPicks(r.partNames)) : r[f] || ""
        ),
      ]);
      const totals = sumAdditionColumns(rows);
      body.push([
        "",
        ...HEAT_ROW_FIELDS.map((f) =>
          f === "pig"
            ? "TOTAL"
            : (ADDITION_TOTAL_FIELDS as readonly string[]).includes(f)
              ? totals[f as (typeof ADDITION_TOTAL_FIELDS)[number]] || ""
              : ""
        ),
      ]);
      await exportFormalExcel({
        fileName: `Heat_Log_${filterDate}_${filterShift}`,
        sheetName: "Production Log",
        companyName: orgTitle,
        companySubline: orgAddress,
        title: "PRODUCTION LOG SHEET & SPECTRO COIN",
        formRef: header.docRef.trim() || undefined,
        meta: [
          { label: "Supervisor", value: header.supervisor || "—" },
          { label: "Date", value: formatDisplayDate(filterDate) },
          { label: "Shift", value: filterShift },
        ],
        columns: headers.map((h) => ({
          header: h,
          width: h === "Match Plate Name" ? 22 : 12,
        })),
        rows: body,
        signatures: [{ label: "Supervisor", value: header.supervisor }],
      });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Excel export failed");
      setStatusType("error");
    } finally {
      setExporting(false);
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
      activeCategoryId="production"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={Flame}
          title="Heat Report / Log Sheet & spectro coin"
          subtitle="Production"
          countLabel={`${rows.length} heat${rows.length === 1 ? "" : "s"}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-white text-[#1b365d] hover:bg-[#1b365d]/5"
                title="Keyboard & fill help"
                aria-label="Keyboard and fill help"
              >
                <Info className="w-4 h-4" strokeWidth={2.4} />
              </button>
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
                onClick={() => void handleExport()}
                disabled={exporting || loading}
                className={EXPORT_BTN_CLASS}
              >
                {exporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                )}
                {exporting ? "Exporting…" : "Export Excel"}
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
          <div className="relative z-50 flex flex-col gap-1.5 shrink-0 min-w-[160px]">
            <span className={fieldLabel}>Date filter</span>
            <div className={PORTAL_DATE_CHIP}>
              <CalendarDays className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <AppDatePicker
                selected={parseDateString(filterDate)}
                onChange={(date: Date | null) => {
                  const next = toDateString(date);
                  if (next) setFilterDate(next);
                }}
                dateFormat="dd.MM.yyyy"
                placeholderText="Select date"
                className={PORTAL_DATE_INPUT}
              />
            </div>
          </div>

          <div className="flex flex-col min-w-[130px]">
            <label className={fieldLabel}>Shift</label>
            <PortalSelect
              value={filterShift}
              onChange={setShift}
              options={[...SHIFT_OPTIONS]}
              className="w-32"
              menuTitle="Shift"
            />
          </div>

          <div className="flex flex-col min-w-[200px]">
            <label className={fieldLabel}>Saved sheets</label>
            <PortalSelect
              value={savedEntryOptions.some((o) => o.value === savedEntryKey) ? savedEntryKey : ""}
              onChange={(value) => {
                const [date, shift] = String(value || "").split("::");
                if (date) setFilterDate(date);
                if (shift) setShift(shift);
              }}
              options={savedEntryOptions}
              placeholder={savedEntryOptions.length ? "Select saved sheet" : "No saved sheets yet"}
              searchable
              className="w-56"
              menuTitle="Saved log sheets"
              icon={CalendarDays}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setFilterDate(todayIso());
              setShift("A");
              setHeader(blankHeatHeader("A"));
              setRows([blankHeatRow()]);
              setBreakdownRows(blankBreakdownRows(4));
            }}
            className="self-end inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2.5 bg-[#1b365d] text-white hover:bg-[#152c4f] transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Today’s sheet
          </button>

          <button
            type="button"
            onClick={() => {
              void (async () => {
                const entries = await listHeatReportDates();
                setSavedEntries(entries);
                if (!entries[0]) {
                  setStatus("No saved sheets yet.");
                  setStatusType("error");
                  return;
                }
                setFilterDate(entries[0].date);
                setShift(entries[0].shift);
              })();
            }}
            className={`${PORTAL_BTN_SECONDARY} self-end`}
          >
            <History className="w-3.5 h-3.5" />
            Latest sheet
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isSelectedSaved) {
                setStatus("Select a saved sheet first.");
                setStatusType("error");
                return;
              }
              setDeleteOpen(true);
            }}
            disabled={!isSelectedSaved || deleting}
            className={PORTAL_BTN_DANGER}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete sheet
          </button>
        </div>

        {loading ? (
          <PortalLoadingPanel message="Loading production log sheet…" />
        ) : (
          <>
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm px-4 py-3.5 sm:px-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col min-w-0">
                <label className={fieldLabel}>Contractor Name</label>
                <input
                  type="text"
                  value={header.contractorName || ""}
                  onChange={(e) => updateHeader("contractorName", e.target.value)}
                  className={PORTAL_INPUT}
                  placeholder="Enter contractor name"
                />
              </div>
              <div className="flex flex-col min-w-0">
                <label className={fieldLabel}>Furnace Operator</label>
                <input
                  type="text"
                  value={header.furnaceOperator || ""}
                  onChange={(e) => updateHeader("furnaceOperator", e.target.value)}
                  className={PORTAL_INPUT}
                  placeholder="Enter furnace operator"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setBreakdownOpen((open) => !open)}
                className="inline-flex items-center gap-2 text-left"
                aria-expanded={breakdownOpen}
              >
                {breakdownOpen ? (
                  <ChevronDown className="w-4 h-4 text-[#1b365d] shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#1b365d] shrink-0" />
                )}
                <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#1b365d]">
                  Brake Down Time Details
                </h2>
                {!breakdownOpen ? (
                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 bg-white border border-slate-200 rounded-lg px-2 py-0.5">
                    Closed
                  </span>
                ) : null}
              </button>
              {breakdownOpen ? (
                <button
                  type="button"
                  onClick={addBreakdownRow}
                  className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3 py-1.5 border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add row
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setBreakdownOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3 py-1.5 border border-[#1b365d]/20 bg-white text-[#1b365d] hover:bg-[#1b365d]/5"
                >
                  Open table
                </button>
              )}
            </div>
            {breakdownOpen ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse">
                  <thead>
                    <tr>
                      <th className={`${th} w-12`}>Sr</th>
                      <th className={th}>Area</th>
                      <th className={th}>Time Minit / Hrs.</th>
                      <th className={th}>Reason</th>
                      <th className={`${th} w-12`} />
                    </tr>
                  </thead>
                  <tbody>
                    {breakdownRows.map((row, index) => (
                      <tr key={`bd-${index}`} className="odd:bg-white even:bg-slate-50/40">
                        <td className={`${td} text-center text-[10px] font-bold text-slate-500`}>
                          {index + 1}
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.area}
                            onChange={(e) => updateBreakdownRow(index, "area", e.target.value)}
                            className={`${inputBase} min-w-[140px] w-full`}
                            placeholder="Area"
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.timeMinHrs}
                            onChange={(e) => updateBreakdownRow(index, "timeMinHrs", e.target.value)}
                            className={`${inputBase} min-w-[120px] w-full`}
                            placeholder="Time min / hrs"
                          />
                        </td>
                        <td className={td}>
                          <input
                            type="text"
                            value={row.reason}
                            onChange={(e) => updateBreakdownRow(index, "reason", e.target.value)}
                            className={`${inputBase} min-w-[220px] w-full`}
                            placeholder="Reason"
                          />
                        </td>
                        <td className={`${td} text-center`}>
                          <button
                            type="button"
                            onClick={() => removeBreakdownRow(index)}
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
            ) : null}
          </div>

          <PortalSheetBanner
            orgTitle={orgTitle}
            orgAddress={orgAddress}
            title="Production Log Sheet & Spectro Coin"
            subline={`${formatDisplayDate(filterDate)} · Shift ${filterShift}`}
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
              {
                label: "Supervisor",
                children: (
                  <input
                    type="text"
                    value={header.supervisor}
                    onChange={(e) => updateHeader("supervisor", e.target.value)}
                    className={PORTAL_HIGHLIGHT_INPUT}
                    placeholder="Name"
                  />
                ),
              },
            ]}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[2600px] border-separate border-spacing-0">
                <thead className="relative z-40">
                  <tr>
                    <th className={stickySrTh} rowSpan={2}>
                      Sr
                    </th>
                    <th className={stickyHeatTh} rowSpan={2}>
                      Heat No.
                    </th>
                    <th className={stickyGradeTh} rowSpan={2}>
                      Grade
                    </th>
                    <th className={stickyCavityTh} rowSpan={2}>
                      Cavity
                    </th>
                    <th className={stickyPartTh} rowSpan={2}>
                      Match Plate Name
                    </th>
                    <th className={th} rowSpan={2}>
                      Casting WT.
                    </th>
                    <th className={th} rowSpan={2}>
                      Pig
                    </th>
                    <th className={thGroup} colSpan={11}>
                      Furnace Additions (Kgs.)
                    </th>
                    <th className={th} rowSpan={2}>
                      Tapping Temp.
                    </th>
                    <th className={th} rowSpan={2}>
                      Pouring Time
                    </th>
                    <th className={th} rowSpan={2}>
                      Furnace Start KWH
                    </th>
                    <th className={th} rowSpan={2}>
                      Furnace End KWH
                    </th>
                    <th className={th} rowSpan={2}>
                      Difference KWH
                    </th>
                    <th className={th} rowSpan={2}>
                      Unit Consumption
                    </th>
                    <th className={th} rowSpan={2}>
                      First Box Temp.
                    </th>
                    <th className={th} rowSpan={2}>
                      Last Box Temp.
                    </th>
                    <th className={th} rowSpan={2}>
                      Total Box
                    </th>
                    <th className={th} rowSpan={2}>
                      Qty / Box
                    </th>
                    <th className={th} rowSpan={2}>
                      Total Casting (Kgs)
                    </th>
                    <th className={th} rowSpan={2}>
                      Good Casting Wt.
                    </th>
                    <th className={th} rowSpan={2}>
                      Total Wt.
                    </th>
                    <th className={thGroup} colSpan={3}>
                      Required C. Si.
                    </th>
                    <th className={thGroup} colSpan={3}>
                      Correct C. Si.
                    </th>
                    <th className={th} rowSpan={2}>
                      Test Bar
                    </th>
                    <th className={th} rowSpan={2}>
                      Remarks
                    </th>
                    <th className={th} rowSpan={2} />
                  </tr>
                  <tr>
                    <th className={th}>CRCA</th>
                    <th className={th}>R.R.</th>
                    <th className={th}>Boring</th>
                    <th className={th}>Shell Coke</th>
                    <th className={th}>FeSi</th>
                    <th className={th}>FeSi Mg.</th>
                    <th className={th}>Covering</th>
                    <th className={th}>Cu</th>
                    <th className={th}>Inno</th>
                    <th className={th}>Mn</th>
                    <th className={th}>Cr</th>
                    <th className={th}>CE</th>
                    <th className={th}>C</th>
                    <th className={th}>Si</th>
                    <th className={th}>CE</th>
                    <th className={th}>C</th>
                    <th className={th}>Si</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={`heat-${index}`}
                      className="odd:bg-white even:bg-slate-50/40 hover:bg-slate-50/60"
                    >
                      <td
                        className={`${td} sticky left-0 z-20 w-8 min-w-[2rem] text-center text-[10px] font-bold text-slate-500 ${stickyRowBg(index)}`}
                      >
                        {index + 1}
                      </td>
                      {HEAT_ROW_FIELDS.map((field) => {
                        if (field === "heatNo") {
                          const span = heatNoSpans[index] ?? 1;
                          if (span === 0) return null;
                          return (
                            <td
                              key={field}
                              rowSpan={span > 1 ? span : undefined}
                              className={`${td} align-middle ${STICKY_TD.heatNo} ${stickyRowBg(index)}`}
                            >
                              <HeatNoInput
                                value={row.heatNo}
                                date={filterDate}
                                onChange={(v) => updateRow(index, "heatNo", v)}
                              />
                            </td>
                          );
                        }

                        const sticky = STICKY_TD[field as keyof typeof STICKY_TD];
                        return (
                        <td
                          key={field}
                          className={`${td} ${sticky ? `${sticky} ${stickyRowBg(index)}` : ""}`}
                        >
                          {field === "partNames" ? (
                            <PartMasterSelect
                              multiple
                              className="min-w-[200px]"
                              selectedParts={parsePartPicks(row.partNames)}
                              onChangeParts={(parts) => {
                                setRows((prev) => {
                                  const base = prev[index] || blankHeatRow();
                                  const before = prev.slice(0, index);
                                  const after = prev.slice(index + 1);

                                  const applyPart = (pick: PartPick | null, template: HeatRow): HeatRow => {
                                    if (!pick) {
                                      const cleared = {
                                        ...template,
                                        partNames: "",
                                        grade: "",
                                        cavity: "",
                                        castingWt: "",
                                        bunchWt: "",
                                      };
                                      cleared.totalCastingKgs = computeTotalCastingKgs(cleared);
                                      cleared.goodCastingWt = computeGoodCastingWt(
                                        cleared.totalCastingKgs,
                                        cleared.castingWt
                                      );
                                      cleared.totalWt = computeTotalWt(
                                        cleared.bunchWt,
                                        cleared.totalBox || ""
                                      );
                                      return cleared;
                                    }
                                    const filled = fillFromPartMaster([pick], partMasterRows);
                                    const next = {
                                      ...template,
                                      partNames: stringifyPartPicks([pick]),
                                      grade: filled.grade,
                                      cavity: filled.cavity,
                                      castingWt: filled.castingWt,
                                      bunchWt: filled.bunchWt,
                                    };
                                    next.totalCastingKgs = computeTotalCastingKgs(next);
                                    next.goodCastingWt = computeGoodCastingWt(
                                      next.totalCastingKgs,
                                      next.castingWt
                                    );
                                    next.totalWt = computeTotalWt(next.bunchWt, next.totalBox || "");
                                    return next;
                                  };

                                  // One row per selected part — same heat no., other fields vary per part
                                  if (parts.length === 0) {
                                    return [...before, applyPart(null, base), ...after];
                                  }

                                  const sharedHeatNo = base.heatNo || "";
                                  const groupId =
                                    parts.length > 1
                                      ? base.heatGroupId || newHeatGroupId()
                                      : base.heatGroupId;

                                  const first = {
                                    ...applyPart(parts[0], base),
                                    heatNo: sharedHeatNo,
                                    ...(groupId ? { heatGroupId: groupId } : {}),
                                  };
                                  const extras = parts.slice(1).map((pick) => ({
                                    ...applyPart(pick, blankHeatRow()),
                                    heatNo: sharedHeatNo,
                                    heatGroupId: groupId,
                                  }));
                                  return [...before, first, ...extras, ...after];
                                });
                              }}
                              placeholder="Select match plate name"
                            />
                          ) : field === "timeTaken" ? (
                            <input
                              type="text"
                              readOnly
                              tabIndex={-1}
                              value={row.timeTaken}
                              className={`${inputBase} min-w-[80px] bg-slate-50 cursor-default text-center font-semibold`}
                              placeholder="End − Start"
                              title="Furnace End KWH − Furnace Start KWH"
                            />
                          ) : field === "castingWt" ? (
                            <input
                              type="text"
                              readOnly
                              tabIndex={-1}
                              value={row.castingWt}
                              className={`${inputBase} min-w-[70px] bg-slate-50 cursor-default text-center font-semibold`}
                              placeholder="From part"
                              title="Casting WT from Part Master (Match Plate selection)"
                            />
                          ) : field === "totalCastingKgs" ? (
                            <input
                              type="text"
                              readOnly
                              tabIndex={-1}
                              value={row.totalCastingKgs}
                              className={`${inputBase} min-w-[70px] bg-slate-50 cursor-default text-center font-semibold`}
                              placeholder="Total Box × Cavity"
                              title="Total Box × Cavity"
                            />
                          ) : field === "goodCastingWt" ? (
                            <input
                              type="text"
                              readOnly
                              tabIndex={-1}
                              value={row.goodCastingWt}
                              className={`${inputBase} min-w-[70px] bg-slate-50 cursor-default text-center font-semibold`}
                              placeholder="Total Casting × Casting WT"
                              title="Total Casting (Kgs) × Casting WT"
                            />
                          ) : field === "totalWt" ? (
                            <input
                              type="text"
                              readOnly
                              tabIndex={-1}
                              value={row.totalWt}
                              className={`${inputBase} min-w-[70px] bg-slate-50 cursor-default text-center font-semibold`}
                              placeholder="Bunch WT × Total Box"
                              title="Part Master Bunch WT × Total Box"
                            />
                          ) : (
                            <div
                              className={`relative group/fill min-w-[52px] rounded-lg ${
                                selRow === index && selFields.includes(field)
                                  ? "bg-[#1b365d]/10 outline outline-1 outline-[#1b365d]/50 outline-offset-0"
                                  : ""
                              }`}
                            >
                              <input
                                type="text"
                                value={row[field]}
                                onChange={(e) => updateRow(index, field, e.target.value)}
                                onMouseDown={(e) => selectCell(index, field, e)}
                                onKeyDown={(e) => onFillableKeyDown(e, index, field)}
                                className={`${inputBase} ${WIDE.includes(field) ? "min-w-[110px]" : ""} pr-6`}
                                placeholder={FIELD_LABELS[field]}
                                title={`${FIELD_LABELS[field]} — Ctrl+click multi-select · Shift+click range · Ctrl+D fill selected`}
                              />
                              {index < rows.length - 1 && !NO_FILL_FIELDS.has(field) ? (
                                <button
                                  type="button"
                                  tabIndex={-1}
                                  onClick={() => {
                                    const fields =
                                      selRow === index && selFields.length > 0
                                        ? selFields
                                        : [field];
                                    fillFieldsDown(index, fields, "group");
                                  }}
                                  className="absolute right-0.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-300 opacity-0 group-hover/fill:opacity-100 hover:text-[#1b365d] hover:bg-slate-100 transition-opacity"
                                  title={
                                    selRow === index && selFields.length > 1
                                      ? `Fill ${selFields.length} selected columns down (Ctrl+D)`
                                      : "Fill down (Ctrl+D)"
                                  }
                                >
                                  <ArrowDownToLine className="w-3 h-3" />
                                </button>
                              ) : null}
                            </div>
                          )}
                        </td>
                        );
                      })}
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
                <tfoot>
                  <tr className="bg-slate-100/90 border-t-2 border-slate-300">
                    <td className={td} colSpan={6} />
                    <td
                      className={`${td} text-left pl-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-700`}
                    >
                      Total
                    </td>
                    {ADDITION_TOTAL_FIELDS.map((field) => (
                      <td
                        key={`tot-${field}`}
                        className={`${td} text-left pl-2 text-[11px] font-extrabold text-[#1b365d]`}
                      >
                        {additionColumnTotals[field] || "—"}
                      </td>
                    ))}
                    {HEAT_ROW_FIELDS.filter(
                      (f) =>
                        !(ADDITION_TOTAL_FIELDS as readonly string[]).includes(f) &&
                        f !== "heatNo" &&
                        f !== "grade" &&
                        f !== "cavity" &&
                        f !== "partNames" &&
                        f !== "castingWt" &&
                        f !== "pig"
                    ).map((f) => (
                      <td key={`tot-empty-${f}`} className={td} />
                    ))}
                    <td className={td} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </PortalSheetBanner>
          </>
        )}
      </div>

      {helpOpen ? (
        <div className="fixed inset-0 z-[12000] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/45"
            aria-label="Close"
            onClick={() => setHelpOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="absolute top-3 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close help"
            >
              <X size={16} />
            </button>
            <div className="flex items-center gap-2 mb-3 pr-8">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1b365d]/10 text-[#1b365d]">
                <Info className="w-4 h-4" />
              </span>
              <h3 className="text-sm font-extrabold text-slate-900">Heat sheet tips</h3>
            </div>
            <div className="space-y-3 text-[12px] font-semibold text-slate-600 leading-relaxed">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1b365d] mb-1">
                  Keyboard move
                </p>
                <p>
                  Use <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">↑</kbd>{" "}
                  <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">↓</kbd>{" "}
                  <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">←</kbd>{" "}
                  <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">→</kbd>{" "}
                  to move between cells (same as ERP).
                </p>
              </div>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1b365d] mb-1">
                  Multi-fill like Excel
                </p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <span className="font-bold text-slate-800">Ctrl+click</span> cells to select several columns
                  </li>
                  <li>
                    <span className="font-bold text-slate-800">Shift+click</span> for a column range
                  </li>
                  <li>
                    <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">Ctrl</kbd>+
                    <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">D</kbd>{" "}
                    (or the ↓ icon) fills selected columns to other parts in the same heat
                  </li>
                </ul>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="mt-4 w-full rounded-xl bg-[#1b365d] py-2.5 text-xs font-extrabold text-white hover:bg-[#152c4f]"
            >
              Got it
            </button>
          </div>
        </div>
      ) : null}

      {deleteOpen ? (
        <div className="fixed inset-0 z-[12000] flex items-center justify-center p-4" role="dialog">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/45"
            aria-label="Close"
            onClick={() => !deleting && setDeleteOpen(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 p-5 w-full max-w-md">
            <h3 className="text-sm font-extrabold text-slate-900">Delete production log sheet?</h3>
            <p className="mt-2 text-xs font-semibold text-slate-600">
              {formatDisplayDate(filterDate)} · {filterShift} shift will be removed permanently.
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
                onClick={() => void handleDeleteSheet()}
                className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
