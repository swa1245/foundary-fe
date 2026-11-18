import type { ReactNode } from "react";
import { ArrowDownToLine } from "lucide-react";

type Props = {
  selected?: boolean;
  showFill?: boolean;
  fillTitle?: string;
  onFill?: () => void;
  className?: string;
  children: ReactNode;
};

/** Selection highlight + fill-down control (Heat Report style). */
export default function SheetFillableCell({
  selected = false,
  showFill = false,
  fillTitle = "Fill down (Ctrl+D)",
  onFill,
  className = "",
  children,
}: Props) {
  return (
    <div
      className={`relative group/fill rounded-lg ${
        selected ? "bg-[#1b365d]/10 outline outline-1 outline-[#1b365d]/50 outline-offset-0" : ""
      } ${className}`}
    >
      {children}
      {showFill && onFill ? (
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onFill();
          }}
          className="absolute right-0.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 opacity-70 group-hover/fill:opacity-100 hover:text-[#1b365d] hover:bg-slate-100 transition-opacity z-10"
          title={fillTitle}
        >
          <ArrowDownToLine className="w-3 h-3" />
        </button>
      ) : null}
    </div>
  );
}
