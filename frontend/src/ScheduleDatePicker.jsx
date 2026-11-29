import { CalendarDays, Check, ChevronLeft, ChevronRight, Settings2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

// Monday-first week; weekdays are ISO numbers (1 = Monday ... 7 = Sunday),
// the same convention the backend uses for the default duty days.
const WEEKDAYS = [
  { iso: 1, short: "Mo" },
  { iso: 2, short: "Tu" },
  { iso: 3, short: "We" },
  { iso: 4, short: "Th" },
  { iso: 5, short: "Fr" },
  { iso: 6, short: "Sa" },
  { iso: 7, short: "Su" },
];
const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WORKDAYS = [1, 2, 3, 4, 5];
const FALLBACK_DUTY_WEEKDAYS = [3, 5];

const pad = (n) => String(n).padStart(2, "0");
const toISO = (year, month, day) => `${year}-${pad(month + 1)}-${pad(day)}`;
const localTodayISO = () => {
  const d = new Date();
  return toISO(d.getFullYear(), d.getMonth(), d.getDate());
};
const isoWeekday = (year, month, day) => ((new Date(year, month, day).getDay() + 6) % 7) + 1;
const parseYM = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return { year: y, month: m - 1 };
};
const weekdayLabel = (days) =>
  days.map((iso) => WEEKDAYS.find((w) => w.iso === iso)?.short).join(" · ");

