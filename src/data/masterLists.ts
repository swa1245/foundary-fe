/** Catalog of Master List formats (from Micrometal list Excel masters). */

export type MasterListColumn = {
  key: string;
  label: string;
  type?: "text" | "date";
  wide?: boolean;
};

export type MasterListHeaderField = {
  key: string;
  label: string;
  type?: "text" | "date";
};

export type MasterListDef = {
  key: string;
  title: string;
  defaultRefNo: string;
  defaultRevNo?: string;
  /** ISO date, applied only when the sheet has not been saved yet. */
  defaultIssueDate?: string;
  defaultRevDate?: string;
  columns: MasterListColumn[];
  /** Department / group heading stored on rows as `section`. */
  hasSection?: boolean;
  extraHeaderFields?: MasterListHeaderField[];
  pageSize?: number;
  /** Enable from/to filter on row revDate (or named date field). */
  dateFilterField?: string;
};

const COL_DOC = [
  { key: "description", label: "Description", wide: true },
  { key: "refNo", label: "Ref. No." },
  { key: "revNo", label: "Rev. No." },
  { key: "revDate", label: "Rev. Date", type: "date" as const },
  { key: "remarks", label: "Remarks", wide: true },
];

const COL_FORMAT = [
  { key: "description", label: "Description Of Format", wide: true },
  { key: "refNo", label: "Ref. No." },
  { key: "revNo", label: "Revision No." },
  { key: "revDate", label: "Rev. Date", type: "date" as const },
  { key: "retentionPeriod", label: "Retention Period" },
];

