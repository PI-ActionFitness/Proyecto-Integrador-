"use client";

import { formatMultiplier, getSundayHolidayMultiplier } from "@/lib/legal-parameters";
interface ExtraDayToggleProps {
  value: boolean;
  onChange: (value: boolean) => void;
  isHoliday: boolean;
  date: string | Date | undefined;
  name?: string;
}

interface Option {
  value: boolean;
  title: string;
  detail: string;
}

// Decide si el salario fijo cubre las horas ordinarias del turno o se pagan aparte (día extra).
export function ExtraDayToggle({ value, onChange, isHoliday, date, name = "isExtraDay" }: ExtraDayToggleProps) {
  const selected = value;
  const multiplier = getSundayHolidayMultiplier(date);
  const surchargePct = Math.round((multiplier - 1) * 100);

  const options: Option[] = isHoliday
    ? [
        { value: false, title: "Dentro de la jornada", detail: `Recargo dominical/festivo +${surchargePct} %` },
        { value: true, title: "Día extra", detail: `Valor completo ${formatMultiplier(multiplier)}` },
      ]
    : [
        { value: false, title: "Dentro de la jornada", detail: "El salario cubre las horas; se pagan recargos y extras" },
        { value: true, title: "Día extra", detail: "Se pagan las horas ordinarias (1,00×) más recargos" },
      ];

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-ink-2">Tipo de día</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((opt) => {
          const isSelected = opt.value === selected;
          return (
            <label
              key={String(opt.value)}
              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm transition-colors ${
                isSelected ? "border-accent bg-accent-soft" : "border-line bg-surface hover:bg-surface-2"
              }`}
            >
              <input
                type="radio"
                name={name}
                checked={isSelected}
                onChange={() => onChange(opt.value)}
                className="mt-0.5 h-4 w-4 accent-(--color-brand)"
              />
              <span>
                <span className="block font-semibold text-ink">{opt.title}</span>
                <span className="block text-xs text-ink-2">{opt.detail}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
