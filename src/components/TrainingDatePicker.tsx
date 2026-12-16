import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dateStringFromDate, normalizeTrainingDates } from "@/lib/trainingDates";

const weekdays = ["一", "二", "三", "四", "五", "六", "日"];

export function TrainingDatePicker({ value, onChange }: { value: string[]; onChange: (dates: string[]) => void }) {
  const [month, setMonth] = useState(() => {
    const first = value[0];
    if (first) {
      const [year, monthValue] = first.split("-").map(Number);
      if (year && monthValue) return new Date(year, monthValue - 1, 1);
    }
    return new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  });
  const selected = new Set(value);
  const firstOfMonth = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(firstOfMonth);
  gridStart.setDate(firstOfMonth.getDate() - offset);
  const today = dateStringFromDate(new Date());

  function shiftMonth(delta: number) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));
  }

  function toggle(date: Date) {
    const key = dateStringFromDate(date);
    onChange(normalizeTrainingDates(selected.has(key) ? value.filter((item) => item !== key) : [...value, key]));
  }

  return (
    <div className="w-[300px] select-none p-3">
      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => shiftMonth(-1)} aria-label="上个月"><ChevronLeft /></Button>
        <p className="text-sm font-semibold">{month.getFullYear()}年{month.getMonth() + 1}月</p>
        <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => shiftMonth(1)} aria-label="下个月"><ChevronRight /></Button>
      </div>
      <div className="mt-2 grid grid-cols-7 text-center text-[11px] text-muted-foreground">
        {weekdays.map((day) => <span key={day} className="py-1.5">{day}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 42 }, (_, index) => {
          const date = new Date(gridStart);
          date.setDate(gridStart.getDate() + index);
          const key = dateStringFromDate(date);
          const inMonth = date.getMonth() === month.getMonth();
          const isSelected = selected.has(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggle(date)}
              aria-label={`${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日${isSelected ? "，已选择" : ""}`}
              aria-pressed={isSelected}
              className={`relative flex size-9 items-center justify-center rounded-lg text-sm transition-colors ${isSelected ? "bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-primary/90" : !inMonth ? "text-muted-foreground/35 hover:bg-secondary/60" : "hover:bg-secondary"} ${key === today && !isSelected ? "ring-1 ring-primary/40" : ""}`}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between border-t pt-2 text-xs text-muted-foreground">
        <span>已选 {value.length} 天</span>
        {value.length > 0 && <Button type="button" variant="ghost" size="sm" onClick={() => onChange([])}>清除</Button>}
      </div>
    </div>
  );
}