export const MASTER_LIST_DEFS: MasterListDef[] = [
  {
    key: "lists",
    title: "Master List of Lists",
    defaultRefNo: "MF/MR/L-01",
    hasSection: true,
    columns: COL_DOC,
    dateFilterField: "revDate",
    pageSize: 20,
  },
  {
    key: "process-flow-charts",
    title: "List of Functional Process Flow Chart",
    defaultRefNo: "MF/MR/L-02",
    columns: [
      { key: "description", label: "Description", wide: true },
      { key: "refNo", label: "Ref. No." },
      { key: "revNo", label: "Rev. No." },
      { key: "revDate", label: "Rev. Date", type: "date" },
      { key: "remarks", label: "Remarks", wide: true },
    ],
    dateFilterField: "revDate",
  },
  {
    key: "formats-registers",
    title: "List of Formats & Registers",
    defaultRefNo: "MF/MR/L-03",
    hasSection: true,
    columns: COL_FORMAT,
    dateFilterField: "revDate",
    pageSize: 20,
  },
  {
    key: "quality-records",
    title: "List of Quality Records",
    defaultRefNo: "MF/MR/L-04",
    hasSection: true,
    columns: COL_FORMAT,
    dateFilterField: "revDate",
    pageSize: 20,
  },
  {
    key: "inprocess-control-plans",
    title: "List of Inprocess Control Plan",
    defaultRefNo: "MF/MR/L-05",
    columns: [
      { key: "description", label: "Description Of Control Plan", wide: true },
      { key: "refNo", label: "Ref. No." },
      { key: "revNo", label: "Rev. No." },
      { key: "revDate", label: "Rev. Date", type: "date" },
      { key: "remarks", label: "Remarks", wide: true },
    ],
    dateFilterField: "revDate",
    pageSize: 20,
  },
  {
    key: "standards",
    title: "List of National, International Standards",
    defaultRefNo: "MF/MR/L-06",
    columns: [
      { key: "description", label: "Description", wide: true },
      { key: "revNo", label: "Rev. No." },
      { key: "revDate", label: "Rev. Date", type: "date" },
      { key: "issuedBy", label: "Issued By" },
      { key: "remarks", label: "Remarks", wide: true },
    ],
    dateFilterField: "revDate",
    pageSize: 20,
  },
  {
    key: "work-instructions",
    title: "List of Work Instruction",
    defaultRefNo: "MF/MR/L-07",
    columns: COL_DOC,
    dateFilterField: "revDate",
  },
  {
    key: "quality-system-procedures",
    title: "List of Quality System Procedures",
    defaultRefNo: "MF/MR/L-08",
    columns: COL_DOC,
    dateFilterField: "revDate",
  },
  {
    key: "gauges-measuring",
    title: "List of Gauges & Measuring Instruments Cum Calibration Plan",
    defaultRefNo: "MF/QC/L-01",
    extraHeaderFields: [
      { key: "asOnDate", label: "As On", type: "date" },
      { key: "calibrationPeriod", label: "Calibration Period" },
    ],
    columns: [
      { key: "description", label: "Description", wide: true },
      { key: "hcNo", label: "H.C. No." },
      { key: "codeNo", label: "Code No." },
      { key: "freqDays", label: "Freq. (Days)" },
      { key: "specification", label: "Specification" },
      { key: "acceptanceCriteria", label: "Acceptance Criteria" },
      { key: "make", label: "Make" },
      { key: "remarks", label: "Remarks" },
      { key: "validity", label: "Validity" },
    ],
    pageSize: 20,
  },
  {
    key: "drawings-patterns",
    title: "List of Drawings Cum Patterns, Core Boxes & Process Cards",
    defaultRefNo: "MF/MR/L-10",
    columns: [
      { key: "customerName", label: "Name Of Customer" },
      { key: "partName", label: "Part Name", wide: true },
      { key: "partDrawingNo", label: "Part / Drawing No" },
      { key: "revNoDate", label: "Rev. No. / Date" },
      { key: "patternMaterial", label: "Pattern Material" },
      { key: "noOfPatt", label: "No. of Patt." },
      { key: "mouldBoxSize", label: "Mould Box Size" },
      { key: "coreBoxMaterial", label: "Core Box Material" },
      { key: "noOfCoreBoxes", label: "No. of Core Boxes" },
      { key: "owner", label: "Owner (Mf / Cust.)" },
      { key: "castingGrade", label: "Casting Grade" },
      { key: "castingWeight", label: "Casting Weight (Kg.)" },
      { key: "boxWeight", label: "Box Weight (Kg.)" },
      { key: "rrWeight", label: "R-R Weight (Kg.)" },
      { key: "patternCode", label: "Pattern Code No" },
    ],
    pageSize: 20,
  },
  {
    key: "pm-work-instructions",
    title: "List of Preventive Maintenance Work Instructions",
    defaultRefNo: "MF/MR/L-11",
    columns: COL_DOC,
    dateFilterField: "revDate",
  },
  {
    key: "internal-auditors",
    title: "List of Internal Auditors",
    defaultRefNo: "MF/MR/L-12",
    columns: [
      { key: "description", label: "Name", wide: true },
      { key: "remarks", label: "Remarks / Type", wide: true },
    ],
  },
  {
    key: "statistical-techniques",
    title: "List of Statistical Techniques",
    defaultRefNo: "MF/MR/L-13",
    columns: [
      { key: "description", label: "Description", wide: true },
      { key: "remarks", label: "Remarks", wide: true },
    ],
  },
  {
    key: "foundry-equipment",
    title: "List of Foundry Process Equipment",
    defaultRefNo: "MF/PROD/L-01",
    columns: [
      { key: "description", label: "Equipment (Machine) Description", wide: true },
      { key: "codeNo", label: "Code No" },
      { key: "specification", label: "Specification / Capacity" },
      { key: "make", label: "Make" },
      { key: "yearOfInstallation", label: "Year Of Installation" },
      { key: "location", label: "Location" },
      { key: "remarks", label: "Remarks", wide: true },
    ],
    pageSize: 20,
  },
  {
    key: "machines",
    title: "List of Machines",
    defaultRefNo: "L/Mnt/01",
    defaultRevNo: "00",
    defaultIssueDate: "2026-07-01",
    defaultRevDate: "2026-07-01",
    columns: [
      { key: "machineName", label: "Machine Name", wide: true },
      { key: "make", label: "Make" },
      { key: "machineNo", label: "Machine No." },
    ],
    pageSize: 20,
  },
];

export const MASTER_LIST_KEYS = new Set(MASTER_LIST_DEFS.map((d) => d.key));

export function getMasterListDef(key: string): MasterListDef | undefined {
  return MASTER_LIST_DEFS.find((d) => d.key === key);
}

export function blankMasterListRow(def: MasterListDef, srNo = 1): Record<string, string | number> {
  const row: Record<string, string | number> = { srNo };
  if (def.hasSection) row.section = "";
  for (const col of def.columns) row[col.key] = "";
  return row;
}
