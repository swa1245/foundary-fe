import { ArrowRight, type LucideIcon } from "lucide-react";

export const PORTAL_GRID_CLASS =
  "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch";

type Props = {
  title: string;
  description?: string;
  meta?: string;
  icon?: LucideIcon;
  actionLabel?: string;
  size?: "medium" | "large";
  onClick?: () => void;
  disabled?: boolean;
};

export default function PortalModuleCard({
  title,
  description,
  meta,
  icon: Icon,
  actionLabel,
  size = "medium",
  onClick,
  disabled = false,
}: Props) {
  const ctaLabel = actionLabel ?? "Open module";
  const isLarge = size === "large";

  return (
    <div
      onClick={disabled ? undefined : onClick}
      role="button"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={`group flex flex-col text-left bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_2px_8px_rgba(15,23,42,0.06)] transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b365d]/25 ${
        isLarge ? "min-h-[200px]" : "min-h-[168px]"
      } ${
        disabled
          ? "opacity-60 cursor-not-allowed"
          : "hover:border-[#1b365d]/30 hover:shadow-[0_6px_16px_rgba(27,54,93,0.09)] cursor-pointer"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#1b365d]/[0.07] text-[#1b365d] border border-[#1b365d]/10 flex items-center justify-center shrink-0">
          {Icon ? <Icon className="w-[18px] h-[18px]" strokeWidth={2.25} /> : null}
        </div>
        {meta ? (
          <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-md shrink-0">
            {meta}
          </span>
        ) : null}
      </div>

      <h2
        className={`mt-4 font-extrabold text-slate-900 tracking-tight leading-snug group-hover:text-[#1b365d] transition-colors ${
          isLarge ? "text-base" : "text-[15px]"
        }`}
      >
        {title}
      </h2>

      {description ? (
        <p className="mt-1.5 text-xs font-medium text-slate-500 leading-relaxed flex-1 line-clamp-3">
          {description}
        </p>
      ) : (
        <div className="flex-1" />
      )}

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
        <span
          className={`text-[11px] font-bold transition-colors ${
            disabled ? "text-slate-300" : "text-slate-400 group-hover:text-[#1b365d]"
          }`}
        >
          {ctaLabel}
        </span>
        <span
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
            disabled
              ? "bg-slate-50 text-slate-300"
              : "bg-slate-50 group-hover:bg-[#1b365d] text-slate-400 group-hover:text-white"
          }`}
        >
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.4} />
        </span>
      </div>
    </div>
  );
}
