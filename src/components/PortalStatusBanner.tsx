type BannerVariant = "info" | "success" | "saving" | "loading" | "error";

type BannerProps = {
  message?: string;
  variant?: BannerVariant;
  className?: string;
};

export default function PortalStatusBanner({
  message,
  variant = "info",
  className = "",
}: BannerProps) {
  if (!message) return null;

  const styles: Record<BannerVariant, string> = {
    info: "bg-emerald-50 border-emerald-200 text-emerald-800",
    success: "bg-[#eef3f9] border-[#c5d0e0]/60 text-[#1b365d]",
    saving: "bg-[#eef3f9] border-[#c5d0e0]/60 text-[#1b365d] animate-pulse",
    loading: "bg-slate-50 border-slate-200 text-slate-600",
    error: "bg-rose-50 border-rose-200 text-rose-700",
  };

  const dots: Record<BannerVariant, string> = {
    info: "bg-emerald-500",
    success: "bg-[#1b365d]",
    saving: "bg-[#1b365d]",
    loading: "bg-slate-400",
    error: "bg-rose-500",
  };

  return (
    <div
      className={`flex items-center gap-2 border px-3.5 py-2 rounded-xl text-xs font-semibold leading-snug ${styles[variant]} ${className}`}
      role="status"
      aria-live="polite"
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dots[variant]}`} />
      <span>{message}</span>
    </div>
  );
}

export function PortalLoadingPanel({
  message,
  label,
}: {
  message?: string;
  /** @deprecated Prefer `message` */
  label?: string;
}) {
  const text = message || label || "Loading report…";
  return (
    <div className="flex flex-col justify-center items-center h-64 bg-white rounded-2xl border border-slate-200 shadow-sm gap-3">
      <div className="w-8 h-8 border-4 border-[#1b365d] border-t-transparent rounded-full animate-spin" />
      <p className="text-sm font-medium text-slate-600">{text}</p>
    </div>
  );
}
