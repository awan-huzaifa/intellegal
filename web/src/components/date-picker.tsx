"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Brand-styled date field. Type a date (dd-mm-yyyy, dd/mm/yyyy or dd.mm.yyyy) or pick one from the calendar.
 * Submits as ISO yyyy-mm-dd under `name`. Unparseable text is submitted as-is so the server rejects it
 * instead of silently saving an empty date.
 */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

type YMD = { y: number; m: number; d: number }; // m = 0..11

const pad = (n: number) => String(n).padStart(2, "0");
const toIso = ({ y, m, d }: YMD) => `${y}-${pad(m + 1)}-${pad(d)}`;
const toDisplay = ({ y, m, d }: YMD) => `${pad(d)}-${pad(m + 1)}-${y}`;
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
const same = (a: YMD | null, b: YMD) => !!a && a.y === b.y && a.m === b.m && a.d === b.d;

function valid(y: number, m: number, d: number): YMD | null {
  return y >= 1900 && y <= 2200 && m >= 0 && m <= 11 && d >= 1 && d <= daysIn(y, m) ? { y, m, d } : null;
}

function parseIso(s: string | null | undefined): YMD | null {
  const r = s?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return r ? valid(+r[1], +r[2] - 1, +r[3]) : null;
}

function parseTyped(s: string): YMD | null {
  const t = s.trim();
  const iso = parseIso(t);
  if (iso) return iso;
  const r = t.match(/^(\d{1,2})[-/.\s](\d{1,2})[-/.\s](\d{2}|\d{4})$/);
  if (!r) return null;
  let y = +r[3];
  if (r[3].length === 2) y += y > 50 ? 1900 : 2000;
  return valid(y, +r[2] - 1, +r[1]);
}

function today(): YMD {
  const n = new Date();
  return { y: n.getFullYear(), m: n.getMonth(), d: n.getDate() };
}

export function DatePicker({ id, name, defaultValue, className = "", onChange }: {
  id?: string;
  name: string;
  defaultValue?: string | null;
  className?: string;
  /** Called with the value that will be submitted (YYYY-MM-DD, raw text if invalid, or ""). */
  onChange?: (value: string) => void;
}) {
  const initial = parseIso(defaultValue);
  const [value, setValue] = useState<YMD | null>(initial);
  const [text, setText] = useState(initial ? toDisplay(initial) : "");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => initial ?? today());
  const root = useRef<HTMLDivElement>(null);
  const autoId = useId();
  const inputId = id ?? autoId;

  const typed = text.trim();
  const invalid = typed !== "" && !parseTyped(typed);
  const submitted = invalid ? typed : value ? toIso(value) : "";

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => { onChangeRef.current?.(submitted); }, [submitted]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  function choose(v: YMD | null) {
    setValue(v);
    setText(v ? toDisplay(v) : "");
    if (v) setView(v);
    setOpen(false);
  }

  function commitText() {
    if (!typed) return choose(null);
    const p = parseTyped(typed);
    if (p) { setValue(p); setText(toDisplay(p)); setView(p); }
  }

  function shiftMonth(delta: number) {
    setView((v) => {
      const d = new Date(v.y, v.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth(), d: 1 };
    });
  }

  // Grid starts on Monday.
  const lead = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
  const cells: (YMD | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysIn(view.y, view.m) }, (_, i) => ({ y: view.y, m: view.m, d: i + 1 })),
  ];
  const now = today();
  const years = Array.from({ length: now.y + 15 - 1950 + 1 }, (_, i) => now.y + 15 - i);

  return (
    <div ref={root} className={`relative ${className}`}>
      <input type="hidden" name={name} value={submitted} />
      <div className={`flex items-center rounded-md border bg-white transition focus-within:border-accent ${
        invalid ? "border-danger" : "border-line"}`}>
        <input id={inputId} value={text} placeholder="dd-mm-yyyy" autoComplete="off" inputMode="numeric"
          onChange={(e) => setText(e.target.value)}
          onBlur={commitText}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitText(); } }}
          className="w-full min-w-0 bg-transparent px-3 py-2 text-sm text-ink placeholder:text-mute/60 focus:outline-none" />
        <button type="button" aria-label="Open calendar" onClick={() => setOpen((o) => !o)}
          className={`mr-1 rounded p-1.5 transition ${open ? "bg-accent-50 text-accent" : "text-mute hover:bg-stone hover:text-accent"}`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
            <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
            <path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      {invalid && <p className="mt-0.5 text-[11px] text-danger">Use dd-mm-yyyy</p>}

      {open && (
        <div role="dialog" aria-label="Choose date"
          className="absolute left-0 top-full z-30 mt-1.5 w-72 rounded-lg border border-line bg-white p-3 shadow-xl">
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)}
              className="rounded p-1.5 text-graphite hover:bg-accent-50 hover:text-accent">‹</button>
            <select value={view.m} onChange={(e) => setView({ ...view, m: +e.target.value })} aria-label="Month"
              className="flex-1 cursor-pointer rounded bg-transparent px-1 py-1 font-serif text-base text-ink hover:bg-stone focus:outline-none">
              {MONTHS.map((mn, i) => <option key={mn} value={i}>{mn}</option>)}
            </select>
            <select value={view.y} onChange={(e) => setView({ ...view, y: +e.target.value })} aria-label="Year"
              className="cursor-pointer rounded bg-transparent px-1 py-1 font-serif text-base text-ink hover:bg-stone focus:outline-none">
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <button type="button" aria-label="Next month" onClick={() => shiftMonth(1)}
              className="rounded p-1.5 text-graphite hover:bg-accent-50 hover:text-accent">›</button>
          </div>

          <div className="mt-2 grid grid-cols-7 text-center text-[10px] font-medium uppercase tracking-wider text-mute">
            {DAYS.map((d) => <span key={d} className="py-1">{d}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {cells.map((c, i) => c ? (
              <button key={i} type="button" onClick={() => choose(c)}
                className={`h-8 rounded-md text-sm tabular-nums transition ${
                  same(value, c) ? "bg-accent font-semibold text-white"
                    : same(now, c) ? "font-semibold text-accent ring-1 ring-inset ring-accent-300 hover:bg-accent-50"
                    : "text-ink hover:bg-accent-50 hover:text-accent"}`}>
                {c.d}
              </button>
            ) : <span key={i} />)}
          </div>

          <div className="mt-2 flex justify-between border-t border-line pt-2 text-xs">
            <button type="button" onClick={() => choose(null)} className="rounded px-2 py-1 text-mute hover:bg-stone hover:text-ink">Clear</button>
            <button type="button" onClick={() => choose(now)} className="rounded px-2 py-1 font-medium text-accent hover:bg-accent-50">Today</button>
          </div>
        </div>
      )}
    </div>
  );
}
