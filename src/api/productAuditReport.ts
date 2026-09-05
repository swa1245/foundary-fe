import { apiFetch, parseJson } from "./client";

export const DEFAULT_DOC_REF = "MF/QC/F-19";

type TemplateItem = {
  characteristic?: string;
  specification?: string;
};

type TemplateGroup = {
  processNo: string;
  operationDescription: string;
  remark: string;
  items: TemplateItem[];
};

/** Default checklist from MF/QC/F-19 Product Audit sheet (page 1). */
const DEFAULT_GROUPS: TemplateGroup[] = [
  {
    processNo: "10",
    operationDescription: "Raw material Incoming Inspection",
    remark: "As per (IQP)",
    items: [{}, {}, {}, {}, {}],
  },
  {
    processNo: "15",
    operationDescription: "Pattern Inspection Before Moulding & inspection of bush & pin.",
    remark: "As per pattern & customer standard requirement",
    items: [{}, {}, {}, {}],
  },
  {
    processNo: "20",
    operationDescription: "Sand preparation",
    remark: "As per CP",
    items: [
      { characteristic: "Permeability", specification: "Min 90" },
      { characteristic: "Compactibility", specification: "38-45" },
      { characteristic: "GCS", specification: "900-1300 g/cm2" },
      { characteristic: "Moisture", specification: "2.5-3.5 %" },
      { characteristic: "Mould Hardness", specification: "85-100" },
      {
        characteristic: "Damage, Crack, loose Sand, venting",
        specification: "No.damage, crack, Loose sand etc.",
      },
      { characteristic: "Dead Clay", specification: "2.5-5%" },
    ],
  },
];

export type ProductAuditReportHeader = {
  id: number | null;
  reportDate: string;
  auditTime: string;
  shiftProductName: string;
  issueDate: string;
  rawMaterialName: string;
  preparedBy: string;
  approvedBy: string;
  docRef: string;
};

export type ProductAuditReportRow = {
  id?: number;
  processNo: string;
  operationDescription: string;
  characteristic: string;
  specification: string;
  observations: string;
  remark: string;
  isFixed?: boolean;
};

export type ProductAuditReportSummary = {
  id: number;
  reportDate: string;
  auditTime?: string;
  shiftProductName?: string;
  rawMaterialName?: string;
};

export function blankProductAuditReportHeader(): ProductAuditReportHeader {
  return {
    id: null,
    reportDate: "",
    auditTime: "",
    shiftProductName: "",
    issueDate: "",
    rawMaterialName: "",
    preparedBy: "",
    approvedBy: "",
    docRef: DEFAULT_DOC_REF,
  };
}

export function blankProductAuditReportRow(isFixed = false): ProductAuditReportRow {
  return {
    processNo: "",
    operationDescription: "",
    characteristic: "",
    specification: "",
    observations: "",
    remark: "",
    isFixed,
  };
}

export function defaultProductAuditReportRows(): ProductAuditReportRow[] {
  return DEFAULT_GROUPS.flatMap((g) =>
    g.items.map((item) => ({
      processNo: g.processNo,
      operationDescription: g.operationDescription,
      characteristic: item.characteristic || "",
      specification: item.specification || "",
      observations: "",
      remark: g.remark,
      isFixed: true,
    }))
  );
}

export async function listProductAuditReports(): Promise<ProductAuditReportSummary[]> {
  const res = await apiFetch("/api/quality/product-audit-report/reports");
  const data = await parseJson<{ reports?: ProductAuditReportSummary[] }>(res);
  return Array.isArray(data.reports) ? data.reports : [];
}

export async function getProductAuditReport(id: number): Promise<{
  found: boolean;
  header: ProductAuditReportHeader;
  rows: ProductAuditReportRow[];
}> {
  const res = await apiFetch(
    `/api/quality/product-audit-report?id=${encodeURIComponent(String(id))}`
  );
  const data = await parseJson<{
    found?: boolean;
    header?: ProductAuditReportHeader;
    rows?: ProductAuditReportRow[];
  }>(res);
  return {
    found: Boolean(data.found),
    header: {
      ...blankProductAuditReportHeader(),
      ...(data.header || {}),
      docRef: data.header?.docRef?.trim() || DEFAULT_DOC_REF,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankProductAuditReportRow(Boolean(r.isFixed)),
          ...r,
        }))
      : [],
  };
}

export async function saveProductAuditReport(
  header: ProductAuditReportHeader,
  rows: ProductAuditReportRow[]
): Promise<{ header: ProductAuditReportHeader; rows: ProductAuditReportRow[] }> {
  const res = await apiFetch("/api/quality/product-audit-report/save", {
    method: "POST",
    body: JSON.stringify({ header, rows }),
  });
  const data = await parseJson<{
    header?: ProductAuditReportHeader;
    rows?: ProductAuditReportRow[];
  }>(res);
  return {
    header: {
      ...blankProductAuditReportHeader(),
      ...(data.header || header),
      docRef: (data.header || header).docRef?.trim() || DEFAULT_DOC_REF,
    },
    rows: Array.isArray(data.rows)
      ? data.rows.map((r) => ({
          ...blankProductAuditReportRow(Boolean(r.isFixed)),
          ...r,
        }))
      : [],
  };
}

export async function deleteProductAuditReport(id: number): Promise<void> {
  const res = await apiFetch(
    `/api/quality/product-audit-report?id=${encodeURIComponent(String(id))}`,
    { method: "DELETE" }
  );
  await parseJson(res);
}
