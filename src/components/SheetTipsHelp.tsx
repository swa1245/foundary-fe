import type { ReactNode } from "react";
import { Info, X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** Wording for what Ctrl+D fills into (default: rows below). */
  fillTargetHint?: string;
  /** Extra tip blocks under the shared keyboard / fill help. */
  extraTips?: ReactNode;
};

/** Shared keyboard + Excel multi-fill help (same UX as Heat Report). */
export default function SheetTipsHelp({
  open,
  onClose,
  title = "Sheet tips",
  fillTargetHint = "fills selected columns to rows below",
  extraTips,
}: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        aria-label="Close help"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close help"
        >
          <X size={16} />
        </button>
        <div className="flex items-center gap-2 mb-3 pr-8">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1b365d]/10 text-[#1b365d]">
            <Info className="w-4 h-4" />
          </span>
          <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
        </div>
        <div className="space-y-3 text-[12px] font-semibold text-slate-600 leading-relaxed">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1b365d] mb-1">
              Keyboard move
            </p>
            <p>
              Use{" "}
              <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">
                ↑
              </kbd>{" "}
              <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">
                ↓
              </kbd>{" "}
              <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">
                ←
              </kbd>{" "}
              <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">
                →
              </kbd>{" "}
              to move between cells (same as ERP). On OK/NG dropdowns, arrows move cells; hold{" "}
              <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">
                Alt
              </kbd>{" "}
              + ↑/↓ to change the value.
            </p>
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1b365d] mb-1">
              Multi-fill like Excel
            </p>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <span className="font-bold text-slate-800">Ctrl+click</span> cells to select several
                columns
              </li>
              <li>
                <span className="font-bold text-slate-800">Shift+click</span> for a column range
              </li>
              <li>
                <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">
                  Ctrl
                </kbd>
                +
                <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold">
                  D
                </kbd>{" "}
                (or the ↓ icon) {fillTargetHint}
              </li>
            </ul>
          </div>
          {extraTips}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-[#1b365d] py-2.5 text-xs font-extrabold text-white hover:bg-[#152c4f]"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

export function SheetTipsHelpButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-white text-[#1b365d] hover:bg-[#1b365d]/5"
      title="Keyboard & fill help"
      aria-label="Keyboard and fill help"
    >
      <Info className="w-4 h-4" strokeWidth={2.4} />
    </button>
  );
}
