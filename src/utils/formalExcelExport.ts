import XLSX, { downloadCompatXlsx } from "./xlsxCompat";

export type FormalExcelMeta = {
  label: string;
  value: string;
};

export type FormalExcelColumn = {
  header: string;
  width?: number;
};

/** Plain data row, or a full-width section banner (e.g. Mixer Condition). */
export type FormalExcelRow =
  | Array<string | number>
  | { section: true; label: string };

export type FormalExcelExportInput = {
  /** Company / org line */
  companyName?: string;
  /** Optional address / plant line */
  companySubline?: string;
  /** Document title e.g. Sand Testing Report */
  title: string;
  /** Optional form ref e.g. MF/PROD/F-01 */
  formRef?: string;
  /** Key-value meta rows shown under title */
  meta?: FormalExcelMeta[];
  columns: FormalExcelColumn[];
  /** Each row = cell values matching columns length, or a section banner */
  rows: FormalExcelRow[];
  /** Optional signature lines rendered below the table with blank signing space */
  signatures?: Array<{ label: string; value?: string }>;
  sheetName?: string;
  fileName: string;
};

const BORDER = {
  top: { style: "thin", color: { rgb: "1B365D" } },
  bottom: { style: "thin", color: { rgb: "1B365D" } },
  left: { style: "thin", color: { rgb: "1B365D" } },
  right: { style: "thin", color: { rgb: "1B365D" } },
};

const STYLES = {
  company: {
    font: { bold: true, sz: 16, color: { rgb: "FFFFFF" }, name: "Calibri" },
    alignment: { horizontal: "center", vertical: "center" },
    border: BORDER,
    fill: { fgColor: { rgb: "1B365D" } },
  },
  subline: {
    font: { italic: true, sz: 9, color: { rgb: "475569" }, name: "Calibri" },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: BORDER,
    fill: { fgColor: { rgb: "F1F5F9" } },
  },
  title: {
    font: { bold: true, sz: 13, color: { rgb: "FFFFFF" }, name: "Calibri" },
    alignment: { horizontal: "center", vertical: "center" },
    border: BORDER,
    fill: { fgColor: { rgb: "0F2240" } },
  },
  formRef: {
    font: { bold: true, sz: 9, color: { rgb: "E2E8F0" }, name: "Calibri" },
    alignment: { horizontal: "center", vertical: "center" },
    border: BORDER,
    fill: { fgColor: { rgb: "152A4A" } },
  },
  metaLabel: {
    font: { bold: true, sz: 10, color: { rgb: "FFFFFF" }, name: "Calibri" },
    alignment: { horizontal: "left", vertical: "center" },
    border: BORDER,
    fill: { fgColor: { rgb: "2A4A7A" } },
  },
  metaValue: {
    font: { sz: 10, color: { rgb: "0F172A" }, name: "Calibri" },
    alignment: { horizontal: "left", vertical: "center" },
    border: BORDER,
    fill: { fgColor: { rgb: "F8FAFC" } },
  },
  tableHeader: {
    font: { bold: true, sz: 10, color: { rgb: "FFFFFF" }, name: "Calibri" },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: BORDER,
    fill: { fgColor: { rgb: "1B365D" } },
  },
  section: {
    font: { bold: true, sz: 11, color: { rgb: "0F2240" }, name: "Calibri" },
    alignment: { horizontal: "left", vertical: "center", indent: 1 },
    border: BORDER,
    fill: { fgColor: { rgb: "DCE6F2" } },
  },
  data: {
    font: { sz: 10, color: { rgb: "0F172A" }, name: "Calibri" },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: {
      top: { style: "thin", color: { rgb: "94A3B8" } },
      bottom: { style: "thin", color: { rgb: "94A3B8" } },
      left: { style: "thin", color: { rgb: "94A3B8" } },
      right: { style: "thin", color: { rgb: "94A3B8" } },
    },
  },
  dataAlt: {
    font: { sz: 10, color: { rgb: "0F172A" }, name: "Calibri" },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: {
      top: { style: "thin", color: { rgb: "94A3B8" } },
      bottom: { style: "thin", color: { rgb: "94A3B8" } },
      left: { style: "thin", color: { rgb: "94A3B8" } },
      right: { style: "thin", color: { rgb: "94A3B8" } },
    },
    fill: { fgColor: { rgb: "F8FAFC" } },
  },
  footer: {
    font: { italic: true, sz: 8, color: { rgb: "64748B" }, name: "Calibri" },
    alignment: { horizontal: "left", vertical: "center" },
    border: BORDER,
    fill: { fgColor: { rgb: "F1F5F9" } },
  },
  signLabel: {
    font: { bold: true, sz: 10, color: { rgb: "1B365D" }, name: "Calibri" },
    alignment: { horizontal: "left", vertical: "center", indent: 1 },
    border: BORDER,
    fill: { fgColor: { rgb: "F1F5F9" } },
  },
  signValue: {
    font: { sz: 11, color: { rgb: "0F172A" }, name: "Calibri" },
    alignment: { horizontal: "left", vertical: "center", indent: 1 },
    border: BORDER,
    fill: { fgColor: { rgb: "FFFFFF" } },
  },
};

