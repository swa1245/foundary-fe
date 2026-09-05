/**
 * ExcelJS-backed compatibility layer for styled XLSX exports.
 * `write` is async — call sites must await it.
 */
import { saveAs } from "file-saver";

type CellStyle = {
  font?: {
    bold?: boolean;
    italic?: boolean;
    sz?: number;
    size?: number;
    color?: { rgb?: string };
    name?: string;
  };
  fill?: { fgColor?: { rgb?: string } };
  alignment?: {
    horizontal?: string;
    vertical?: string;
    wrapText?: boolean;
  };
  border?: Record<string, { style?: string; color?: { rgb?: string } } | undefined>;
};

type SheetCell = {
  v: string | number;
  t: "s" | "n";
  s?: CellStyle;
};

type Worksheet = {
  "!ref": string;
  "!merges": Array<{ s: { r: number; c: number }; e: { r: number; c: number } }>;
  "!cols": Array<{ wch?: number }>;
  "!rows": Array<{ hpt?: number }>;
  [addr: string]: unknown;
};

type Workbook = {
  SheetNames: string[];
  Sheets: Record<string, Worksheet>;
};

function colToLetter(col: number) {
  let n = col + 1;
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function encodeCell({ r, c }: { r: number; c: number }) {
  return `${colToLetter(c)}${r + 1}`;
}

function decodeCell(addr: string) {
  const m = String(addr).match(/^([A-Z]+)(\d+)$/i);
  if (!m) return { r: 0, c: 0 };
  const letters = m[1].toUpperCase();
  let c = 0;
  for (let i = 0; i < letters.length; i++) {
    c = c * 26 + (letters.charCodeAt(i) - 64);
  }
  return { r: Number(m[2]) - 1, c: c - 1 };
}

function decodeRange(ref: string) {
  const [a, b] = String(ref || "A1").split(":");
  const s = decodeCell(a);
  const e = b ? decodeCell(b) : { ...s };
  return { s, e };
}

function toArgb(rgb?: string) {
  if (!rgb) return undefined;
  const hex = String(rgb).replace(/^#/, "").toUpperCase();
  if (hex.length === 8) return hex;
  if (hex.length === 6) return `FF${hex}`;
  return undefined;
}

function mapBorderSide(side?: { style?: string; color?: { rgb?: string } }) {
  if (!side) return undefined;
  return {
    style: side.style || "thin",
    color: side.color?.rgb ? { argb: toArgb(side.color.rgb) } : { argb: "FFCBD5E1" },
  };
}

function mapStyle(s?: CellStyle) {
  if (!s || typeof s !== "object") return {};
  const out: Record<string, unknown> = {};
  if (s.font) {
    out.font = {
      bold: !!s.font.bold,
      italic: !!s.font.italic,
      size: s.font.sz || s.font.size || 10,
      color: s.font.color?.rgb ? { argb: toArgb(s.font.color.rgb) } : undefined,
      name: s.font.name,
    };
  }
  if (s.fill?.fgColor?.rgb) {
    out.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: toArgb(s.fill.fgColor.rgb) },
    };
  }
  if (s.alignment) {
    out.alignment = {
      horizontal: s.alignment.horizontal,
      vertical:
        s.alignment.vertical === "center" ? "middle" : s.alignment.vertical || "middle",
      wrapText: !!s.alignment.wrapText,
    };
  }
  if (s.border) {
    out.border = {
      top: mapBorderSide(s.border.top),
      bottom: mapBorderSide(s.border.bottom),
      left: mapBorderSide(s.border.left),
      right: mapBorderSide(s.border.right),
    };
  }
  return out;
}

function cellValue(raw: unknown): { value: string | number; style?: CellStyle } {
  if (raw == null) return { value: "" };
  if (typeof raw === "object" && Object.prototype.hasOwnProperty.call(raw, "v")) {
    const cell = raw as { v?: string | number; s?: CellStyle };
    return { value: cell.v ?? "", style: cell.s };
  }
  if (typeof raw === "number") return { value: raw };
  return { value: String(raw) };
}

function aoa_to_sheet(aoa: unknown[][]): Worksheet {
  const rows = Array.isArray(aoa) ? aoa : [];
  const sheet: Worksheet = {
    "!ref": "A1",
    "!merges": [],
    "!cols": [],
    "!rows": [],
  };
  let maxR = 0;
  let maxC = 0;
  rows.forEach((row, r) => {
    const cells = Array.isArray(row) ? row : [];
    cells.forEach((raw, c) => {
      const { value, style } = cellValue(raw);
      sheet[encodeCell({ r, c })] = {
        v: value,
        t: typeof value === "number" ? "n" : "s",
        s: style,
      } satisfies SheetCell;
      maxR = Math.max(maxR, r);
      maxC = Math.max(maxC, c);
    });
  });
  sheet["!ref"] = `A1:${encodeCell({ r: maxR, c: maxC })}`;
  return sheet;
}

function book_new(): Workbook {
  return { SheetNames: [], Sheets: {} };
}

function book_append_sheet(wb: Workbook, ws: Worksheet, name: string) {
  const safe = String(name || "Sheet1").slice(0, 31) || "Sheet1";
  wb.SheetNames.push(safe);
  wb.Sheets[safe] = ws;
}

async function workbookToBuffer(wb: Workbook) {
  const ExcelJS = (await import("exceljs")).default;
  const excel = new ExcelJS.Workbook();
  for (const name of wb.SheetNames) {
    const src = wb.Sheets[name];
    if (!src) continue;
    const ws = excel.addWorksheet(name);
    const range = decodeRange(src["!ref"] || "A1");

    for (let r = range.s.r; r <= range.e.r; r++) {
      for (let c = range.s.c; c <= range.e.c; c++) {
        const addr = encodeCell({ r, c });
        const cell = src[addr] as SheetCell | undefined;
        if (!cell) continue;
        const excelCell = ws.getCell(r + 1, c + 1);
        excelCell.value = cell.v ?? "";
        Object.assign(excelCell, mapStyle(cell.s));
      }
    }

    if (Array.isArray(src["!merges"])) {
      for (const m of src["!merges"]) {
        if (!m?.s || !m?.e) continue;
        ws.mergeCells(m.s.r + 1, m.s.c + 1, m.e.r + 1, m.e.c + 1);
      }
    }

    if (Array.isArray(src["!cols"])) {
      src["!cols"].forEach((col, i) => {
        if (col?.wch) ws.getColumn(i + 1).width = col.wch;
      });
    }

    if (Array.isArray(src["!rows"])) {
      src["!rows"].forEach((row, i) => {
        if (row?.hpt) ws.getRow(i + 1).height = row.hpt;
      });
    }
  }

  const buf = await excel.xlsx.writeBuffer();
  return buf instanceof Uint8Array ? buf : new Uint8Array(buf);
}

function write(wb: Workbook) {
  return workbookToBuffer(wb);
}

export async function downloadCompatXlsx(wb: Workbook, fileName: string) {
  const buffer = await write(wb);
  const name = fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`;
  saveAs(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    name
  );
}

const XLSX = {
  utils: {
    aoa_to_sheet,
    book_new,
    book_append_sheet,
    encode_cell: encodeCell,
    decode_range: decodeRange,
    decode_cell: decodeCell,
  },
  write,
};

export default XLSX;
export { XLSX };