// Picks the dates to generate duties for.
// selectedDates — sorted 'YYYY-MM-DD' list (always within one month)
// currentMonth  — 'YYYY-MM' the schedule shows; the calendar opens there
// api           — axios instance: planned days and team default duty days
export function ScheduleDatePicker({ selectedDates, onChange, currentMonth, api }) {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState(() =>
    parseYM(selectedDates[0]?.slice(0, 7) || currentMonth || localTodayISO().slice(0, 7)),
  );
  const [planned, setPlanned] = useState(new Set());
  const [dutyWeekdays, setDutyWeekdays] = useState(FALLBACK_DUTY_WEEKDAYS);
  const [editingDays, setEditingDays] = useState(null); // draft weekdays while editing
  const [settingsError, setSettingsError] = useState(null);
  const anchorRef = useRef(null); // last clicked date, start of a Shift+click range
  const wrapperRef = useRef(null);

  const today = localTodayISO();
  const selectionMonth = selectedDates[0]?.slice(0, 7) ?? null;
  const viewYM = `${view.year}-${pad(view.month + 1)}`;
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();

  useEffect(() => {
    function handler(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setIsOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    api
      .get("/settings/")
      .then((res) => setDutyWeekdays(res.data.duty_weekdays))
      .catch(() => {}); // keep the fallback
  }, [api]);

  // Days that already have someone on duty, for the month on screen.
  const loadPlanned = useCallback(async () => {
    const start = `${viewYM}-01`;
    const end = `${viewYM}-${pad(daysInMonth)}`;
    try {
      const res = await api.get("/duties/list_assignments/", {
        params: { start_date: start, end_date: end },
      });
      const items = res.data?.data || [];
      setPlanned(new Set(items.filter((i) => i.users.length > 0).map((i) => i.date)));
    } catch {
      setPlanned(new Set());
    }
  }, [api, viewYM, daysInMonth]);

  useEffect(() => {
    if (isOpen) loadPlanned();
  }, [isOpen, loadPlanned]);

  function open() {
    setView(parseYM(selectionMonth || currentMonth || today.slice(0, 7)));
    setEditingDays(null);
    setIsOpen((v) => !v);
  }

  function navigate(delta) {
    const d = new Date(view.year, view.month + delta, 1);
    setView({ year: d.getFullYear(), month: d.getMonth() });
  }

  const isPast = (iso) => iso < today;

  function clickDay(day, shiftKey) {
    const iso = toISO(view.year, view.month, day);
    if (isPast(iso)) return;
    // A click in another month starts a fresh selection there.
    if (selectionMonth && selectionMonth !== viewYM) {
      anchorRef.current = iso;
      onChange([iso]);
      return;
    }
    const anchor = anchorRef.current;
    if (shiftKey && anchor && anchor.slice(0, 7) === viewYM) {
      const [from, to] = anchor < iso ? [anchor, iso] : [iso, anchor];
      const range = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const cur = toISO(view.year, view.month, d);
        if (cur >= from && cur <= to && !isPast(cur)) range.push(cur);
      }
      onChange(Array.from(new Set([...selectedDates, ...range])).sort());
    } else {
      onChange(
        selectedDates.includes(iso)
          ? selectedDates.filter((d) => d !== iso)
          : [...selectedDates, iso].sort(),
      );
    }
    anchorRef.current = iso;
  }

  // Quick picks: the given weekdays of the month on screen that are still
  // free — not in the past and with nobody on duty yet.
  function selectWeekdays(weekdays) {
    const dates = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toISO(view.year, view.month, d);
      if (weekdays.includes(isoWeekday(view.year, view.month, d)) && !isPast(iso) && !planned.has(iso)) {
        dates.push(iso);
      }
    }
    anchorRef.current = null;
    onChange(dates);
  }

  async function saveDutyWeekdays() {
    try {
      const res = await api.put("/settings/", { duty_weekdays: editingDays });
      setDutyWeekdays(res.data.duty_weekdays);
      setEditingDays(null);
      setSettingsError(null);
    } catch {
      setSettingsError("Could not save default days");
    }
  }

  function renderGrid() {
    const lead = isoWeekday(view.year, view.month, 1) - 1;
    const cells = [...Array(lead).fill(null)];
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);

    return cells.map((day, idx) => {
      if (!day) return <div key={`e-${idx}`} className="aspect-square" />;
      const iso = toISO(view.year, view.month, day);
      const past = isPast(iso);
      const selected = selectedDates.includes(iso);
      const isPlanned = planned.has(iso);
      const isToday = iso === today;
      return (
        <button
          type="button"
          key={iso}
          onClick={(e) => clickDay(day, e.shiftKey)}
          disabled={past}
          title={isPlanned ? "Already planned" : undefined}
          className={[
            "aspect-square flex items-center justify-center text-[11px] font-bold transition-all rounded-lg",
            past
              ? "text-slate-300 cursor-not-allowed"
              : selected
                ? "bg-blue-600 text-white shadow-sm cursor-pointer"
                : isPlanned
                  ? "bg-slate-100 text-slate-500 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                  : "text-slate-700 hover:bg-blue-50 hover:text-blue-600 cursor-pointer",
            isToday && !selected ? "ring-2 ring-blue-400 font-black" : "",
          ].join(" ")}
        >
          {day}
        </button>
      );
    });
  }

  const hasSelection = selectedDates.length > 0;
  const triggerLabel = hasSelection
    ? `${selectedDates.length} day${selectedDates.length !== 1 ? "s" : ""} · ${MONTHS_SHORT[parseYM(selectionMonth).month]} ${parseYM(selectionMonth).year}`
    : "Select dates…";
  const chip =
    "px-2.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer";

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={open}
        className={[
          "flex justify-between items-center bg-slate-50 border px-3 py-2 text-[11px] rounded-2xl font-black transition-all hover:bg-slate-100 gap-3 cursor-pointer min-w-[160px]",
          isOpen ? "border-blue-400 bg-blue-50" : hasSelection ? "border-blue-200" : "border-slate-100",
        ].join(" ")}
      >
        <span className={hasSelection ? "text-blue-600" : "text-slate-500"}>{triggerLabel}</span>
        <CalendarDays size={14} className={hasSelection ? "text-blue-500" : "text-slate-500"} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 z-[150] bg-white border border-slate-200 shadow-2xl rounded-2xl w-72 overflow-hidden">
          {/* Month navigation — the title is just a label */}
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

          {/* Quick picks for the month on screen */}
          <div className="px-3 pt-1 pb-2 flex items-center gap-1.5 flex-wrap">
            <div className="flex items-center rounded-lg bg-blue-50">
              <button
                type="button"
                onClick={() => selectWeekdays(dutyWeekdays)}
                title="Free default duty days of this month"
                className={`${chip} text-blue-700 hover:bg-blue-100`}
              >
                {weekdayLabel(dutyWeekdays)}
              </button>
              <button
                type="button"
                onClick={() => setEditingDays(editingDays ? null : dutyWeekdays)}
                aria-label="Change default duty days"
                title="Change default duty days"
                className="pr-2 pl-0.5 py-1.5 text-blue-400 hover:text-blue-700 cursor-pointer"
              >
                <Settings2 size={12} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => selectWeekdays(WORKDAYS)}
              title="Free weekdays of this month"
              className={`${chip} bg-slate-50 text-slate-600 hover:bg-slate-100`}
            >
              Weekdays
            </button>
            <button
              type="button"
              onClick={() => {
                anchorRef.current = null;
                onChange([]);
              }}
              disabled={!hasSelection}
              className={`${chip} text-slate-500 hover:text-red-500 disabled:opacity-40 disabled:cursor-default`}
            >
              Clear
            </button>
          </div>

          {/* Default duty days editor (team-wide setting) */}
          {editingDays && (
            <div className="mx-3 mb-2 p-2 rounded-xl bg-slate-50 border border-slate-100">
              <div className="text-[11px] font-black uppercase text-slate-500 mb-1.5">
                Default duty days · for the whole team
              </div>
              <div className="flex gap-1 mb-2">
                {WEEKDAYS.map((w) => {
                  const on = editingDays.includes(w.iso);
                  return (
                    <button
                      type="button"
                      key={w.iso}
                      onClick={() =>
                        setEditingDays(
                          on ? editingDays.filter((d) => d !== w.iso) : [...editingDays, w.iso].sort(),
                        )
                      }
                      className={`flex-1 py-1 rounded-md text-[11px] font-black cursor-pointer ${
                        on ? "bg-blue-600 text-white" : "bg-white text-slate-500 hover:text-blue-600"
                      }`}
                    >
                      {w.short}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-end gap-2">
                {settingsError && <span className="text-[11px] font-bold text-red-500 mr-auto">{settingsError}</span>}
                <button
                  type="button"
                  onClick={() => setEditingDays(null)}
                  className="text-[11px] font-black uppercase text-slate-500 hover:text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveDutyWeekdays}
                  disabled={editingDays.length === 0}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-black uppercase bg-slate-900 text-white hover:bg-black disabled:opacity-30 cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          )}

          {/* Day grid */}
          <div className="px-3 pb-2">
            <div className="grid grid-cols-7 gap-0.5 mb-1">
              {WEEKDAYS.map((w) => (
                <div
                  key={w.iso}
                  className={`aspect-square flex items-center justify-center text-[11px] font-black ${
                    dutyWeekdays.includes(w.iso) ? "text-blue-500" : "text-slate-500"
                  }`}
                >
                  {w.short}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5">{renderGrid()}</div>
          </div>

          {/* Legend + footer */}
          <div className="px-4 pb-2 flex items-center gap-3 text-[11px] font-bold text-slate-500">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-slate-100 border border-slate-200" /> Planned
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-blue-600" /> Selected
            </span>
            <span className="ml-auto">Shift+click: range</span>
          </div>
          <div className="border-t border-slate-100 px-3 py-2.5 flex items-center justify-between gap-2">
            <span className={`text-[11px] font-bold ${hasSelection ? "text-blue-600" : "text-slate-500"}`}>
              {hasSelection
                ? `${selectedDates.length} date${selectedDates.length !== 1 ? "s" : ""} selected`
                : "No dates selected"}
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider bg-slate-900 text-white hover:bg-black shadow-sm cursor-pointer transition-all flex-shrink-0"
            >
              <Check size={11} /> Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