function cell(v: string | number, s?: (typeof STYLES)[keyof typeof STYLES]) {
  return s ? { v, s } : { v };
}

function safeFilePart(raw: string) {
  return String(raw || "")
    .trim()
    .replace(/[^\w.-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 60);
}

/**
 * Build and download a formal navy-themed Excel report used across Production formats.
 */
export async function exportFormalExcel(input: FormalExcelExportInput): Promise<void> {
  const cols = Math.max(input.columns.length, 2);
  const company = input.companyName?.trim() || "Foundary QMS";
  const subline = input.companySubline?.trim() || "";
  const meta = Array.isArray(input.meta) ? input.meta.filter((m) => m.label) : [];
  const dataRows = Array.isArray(input.rows) ? input.rows : [];

  const sheetData: unknown[][] = [];
  const merges: Array<{ s: { r: number; c: number }; e: { r: number; c: number } }> = [];
  const rowHeights: Array<{ hpt: number }> = [];

  const pushFull = (values: unknown[], hpt = 22) => {
    const r = sheetData.length;
    const row = Array.from({ length: cols }, (_, i) => values[i] ?? cell(""));
    sheetData.push(row);
    merges.push({ s: { r, c: 0 }, e: { r, c: cols - 1 } });
    rowHeights.push({ hpt });
  };

  // Company banner
  pushFull([cell(company, STYLES.company)], 28);
  if (subline) {
    pushFull([cell(subline, STYLES.subline)], 18);
  }
  pushFull([cell(String(input.title || "Report").toUpperCase(), STYLES.title)], 26);
  if (input.formRef?.trim()) {
    pushFull([cell(input.formRef.trim(), STYLES.formRef)], 16);
  }

  // Meta pairs — 2 columns of label/value when space allows
  if (meta.length) {
    for (let i = 0; i < meta.length; i += 2) {
      const r = sheetData.length;
      const left = meta[i];
      const right = meta[i + 1];
      const row = Array.from({ length: cols }, () => cell(""));
      row[0] = cell(`${left.label}:`, STYLES.metaLabel);
      row[1] = cell(left.value || "—", STYLES.metaValue);
      if (cols >= 4 && right) {
        row[2] = cell(`${right.label}:`, STYLES.metaLabel);
        row[3] = cell(right.value || "—", STYLES.metaValue);
        if (cols > 4) {
          merges.push({ s: { r, c: 3 }, e: { r, c: cols - 1 } });
        }
      } else {
        merges.push({ s: { r, c: 1 }, e: { r, c: cols - 1 } });
      }
      sheetData.push(row);
      rowHeights.push({ hpt: 20 });
    }
  }

  // Blank spacer
  pushFull([cell("", STYLES.subline)], 8);

  // Table header
  const headerRowIdx = sheetData.length;
  sheetData.push(
    input.columns.map((c) => cell(c.header, STYLES.tableHeader))
  );
  rowHeights.push({ hpt: 24 });

  // Data
  if (dataRows.length === 0) {
    const r = sheetData.length;
    const empty = Array.from({ length: cols }, (_, i) =>
      i === 0 ? cell("No records", STYLES.data) : cell("", STYLES.data)
    );
    sheetData.push(empty);
    merges.push({ s: { r, c: 0 }, e: { r, c: cols - 1 } });
    rowHeights.push({ hpt: 22 });
  } else {
    dataRows.forEach((row, idx) => {
      if (row && typeof row === "object" && !Array.isArray(row) && row.section) {
        const r = sheetData.length;
        const label = String(row.label || "").trim() || "Section";
        const sectionCells = Array.from({ length: cols }, (_, i) =>
          i === 0 ? cell(label, STYLES.section) : cell("", STYLES.section)
        );
        sheetData.push(sectionCells);
        merges.push({ s: { r, c: 0 }, e: { r, c: cols - 1 } });
        rowHeights.push({ hpt: 24 });
        return;
      }

      const values = Array.isArray(row) ? row : [];
      const style = idx % 2 === 0 ? STYLES.data : STYLES.dataAlt;
      sheetData.push(
        Array.from({ length: cols }, (_, i) => cell(values[i] ?? "", style))
      );
      rowHeights.push({ hpt: 20 });
    });
  }

  const signatures = Array.isArray(input.signatures)
    ? input.signatures.filter((s) => s.label)
    : [];
  if (signatures.length) {
    const count = Math.min(3, signatures.length);
    const block = Math.max(1, Math.floor(cols / count));
    const rLabel = sheetData.length;
    const labelRow = Array.from({ length: cols }, () => cell("", STYLES.signLabel));
    const rValue = rLabel + 1;
    const valueRow = Array.from({ length: cols }, () => cell("", STYLES.signValue));

    signatures.slice(0, count).forEach((sig, idx) => {
      const start = idx * block;
      const end = idx === count - 1 ? cols - 1 : Math.min(cols - 1, start + block - 1);
      if (start >= cols) return;
      labelRow[start] = cell(sig.label, STYLES.signLabel);
      valueRow[start] = cell(sig.value?.trim() || "", STYLES.signValue);
      if (end > start) {
        merges.push({ s: { r: rLabel, c: start }, e: { r: rLabel, c: end } });
        merges.push({ s: { r: rValue, c: start }, e: { r: rValue, c: end } });
      }
    });

    for (let c = 0; c < cols; c += 1) {
      if (!labelRow[c]) labelRow[c] = cell("", STYLES.signLabel);
      if (!valueRow[c]) valueRow[c] = cell("", STYLES.signValue);
    }

    sheetData.push(labelRow);
    rowHeights.push({ hpt: 20 });
    // Single signing line under the labels (taller for space)
    sheetData.push(valueRow);
    rowHeights.push({ hpt: 36 });
  }

  const ws = XLSX.utils.aoa_to_sheet(sheetData as unknown[][]);
  ws["!merges"] = merges;
  ws["!cols"] = input.columns.map((c) => ({
    wch: c.width ?? Math.max(12, Math.min(36, c.header.length + 4)),
  }));
  ws["!rows"] = rowHeights;

  // Ensure header row styles applied even if aoa already set them
  void headerRowIdx;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    ws,
    String(input.sheetName || input.title || "Report").slice(0, 31)
  );

  const file = input.fileName.endsWith(".xlsx")
    ? input.fileName
    : `${safeFilePart(input.fileName) || "Export"}.xlsx`;
  await downloadCompatXlsx(wb, file);
}

/** Shared Export button class for Production headers */
export const EXPORT_BTN_CLASS =
  "inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-50 transition-all disabled:opacity-60";
