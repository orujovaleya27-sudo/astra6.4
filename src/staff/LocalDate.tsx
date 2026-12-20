import { useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { useText } from "../locales";

// Keep a native picker, but show the same day-month-year format as the timeline.
export function LocalDate({
  value,
  change,
  min = "",
  max = "",
  name,
  required = false,
}: {
  value: string;
  change: (iso: string) => void;
  min?: string;
  max?: string;
  name?: string;
  required?: boolean;
}) {
  const t = useText(),
    picker = useRef<HTMLInputElement>(null);
  const [draft, set] = useState<string>();
  const display = value.split("-").reverse().join(".");
  const input = useRef<HTMLInputElement>(null);
  function update(text: string) {
    const iso = text.split(".").reverse().join("-");
    const time = Date.parse(iso);
    const valid =
      (!text && !required) ||
      (/^\d{2}\.\d{2}\.\d{4}$/.test(text) &&
        Number.isFinite(time) &&
        new Date(time).toISOString().slice(0, 10) === iso &&
        (!min || iso >= min) &&
        (!max || iso <= max));
    set(valid ? undefined : text);
    input.current?.setCustomValidity(valid ? "" : t("dateError"));
    if (valid) change(iso);
  }
  return (
    <span className="localDate">
      <input
        type="text"
        placeholder="DD.MM.YYYY"
        ref={input}
        name={name}
        required={required}
        value={draft ?? display}
        onChange={(e) => update(e.target.value)}
        aria-invalid={draft !== undefined}
        maxLength={10}
      />
      <button
        type="button"
        aria-label={t("pickDay")}
        onClick={(e) => {
          e.preventDefault();
          const el = picker.current!;
          if (el.showPicker) el.showPicker();
          else el.focus();
        }}
      >
        <CalendarDays />
      </button>
      <input
        aria-label={t("pickDay")}
        className="nativeDay"
        tabIndex={-1}
        type="date"
        ref={picker}
        min={min}
        max={max}
        value={value}
        onChange={(e) => update(e.target.value.split("-").reverse().join("."))}
      />
      {draft !== undefined && <small role="alert">{t("dateError")}</small>}
    </span>
  );
}
