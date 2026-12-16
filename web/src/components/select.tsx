"use client";

import { useEffect, useId, useRef, useState } from "react";

export type SelectOption = { value: string; label: string; /** Options in a row with the same group share a heading. */ group?: string };

const FIELD = "w-full rounded-md border bg-white px-3 py-2 text-sm focus:border-accent";
const BARE = "rounded bg-transparent px-1 py-1 font-serif text-base hover:bg-stone focus-visible:ring-1 focus-visible:ring-accent";

/**
 * Dropdown in the app's colours (a browser's own <select> list can't be restyled).
 * Use `name` to submit the value with a form, or `value` + `onChange` to control it.
 * Keyboard: arrows, Home/End, Enter, Esc, or type the start of an option.
 * Don't wrap it in a <label>: clicks inside a label are passed on to the button.
 */
export function Select({ options, name, defaultValue = "", value: controlled, onChange, required, label, bare, className = "" }: {
  options: SelectOption[];
  name?: string;
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  required?: boolean;
  /** Read out by screen readers. */
  label: string;
  /** Plain text look (used in the calendar's heading) instead of a form box. */
  bare?: boolean;
  className?: string;
}) {
  const [own, setOwn] = useState(defaultValue);
  const value = controlled ?? own;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const id = useId();
  const selected = options.findIndex((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // Keep the highlighted option in view, scrolling only the list (not the page).
  useEffect(() => {
    const ul = list.current;
    const el = open && ul?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (!ul || !el) return;
    if (el.offsetTop < ul.scrollTop) ul.scrollTop = el.offsetTop;
    else if (el.offsetTop + el.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = el.offsetTop + el.offsetHeight - ul.clientHeight;
  }, [open, active]);

  function show() { setActive(Math.max(selected, 0)); setOpen(true); }

  function pick(i: number) {
    const o = options[i];
    if (!o) return;
    setOwn(o.value);
    onChange?.(o.value);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const last = options.length - 1;
    if (e.key === "Tab") return setOpen(false);
    if (e.key === "Escape") { if (open) { e.preventDefault(); setOpen(false); } return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return show();
      return setActive((i) => Math.min(last, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1))));
    }
    if (open && (e.key === "Home" || e.key === "End")) { e.preventDefault(); return setActive(e.key === "Home" ? 0 : last); }
    const typing = Date.now() - typed.current.at < 800;
    if (e.key === "Enter" || (e.key === " " && !typing)) {
      e.preventDefault();
      return open ? pick(active) : show();
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      typed.current = { text: (typing ? typed.current.text : "") + e.key.toLowerCase(), at: Date.now() };
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (!open) setOpen(true);
      setActive(hit >= 0 ? hit : open ? active : Math.max(selected, 0));
    }
  }

  return (
    <div ref={root} className={`relative ${className}`}>
      <button type="button" role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`}
        aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKeyDown}
        className={`flex cursor-pointer items-center justify-between gap-2 text-left text-ink transition focus:outline-none ${
          bare ? `w-full ${BARE}` : FIELD} ${bare ? "" : open ? "border-accent" : "border-line"}`}>
        <span className="truncate">{options[selected]?.label ?? (value || "—")}</span>
        <svg viewBox="0 0 12 12" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.6}
          className={`h-3 w-3 shrink-0 transition ${open ? "rotate-180 text-accent" : "text-mute"}`}>
          <path d="M2.5 4.5 6 8l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* Carries the value in the form. Invisible rather than hidden, so "required" still works. */}
      {name && (
        <input name={name} value={value} onChange={() => {}} required={required} tabIndex={-1} aria-hidden autoComplete="off"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full opacity-0" />
      )}

      {open && (
        <ul ref={list} id={`${id}-list`} role="listbox" aria-label={label}
          className="absolute left-0 top-full z-40 mt-1 max-h-64 min-w-full overflow-y-auto rounded-md border border-line bg-white py-1 shadow-lg">
          {options.map((o, i) => (
            <li key={o.value} role="presentation">
              {o.group && o.group !== options[i - 1]?.group && (
                <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-accent">{o.group}</p>
              )}
              <div id={`${id}-${i}`} data-index={i} role="option" aria-selected={i === selected}
                onMouseDown={(e) => e.preventDefault()} onClick={() => pick(i)} onMouseMove={() => setActive(i)}
                className={`cursor-pointer whitespace-nowrap py-1.5 pr-3 text-sm ${o.group ? "pl-6" : "pl-3"} ${
                  i === selected ? `font-medium text-white ${i === active ? "bg-accent-700" : "bg-accent"}`
                    : i === active ? "bg-accent-50 text-accent" : "text-ink"}`}>
                {o.label}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
