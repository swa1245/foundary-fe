import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, X } from "lucide-react";
import type { PartListType, PartMasterRow } from "../api/partMaster";
import { usePartMaster } from "../hooks/usePartMaster";

export type PartPick = {
  partName: string;
  partNumber: string;
  code: string;
  cardNo: string;
  listType: PartListType | "";
  castingCavity?: string;
  /** Carried from Part Master at select time so Heat Report can fill Casting WT without re-match. */
  castingWt?: string;
  bunchWt?: string;
  grade?: string;
};

export function formatPartLabel(part: Pick<PartPick, "partName" | "partNumber">): string {
  return [part.partName, part.partNumber].filter((v) => String(v || "").trim()).join(" / ");
}

function toPick(part: PartPick | PartMasterRow): PartPick {
  const master = part as PartMasterRow & PartPick;
  return {
    partName: String(part.partName || "").trim(),
    partNumber: String(part.partNumber || "").trim(),
    code: String(part.code || "").trim(),
    cardNo: String(part.cardNo || "").trim(),
    listType: (part.listType || "") as PartListType | "",
    castingCavity: String(master.castingCavity || "").trim(),
    castingWt: String(master.castingWt || "").trim(),
    bunchWt: String(master.bunchWt || "").trim(),
    grade: String(master.grade || "").trim(),
  };
}

function partKey(part: {
  partName: string;
  partNumber: string;
  code: string;
  cardNo: string;
  listType?: PartListType | "";
}) {
  return [part.partNumber, part.partName, part.code, part.cardNo, part.listType || ""].join("||");
}

export function parsePartPicks(raw: string): PartPick[] {
  const s = String(raw || "").trim();
  if (!s) return [];
  if (s.startsWith("[")) {
    try {
      const arr = JSON.parse(s) as unknown;
      if (!Array.isArray(arr)) return [];
      return arr
        .map((item) => {
          if (typeof item === "string") {
            const [partName, partNumber = ""] = item.split(" / ").map((v) => v.trim());
            return toPick({ partName, partNumber, code: "", cardNo: "", listType: "" });
          }
          if (item && typeof item === "object") {
            const o = item as Record<string, unknown>;
            return toPick({
              partName: String(o.partName ?? ""),
              partNumber: String(o.partNumber ?? ""),
              code: String(o.code ?? ""),
              cardNo: String(o.cardNo ?? ""),
              listType: (String(o.listType ?? "") as PartListType) || "",
              castingCavity: String(o.castingCavity ?? ""),
              castingWt: String(o.castingWt ?? ""),
              bunchWt: String(o.bunchWt ?? ""),
              grade: String(o.grade ?? ""),
            });
          }
          return toPick({ partName: "", partNumber: "", code: "", cardNo: "", listType: "" });
        })
        .filter((p) => p.partName || p.partNumber);
    } catch {
      return [];
    }
  }
  return s
    .split(/\s*\|\s*|\s*;\s*/)
    .map((label) => label.trim())
    .filter(Boolean)
    .map((label) => {
      const [partName, partNumber = ""] = label.split(" / ").map((v) => v.trim());
      return toPick({ partName, partNumber, code: "", cardNo: "", listType: "" });
    });
}

export function stringifyPartPicks(parts: PartPick[]): string {
  const clean = parts.map(toPick).filter((p) => p.partName || p.partNumber);
  return clean.length ? JSON.stringify(clean) : "";
}

export function formatPartPicksLabel(parts: PartPick[]): string {
  return parts.map(formatPartLabel).filter(Boolean).join(", ");
}

/** Pull the name or the number out of a stored "Name / Number" label. */
function partPiece(raw: string, which: "name" | "number"): string {
  const text = String(raw || "").trim();
  if (!text) return "";
  if (text.startsWith("[")) {
    return parsePartPicks(text)
      .map((part) =>
        which === "name"
          ? part.partName.trim() || part.partNumber.trim()
          : part.partNumber.trim() || part.partName.trim()
      )
      .filter(Boolean)
      .join(", ");
  }
  return text
    .split(/\s*,\s*/)
    .map((piece) => {
      const bits = piece.split(" / ").map((part) => part.trim()).filter(Boolean);
      if (bits.length >= 2) {
        return which === "name" ? bits.slice(0, -1).join(" / ") : bits[bits.length - 1];
      }
      return bits[0] || "";
    })
    .filter(Boolean)
    .join(", ");
}

