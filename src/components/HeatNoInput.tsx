import type { InputHTMLAttributes } from "react";
import { composeHeatNo, splitHeatNo } from "../utils/heatNo";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  /** Row / sheet date — month letter comes from this (defaults to today). */
  date?: string | Date | null;
};

export default function HeatNoInput({
  value,
  onChange,
  date,
  className = "",
  ...inputProps
}: Props) {
  const { letter, number } = splitHeatNo(value, date);

  return (
    <div className="flex items-center h-9 rounded-lg overflow-hidden bg-white border border-transparent focus-within:border-[#1b365d]/40 focus-within:shadow-[inset_0_0_0_1px_rgba(27,54,93,0.25)]">
      <span
        className="w-7 shrink-0 h-9 flex items-center justify-center text-[11px] font-extrabold text-[#1b365d] bg-slate-100 border-r border-slate-200"
        title={`${letter} = month (Jan=A … Dec=L)`}
      >
        {letter}
      </span>
      <input
        type="text"
        inputMode="numeric"
        value={number}
        onChange={(e) => onChange(composeHeatNo(letter, e.target.value))}
        placeholder="No."
        className={`w-full min-w-[48px] h-9 px-1.5 text-[11px] font-bold text-slate-800 bg-white outline-none ${className}`.trim()}
        {...inputProps}
      />
    </div>
  );
}
