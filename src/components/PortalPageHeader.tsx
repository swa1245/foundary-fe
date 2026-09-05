import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type Props = {
  icon?: LucideIcon;
  title: string;
  subtitle?: string;
  countLabel?: string;
  actions?: ReactNode;
};

export default function PortalPageHeader({
  icon: Icon,
  title,
  subtitle,
  countLabel,
  actions,
}: Props) {
  return (
    <header className="bg-white border border-slate-200/80 rounded-2xl px-5 py-4 sm:px-6 sm:py-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#1b365d] text-white flex items-center justify-center shrink-0 shadow-sm">
            {Icon ? <Icon className="w-5 h-5" strokeWidth={2.3} /> : null}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
              {title}
            </h1>
            {subtitle ? (
              <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>

        {(actions || countLabel) && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto shrink-0">
            {actions}
            {countLabel ? (
              <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-600">
                {countLabel}
              </span>
            ) : null}
          </div>
        )}
      </div>
    </header>
  );
}

export const PORTAL_PAGE_CLASS =
  "font-jakarta text-slate-800 p-4 sm:p-6 pb-10 max-w-[1600px] mx-auto w-full space-y-6";

export const PORTAL_SECTION_TITLE_CLASS =
  "flex items-center gap-2.5 text-sm font-extrabold text-slate-800";

export function PortalSectionHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="border-b border-slate-200/80 pb-3">
      <h2 className={PORTAL_SECTION_TITLE_CLASS}>
        <span className="w-1 h-4 rounded-full bg-[#1b365d] inline-block" />
        {title}
      </h2>
      {subtitle ? (
        <p className="text-xs font-semibold text-slate-400 mt-1 ml-3.5">{subtitle}</p>
      ) : null}
    </div>
  );
}
