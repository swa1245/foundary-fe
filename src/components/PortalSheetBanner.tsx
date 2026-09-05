import type { ReactNode } from "react";
import { PORTAL_HIGHLIGHT_INPUT, PORTAL_SHEET_CARD } from "./portalFormChrome";

type MetaField = {
  label: string;
  children: ReactNode;
};

type Props = {
  orgTitle: string;
  orgAddress?: string;
  title: string;
  subline?: string;
  metaFields?: MetaField[];
  children?: ReactNode;
  className?: string;
};

/**
 * Navy gradient document banner + Ref panel — same chrome as Production sheets.
 */
export default function PortalSheetBanner({
  orgTitle,
  orgAddress,
  title,
  subline,
  metaFields,
  children,
  className = "",
}: Props) {
  return (
    <div className={`${PORTAL_SHEET_CARD} ${className}`.trim()}>
      <div className="grid grid-cols-12 border-b border-slate-200">
        <div className="col-span-12 sm:col-span-8 px-4 py-4 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
            {orgTitle}
            {orgAddress ? "" : " · Foundry Division"}
          </p>
          {orgAddress ? (
            <p className="text-[10px] font-semibold text-sky-100/70 leading-snug mb-1.5 line-clamp-2">
              {orgAddress}
            </p>
          ) : null}
          <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">{title}</h2>
          {subline ? (
            <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
              {subline}
            </p>
          ) : null}
        </div>
        <div className="col-span-12 sm:col-span-4 px-3 py-2 bg-white space-y-1.5">
          {metaFields?.map((field) => (
            <div key={field.label} className="flex items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 w-16 shrink-0">
                {field.label}
              </span>
              <div className="flex-1 min-w-0">{field.children}</div>
            </div>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}

export { PORTAL_HIGHLIGHT_INPUT };
