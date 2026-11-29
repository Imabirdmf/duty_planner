import { CalendarDays, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

// Same interaction as the schedule date picker: click toggles a date,
// Shift+click selects the range from the last clicked date. Unlike the
// schedule picker, a selection may span months (a vacation over a month end).
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const pad = (n) => String(n).padStart(2, "0");
const toISO = (year, month, day) => `${year}-${pad(month + 1)}-${pad(day)}`;
const localTodayISO = () => {
  const d = new Date();
  return toISO(d.getFullYear(), d.getMonth(), d.getDate());
};
const parseISO = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const dateToISO = (d) => toISO(d.getFullYear(), d.getMonth(), d.getDate());

export function DaysOffPicker({ userId, onSuccess, api, onError, existingDates = [], vacationMonth }) {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selected, setSelected] = useState([]); // sorted ISO dates
  // This person's days off for every month browsed so far, so the month on
  // screen (and Shift+click ranges across months) know what's already off.
  const [loadedDaysOff, setLoadedDaysOff] = useState(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const anchorRef = useRef(null); // last clicked date, start of a Shift+click range
  const wrapperRef = useRef(null);

  const today = localTodayISO();
  const existing = new Set([...existingDates, ...loadedDaysOff]);
  const isBlocked = (iso) => iso < today || existing.has(iso);

  useEffect(() => {
    if (isOpen && vacationMonth) {
      const [year, month] = vacationMonth.split("-").map(Number);
      setView({ year, month: month - 1 });
    }
  }, [isOpen, vacationMonth]);

  useEffect(() => {
    function handler(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setIsOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const loadMonth = useCallback(async () => {
    const ym = `${view.year}-${pad(view.month + 1)}`;
    const last = new Date(view.year, view.month + 1, 0).getDate();
    try {
      const res = await api.get("/days-off/", {
        params: { start_date: `${ym}-01`, end_date: `${ym}-${pad(last)}` },
      });
      const mine = res.data.filter((d) => d.user === userId).map((d) => d.date);
      setLoadedDaysOff((prev) => new Set([...[...prev].filter((d) => !d.startsWith(ym)), ...mine]));
    } catch {
      // keep what we have; the server still rejects duplicates on save
    }
  }, [api, userId, view.year, view.month]);

  useEffect(() => {
    if (isOpen) loadMonth();
  }, [isOpen, loadMonth]);

  function navigate(delta) {
    const d = new Date(view.year, view.month + delta, 1);
    setView({ year: d.getFullYear(), month: d.getMonth() });
  }

  function clickDay(iso, shiftKey) {
    if (isBlocked(iso)) return;
    const anchor = anchorRef.current;
    if (shiftKey && anchor) {
      const [from, to] = anchor < iso ? [anchor, iso] : [iso, anchor];
      const range = [];
      for (let d = parseISO(from); dateToISO(d) <= to; d.setDate(d.getDate() + 1)) {
        const cur = dateToISO(d);
        if (!isBlocked(cur)) range.push(cur);
      }
      setSelected((prev) => Array.from(new Set([...prev, ...range])).sort());
    } else {
      setSelected((prev) =>
        prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso].sort(),
      );
    }
    anchorRef.current = iso;
  }

  function clear() {
    anchorRef.current = null;
    setSelected([]);
  }

  async function save() {
    if (selected.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await api.post("/days-off/", { user: userId, dates: selected });
      setLoadedDaysOff((prev) => new Set([...prev, ...selected]));
      clear();
      setIsOpen(false);
      onSuccess?.();
    } catch (err) {
      // Keep the selection so it can be adjusted and saved again.
      const data = err.response?.data;
      let message = "Could not save days off";
      if (data?.non_field_errors?.length) {
        message = data.non_field_errors[0];
      } else if (data?.dates) {
        const firstKey = Object.keys(data.dates)[0];
        const firstError = data.dates[firstKey];
        message = Array.isArray(firstError) ? firstError[0] : firstError;
      } else if (data?.detail) {
        message = data.detail;
      } else if (data?.error) {
        message = data.error;
      }
      onError?.(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function renderGrid() {
    const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
    const lead = (new Date(view.year, view.month, 1).getDay() + 6) % 7; // Monday-first
    const cells = [...Array(lead).fill(null)];
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);

    return cells.map((day, idx) => {
      if (!day) return <div key={`e-${idx}`} className="aspect-square" />;
      const iso = toISO(view.year, view.month, day);
      const past = iso < today;
      const isExisting = existing.has(iso);
      const isSelected = selected.includes(iso);
      const isToday = iso === today;
      return (
        <button
          type="button"
          key={iso}
          onClick={(e) => clickDay(iso, e.shiftKey)}
          disabled={past || isExisting}
          title={isExisting ? "Already a day off" : undefined}
          className={[
            "aspect-square flex items-center justify-center text-[11px] font-bold transition-all rounded-lg",
            isExisting
              ? "bg-slate-100 text-slate-500 cursor-not-allowed"
              : past
                ? "text-slate-300 cursor-not-allowed"
                : isSelected
                  ? "bg-blue-600 text-white shadow-sm cursor-pointer"
                  : "text-slate-700 hover:bg-blue-50 hover:text-blue-600 cursor-pointer",
            isToday && !isSelected ? "ring-2 ring-blue-400 font-black" : "",
          ].join(" ")}
        >
          {day}
        </button>
      );
    });
  }

  const hasSelection = selected.length > 0;

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Add days off"
        className={[
          // 24px tall, same as the name line and counter badges in the row
          "h-6 w-6 flex items-center justify-center border rounded-lg transition-all cursor-pointer",
          isOpen
            ? "bg-blue-600 text-white border-blue-600 shadow-lg"
            : hasSelection
              ? "bg-blue-50 text-blue-600 border-blue-200 hover:border-blue-300"
              : "border-dashed border-slate-200 text-slate-500 hover:border-blue-300",
        ].join(" ")}
      >
        <CalendarDays size={14} />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 z-[200] bg-white border border-slate-200 shadow-2xl rounded-2xl w-72 overflow-hidden">
          {/* Month navigation */}
          <div className="flex items-center justify-between px-4 pt-3 pb-1">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Previous month"
              className="p-1 hover:bg-slate-50 rounded-lg text-slate-500 hover:text-blue-600 cursor-pointer transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="text-[12px] font-black uppercase tracking-tight text-slate-700">
              {MONTHS_EN[view.month]} {view.year}
            </div>
            <button
              type="button"
              onClick={() => navigate(1)}
              aria-label="Next month"
              className="p-1 hover:bg-slate-50 rounded-lg text-slate-500 hover:text-blue-600 cursor-pointer transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Day grid */}
          <div className="px-3 pt-1 pb-2">
            <div className="grid grid-cols-7 gap-0.5 mb-1">
              {WEEKDAYS.map((d) => (
                <div key={d} className="aspect-square flex items-center justify-center text-[11px] font-black text-slate-500">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5">{renderGrid()}</div>
          </div>

          {/* Legend */}
          <div className="px-4 pb-2 flex items-center gap-3 text-[11px] font-bold text-slate-500">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-slate-100 border border-slate-200" /> Day off
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-blue-600" /> Selected
            </span>
            <span className="ml-auto">Shift+click: range</span>
          </div>

          {/* Footer */}
          <div className="border-t border-slate-100 px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`text-[11px] font-bold truncate ${hasSelection ? "text-blue-600" : "text-slate-500"}`}>
                {hasSelection
                  ? `${selected.length} date${selected.length !== 1 ? "s" : ""} selected`
                  : "Click dates to select"}
              </span>
              {hasSelection && (
                <button
                  type="button"
                  onClick={clear}
                  className="text-[11px] font-black uppercase text-slate-500 hover:text-red-500 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={save}
              disabled={!hasSelection || isSubmitting}
              className={[
                "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex-shrink-0",
                hasSelection && !isSubmitting
                  ? "bg-slate-900 text-white hover:bg-black shadow-sm cursor-pointer"
                  : "bg-slate-100 text-slate-300 cursor-not-allowed",
              ].join(" ")}
            >
              {isSubmitting ? <span className="animate-pulse">Saving…</span> : <><Check size={11} /> Save</>}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
