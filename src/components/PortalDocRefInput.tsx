/**
 * Shared Doc Ref field — same pattern as ERP PortalDocRefInput.
 */
type Props = {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

export default function PortalDocRefInput({
  value = "",
  onChange,
  placeholder = "Enter Doc Ref",
  disabled = false,
  className = "",
}: Props) {
  return (
    <div className={`flex flex-col gap-1 min-w-[160px] max-w-[220px] self-start ${className}`}>
      <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider select-none">
        Doc Ref
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 outline-none focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      />
    </div>
  );
}
