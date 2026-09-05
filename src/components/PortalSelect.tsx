import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X, type LucideIcon } from "lucide-react";

type SelectOption = {
  value: string;
  label: string;
  secondary?: string;
};

function useMenuPosition(
  btnRef: React.RefObject<HTMLButtonElement | null>,
  open: boolean,
  menuHeight = 280,
  menuWidth = 260
) {
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number } | null>(
    null
  );

  const updatePos = useCallback(() => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const width = Math.max(rect.width, menuWidth);
    const gap = 8;
    let left = rect.left;
    if (left + width > window.innerWidth - 12) left = Math.max(12, window.innerWidth - width - 12);

    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight && rect.top > spaceBelow;
    const top = openUp ? Math.max(12, rect.top - menuHeight - gap) : rect.bottom + gap;

    setMenuPos({ top, left, width });
  }, [btnRef, menuHeight, menuWidth]);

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
  }, [open, updatePos]);

  return menuPos;
}

function useOutsideClose(
  open: boolean,
  close: () => void,
  wrapRef: React.RefObject<HTMLElement | null>,
  menuRef: React.RefObject<HTMLElement | null>
) {
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (wrapRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close, wrapRef, menuRef]);
}

function normalizeOptions(options: Array<string | SelectOption> = []) {
  return options.map((opt) => {
    if (opt != null && typeof opt === "object") {
      const value = String(opt.value ?? opt.label ?? "");
      const label = String(opt.label ?? opt.value ?? "");
      return {
        value,
        label,
        secondary: opt.secondary ? String(opt.secondary) : "",
        searchText: `${label} ${opt.secondary || ""}`.toLowerCase(),
      };
    }
    const text = String(opt ?? "");
    return { value: text, label: text, secondary: "", searchText: text.toLowerCase() };
  });
}

const triggerClass = (open: boolean, hasValue: boolean, disabled: boolean) =>
  `group w-full h-10 flex items-center gap-2 px-2.5 rounded-xl border transition-all duration-200 text-left
    ${
      disabled
        ? "opacity-50 cursor-not-allowed bg-slate-50 border-slate-200"
        : `cursor-pointer bg-white border-slate-200/90 hover:border-[#1b365d]/35 hover:shadow-[0_4px_14px_rgba(27,54,93,0.08)]
         ${open ? "ring-2 ring-[#1b365d]/20 border-[#1b365d]/45 shadow-[0_6px_18px_rgba(27,54,93,0.12)]" : ""}
         ${hasValue ? "bg-gradient-to-r from-[#f4f7fb] to-white border-[#c5d0e0]" : ""}`
    }`;

type Props = {
  value: string;
  onChange: (value: string) => void;
  options?: Array<string | SelectOption>;
  placeholder?: string;
  disabled?: boolean;
  icon?: LucideIcon;
  className?: string;
  searchable?: boolean;
  showSearch?: boolean;
  emptyMessage?: string;
  menuTitle?: string;
};

export default function PortalSelect({
  value,
  onChange,
  options = [],
  placeholder = "Select…",
  disabled = false,
  icon: Icon,
  className = "",
  searchable = false,
  showSearch = false,
  emptyMessage = "No options",
  menuTitle,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const normalized = normalizeOptions(options);
  const enableSearch = (searchable || showSearch) && normalized.length > 3;
  const menuPos = useMenuPosition(btnRef, open, enableSearch ? 340 : 280, 300);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  useOutsideClose(open, close, wrapRef, menuRef);

  const selected = normalized.find((o) => o.value === value) || null;
  const hasValue = Boolean(selected);
  const q = query.trim().toLowerCase();
  const filtered = q
    ? normalized.filter((o) => o.searchText.includes(q))
    : normalized;

  const menu =
    open && menuPos && !disabled
      ? createPortal(
          <div
            ref={menuRef}
            style={{
              position: "fixed",
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              zIndex: 10000,
            }}
            className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_24px_60px_rgba(15,23,42,0.18)] overflow-hidden ring-1 ring-slate-900/5"
          >
            <div className="px-3.5 py-3 bg-gradient-to-r from-[#1b365d] to-[#2a4a7a] flex items-center justify-between">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/90">
                {menuTitle || placeholder}
              </p>
              <button
                type="button"
                onClick={close}
                className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/15 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {enableSearch ? (
              <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50/80">
                <div className="flex items-center gap-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-white focus-within:border-[#1b365d]/40 focus-within:ring-2 focus-within:ring-[#1b365d]/10 shadow-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search…"
                    className="flex-1 text-xs font-semibold text-slate-700 outline-none bg-transparent"
                    autoFocus
                  />
                </div>
              </div>
            ) : null}
            <ul className="max-h-56 overflow-y-auto py-1.5 px-1.5">
              {filtered.length === 0 ? (
                <li className="px-4 py-6 text-xs font-semibold text-slate-400 text-center">
                  {emptyMessage}
                </li>
              ) : (
                filtered.map((opt) => {
                  const active = opt.value === value;
                  return (
                    <li key={opt.value}>
                      <button
                        type="button"
                        onClick={() => {
                          onChange(opt.value);
                          close();
                        }}
                        className={`w-full px-3 py-2.5 text-left transition-all flex items-center gap-2.5 rounded-xl
                          ${
                            active
                              ? "bg-[#eef3f9] text-[#1b365d] shadow-sm ring-1 ring-[#1b365d]/15"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                      >
                        {Icon ? (
                          <span
                            className={`flex items-center justify-center w-8 h-8 rounded-xl shrink-0 border
                            ${
                              active
                                ? "bg-[#1b365d] border-[#1b365d] text-white"
                                : "bg-[#eef3f9] border-[#c5d0e0] text-[#1b365d]"
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                        ) : (
                          <span
                            className={`w-1.5 h-8 rounded-full shrink-0 ${
                              active ? "bg-[#1b365d]" : "bg-slate-200"
                            }`}
                          />
                        )}
                        <span className="flex-1 min-w-0">
                          <span
                            className={`block text-xs font-extrabold truncate ${
                              active ? "text-[#1b365d]" : "text-slate-800"
                            }`}
                          >
                            {opt.label}
                          </span>
                          {opt.secondary ? (
                            <span
                              className={`block text-[10px] font-semibold truncate mt-0.5 ${
                                active ? "text-[#1b365d]/70" : "text-slate-400"
                              }`}
                            >
                              {opt.secondary}
                            </span>
                          ) : null}
                        </span>
                        {active ? (
                          <Check className="w-3.5 h-3.5 text-[#1b365d] shrink-0" />
                        ) : null}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body
        )
      : null;

  const triggerLabel = selected
    ? selected.secondary
      ? `${selected.label} · ${selected.secondary}`
      : selected.label
    : placeholder;

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={triggerClass(open, hasValue, disabled)}
      >
        {Icon ? (
          <span
            className={`flex items-center justify-center w-7 h-7 rounded-lg shrink-0 border
            ${
              hasValue
                ? "bg-[#1b365d] border-[#1b365d] text-white"
                : "bg-slate-50 border-slate-200 text-slate-400"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </span>
        ) : null}
        <span
          className={`flex-1 truncate text-xs font-extrabold ${
            hasValue ? "text-[#1b365d]" : "text-slate-400"
          }`}
        >
          {triggerLabel}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {menu}
    </div>
  );
}
