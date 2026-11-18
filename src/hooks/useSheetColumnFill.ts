import { useCallback, useState, type Dispatch, type KeyboardEvent, type SetStateAction } from "react";

export type SheetFillModifiers = {
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
};

type Options<F extends string, R> = {
  fillableFields: readonly F[];
  setRows: Dispatch<SetStateAction<R[]>>;
  /** Apply a copied value onto a row (default: shallow field assign). */
  applyField?: (row: R, field: F, value: string) => R;
  /** Rows to fill into from source index (default: all rows below). */
  getTargets?: (rows: R[], fromIndex: number) => number[];
  fieldLabels?: Partial<Record<F, string>>;
  onStatus?: (message: string) => void;
  /** Status message when filling; defaults to generic “rows below”. */
  fillTargetLabel?: string;
};

function defaultApplyField<F extends string, R>(row: R, field: F, value: string): R {
  return { ...(row as object), [field]: value } as R;
}

function defaultTargets<R>(_rows: R[], fromIndex: number, length: number): number[] {
  const targets: number[] = [];
  for (let i = fromIndex + 1; i < length; i++) targets.push(i);
  return targets;
}

export function useSheetColumnFill<F extends string, R>(options: Options<F, R>) {
  const {
    fillableFields,
    setRows,
    applyField = defaultApplyField,
    getTargets,
    fieldLabels = {} as Partial<Record<F, string>>,
    onStatus,
    fillTargetLabel = "rows below",
  } = options;

  const [selRow, setSelRow] = useState<number | null>(null);
  const [selFields, setSelFields] = useState<F[]>([]);
  const [selAnchor, setSelAnchor] = useState<F | null>(null);

  const clearSelection = useCallback(() => {
    setSelRow(null);
    setSelFields([]);
    setSelAnchor(null);
  }, []);

  const isSelected = useCallback(
    (index: number, field: F) => selRow === index && selFields.includes(field),
    [selRow, selFields]
  );

  const fillFieldsDown = useCallback(
    (fromIndex: number, fields: F[]) => {
      const list = fields.filter((f) => fillableFields.includes(f));
      if (list.length === 0) return;
      setRows((prev) => {
        const targets = getTargets
          ? getTargets(prev, fromIndex)
          : defaultTargets(prev, fromIndex, prev.length);
        if (targets.length === 0) return prev;
        const next = [...prev];
        for (const i of targets) {
          let row = next[i];
          for (const field of list) {
            row = applyField(row, field, String((prev[fromIndex] as Record<string, unknown>)?.[field] ?? ""));
          }
          next[i] = row;
        }
        return next;
      });
      const singleField = list.length === 1 ? list[0] : null;
      const label = singleField ? fieldLabels[singleField] ?? singleField : null;
      const msg =
        list.length === 1
          ? `Filled “${label}” down to ${fillTargetLabel}.`
          : `Filled ${list.length} columns down to ${fillTargetLabel}.`;
      onStatus?.(msg);
    },
    [applyField, fieldLabels, fillTargetLabel, fillableFields, getTargets, onStatus, setRows]
  );

  const selectCell = useCallback(
    (index: number, field: F, e: SheetFillModifiers) => {
      if (!fillableFields.includes(field)) return;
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
        const a = fillableFields.indexOf(selAnchor);
        const b = fillableFields.indexOf(field);
        if (a >= 0 && b >= 0) {
          const lo = Math.min(a, b);
          const hi = Math.max(a, b);
          setSelFields(fillableFields.slice(lo, hi + 1) as F[]);
        }
        return;
      }

      setSelRow(index);
      setSelFields([field]);
      setSelAnchor(field);
    },
    [fillableFields, selAnchor, selRow]
  );

  const fieldsForFill = useCallback(
    (index: number, field: F): F[] =>
      selRow === index && selFields.length > 0 ? selFields : [field],
    [selFields, selRow]
  );

  const onFillKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>, index: number, field: F) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      // Ctrl+D only — Ctrl+ArrowDown is reserved on sheets that copy a full row.
      if (e.key === "d" || e.key === "D") {
        e.preventDefault();
        fillFieldsDown(index, fieldsForFill(index, field));
      }
    },
    [fieldsForFill, fillFieldsDown]
  );

  return {
    selRow,
    selFields,
    clearSelection,
    isSelected,
    selectCell,
    fillFieldsDown,
    fieldsForFill,
    onFillKeyDown,
  };
}