type ListFilter = "all" | PartListType;

type Props = {
  partName?: string;
  partNumber?: string;
  value?: string;
  onSelect?: (part: PartPick) => void;
  multiple?: boolean;
  selectedParts?: PartPick[];
  onChangeParts?: (parts: PartPick[]) => void;
  placeholder?: string;
  className?: string;
  compact?: boolean;
  defaultListFilter?: ListFilter;
  /** Name fields show the part name. Number fields show the part number. Combined fields keep both. */
  show?: "name" | "number" | "both";
};

export default function PartMasterSelect({
  partName = "",
  partNumber = "",
  value = "",
  onSelect,
  multiple = false,
  selectedParts,
  onChangeParts,
  placeholder = "Select part — filter Pattern or Core box",
  className = "",
  compact = true,
  defaultListFilter = "all",
  show,
}: Props) {
  const { parts, loading } = usePartMaster();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [listFilter, setListFilter] = useState<ListFilter>(defaultListFilter);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const many = useMemo(
    () => (multiple ? selectedParts ?? parsePartPicks(value) : []),
    [multiple, selectedParts, value]
  );

  const storedLabel = multiple
    ? formatPartPicksLabel(many)
    : value.trim() || formatPartLabel({ partName, partNumber });
  const mode = show ?? (partName.trim() ? "name" : "both");
  const display =
    mode === "name"
      ? partPiece(storedLabel, "name")
      : mode === "number"
        ? partNumber.trim() || partPiece(storedLabel, "number")
        : storedLabel;

  const selected = useMemo(() => {
    if (multiple) return null;
    const qName = partName.trim().toLowerCase();
    const qNum = partNumber.trim().toLowerCase();
    const qVal = storedLabel.trim().toLowerCase();
    return (
      parts.find((p) => {
        const label = formatPartLabel(p).toLowerCase();
        if (qName && qNum) {
          return p.partName.trim().toLowerCase() === qName && p.partNumber.trim().toLowerCase() === qNum;
        }
        if (qVal && label === qVal) return true;
        if (qName && !qNum && p.partName.trim().toLowerCase() === qName) return true;
        if (qNum && !qName && p.partNumber.trim().toLowerCase() === qNum) return true;
        return false;
      }) || null
    );
  }, [multiple, parts, partName, partNumber, storedLabel]);

  const selectedKeys = useMemo(() => new Set(many.map(partKey)), [many]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return parts.filter((p) => {
      if (listFilter !== "all" && (p.listType || "pattern") !== listFilter) return false;
      if (!q) return true;
      return (
        p.partName.toLowerCase().includes(q) ||
        p.partNumber.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.cardNo.toLowerCase().includes(q)
      );
    });
  }, [parts, listFilter, query]);

  const updatePos = useCallback(() => {
    const el = inputRef.current || wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.max(rect.width, multiple ? 320 : 280);
    const maxMenuH = Math.min(380, Math.max(220, window.innerHeight - 24));
    const gap = 4;
    let left = rect.left;
    if (left + width > window.innerWidth - 12) left = Math.max(12, window.innerWidth - width - 12);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < 200 && spaceAbove > spaceBelow;
    let top = openUp ? rect.top - maxMenuH - gap : rect.bottom + gap;
    if (top < 12) top = 12;
    if (top + maxMenuH > window.innerHeight - 12) {
      top = Math.max(12, window.innerHeight - maxMenuH - 12);
    }
    setMenuPos({ top, left, width, maxHeight: maxMenuH });
  }, [multiple]);

  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null);
      return;
    }
    updatePos();
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [open, updatePos, query, listFilter, many.length]);

  useLayoutEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (wrapRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
      setQuery("");
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
        inputRef.current?.blur();
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (p: PartMasterRow) => {
    const next = toPick({ ...p, listType: p.listType || "pattern" });
    if (multiple) {
      const key = partKey(next);
      const exists = selectedKeys.has(key);
      const updated = exists ? many.filter((s) => partKey(s) !== key) : [...many, next];
      onChangeParts?.(updated);
      setQuery("");
      return;
    }
    onSelect?.(next);
    setOpen(false);
    setQuery("");
  };

  const inputH = compact ? "h-9" : "h-10";
  const hasValue = Boolean(display);

  const menu =
    open && menuPos
      ? createPortal(
          <div
            ref={menuRef}
            style={{
              position: "fixed",
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
              zIndex: 10000,
            }}
            className="bg-white rounded-xl border border-slate-200 shadow-[0_12px_32px_rgba(15,23,42,0.14)] overflow-hidden flex flex-col"
          >
            <div className="shrink-0 px-2 py-2 border-b border-slate-100 bg-slate-50 flex items-center gap-1">
              {([
                { id: "all", label: "All" },
                { id: "pattern", label: "Pattern" },
                { id: "corebox", label: "Core box" },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setListFilter(tab.id)}
                  className={`flex-1 px-2 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wide ${
                    listFilter === tab.id
                      ? "bg-[#1b365d] text-white"
                      : "text-slate-600 hover:bg-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setQuery("");
                }}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {multiple && many.length > 0 ? (
              <div className="shrink-0 px-2 py-1.5 border-b border-slate-100 flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                {many.map((p) => (
                  <button
                    key={partKey(p)}
                    type="button"
                    onClick={() => pick(p as PartMasterRow)}
                    className="inline-flex items-center gap-1 max-w-full px-1.5 py-0.5 rounded-md bg-[#eef3f9] text-[#1b365d] text-[10px] font-bold"
                    title="Remove"
                  >
                    <span className="truncate">{formatPartLabel(p)}</span>
                    <X className="w-3 h-3 shrink-0" />
                  </button>
                ))}
              </div>
            ) : null}

            <ul className="min-h-0 flex-1 overflow-y-auto py-1 px-1">
              {loading ? (
                <li className="px-3 py-6 text-xs font-semibold text-slate-400 text-center">Loading parts…</li>
              ) : filtered.length === 0 ? (
                <li className="px-3 py-6 text-xs font-semibold text-slate-400 text-center">
                  {parts.length ? "No parts match this filter." : "Add parts in Part Master first."}
                </li>
              ) : (
                filtered.map((p) => {
                  const active = multiple
                    ? selectedKeys.has(partKey(p))
                    : selected
                      ? partKey(selected) === partKey(p)
                      : false;
                  const kind = p.listType === "corebox" ? "Core box" : "Pattern";
                  return (
                    <li key={partKey(p) + String(p.id || p.srNo)}>
                      <button
                        type="button"
                        onClick={() => pick(p)}
                        className={`w-full px-2.5 py-1.5 text-left rounded-lg flex items-center gap-2 ${
                          active ? "bg-[#eef3f9] text-[#1b365d]" : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span className="flex-1 min-w-0">
                          <span className="block text-[11px] font-extrabold truncate">{p.partName || "—"}</span>
                          <span className="block text-[10px] font-semibold text-slate-400 truncate">
                            {[p.partNumber, p.code, kind].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        {active ? <Check className="w-3.5 h-3.5 text-[#1b365d] shrink-0" /> : null}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>

            {multiple ? (
              <div className="shrink-0 px-2 py-2 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-slate-500">
                  {many.length ? `${many.length} selected` : "Select one or more"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                  }}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-extrabold uppercase tracking-wide bg-[#1b365d] text-white shadow-sm hover:bg-[#152c4f]"
                >
                  Done
                </button>
              </div>
            ) : null}
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={open ? query : display}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          placeholder={placeholder}
          title={storedLabel && storedLabel !== display ? storedLabel : undefined}
          className={`w-full ${inputH} pl-1.5 pr-7 text-[11px] font-bold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-[#1b365d]/20 rounded-lg ${
            hasValue && !open ? "text-slate-800" : ""
          }`}
        />
        <ChevronDown
          className={`pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 ${
            open ? "rotate-180" : ""
          }`}
        />
      </div>
      {menu}
    </div>
  );
}
