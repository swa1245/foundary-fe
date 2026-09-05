import { useRef, useState, type ComponentProps } from "react";
import { flushSync } from "react-dom";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

const CALENDAR_HEIGHT = 340;

function resolvePlacement(anchorEl: HTMLElement | null) {
  if (!anchorEl) return "bottom-start" as const;
  const rect = anchorEl.getBoundingClientRect();
  const spaceBelow = window.innerHeight - rect.bottom;
  const spaceAbove = rect.top;
  if (spaceBelow < CALENDAR_HEIGHT && spaceAbove > spaceBelow) {
    return "top-start" as const;
  }
  return "bottom-start" as const;
}

type DatePickerProps = ComponentProps<typeof DatePicker>;

/**
 * Same AppDatePicker pattern as ERP:
 * opens below when there is room, above near the bottom; placement locked while open.
 */
export default function AppDatePicker({
  onCalendarOpen,
  onCalendarClose,
  onInputClick,
  ...props
}: DatePickerProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<"bottom-start" | "top-start">("bottom-start");

  const lockPlacement = () => {
    const next = resolvePlacement(wrapRef.current);
    flushSync(() => {
      setPlacement(next);
    });
  };

  return (
    <div ref={wrapRef} className="w-full min-w-0">
      <DatePicker
        portalId="datepicker-portal"
        popperPlacement={placement}
        enableTabLoop={false}
        {...props}
        onInputClick={() => {
          lockPlacement();
          onInputClick?.();
        }}
        onCalendarOpen={() => {
          lockPlacement();
          onCalendarOpen?.();
        }}
        onCalendarClose={() => {
          onCalendarClose?.();
        }}
        popperProps={{
          strategy: "fixed",
        }}
      />
    </div>
  );
}
