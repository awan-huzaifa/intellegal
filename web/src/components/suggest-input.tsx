"use client";

import { useId, useMemo, useState } from "react";

const MAX = 8;

/** Rank: name starts with the text, then a word starts with it, then it appears anywhere. */
function rank(options: string[], text: string): string[] {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const starts: string[] = [], wordStarts: string[] = [], contains: string[] = [];
  for (const o of options) {
    const l = o.toLowerCase();
    if (l === q) continue; // already typed in full
    if (l.startsWith(q)) starts.push(o);
    else if (l.split(/[^a-z0-9]+/).some((w) => w.startsWith(q))) wordStarts.push(o);
    else if (l.includes(q)) contains.push(o);
  }
  return [...starts, ...wordStarts, ...contains].slice(0, MAX);
}

function Highlight({ text, query }: { text: string; query: string }) {
  const i = text.toLowerCase().indexOf(query.trim().toLowerCase());
  if (i < 0 || !query.trim()) return <>{text}</>;
  const n = query.trim().length;
  return (
    <>
      {text.slice(0, i)}
      <span className="font-semibold text-accent">{text.slice(i, i + n)}</span>
      {text.slice(i + n)}
    </>
  );
}

/** Text input that suggests matching values from a list as the user types. Free text is still allowed. */
export function SuggestInput({ name, options, defaultValue, value: controlled, onValueChange, required, className = "" }: {
  name: string;
  options: string[];
  defaultValue?: string | null;
  /** Optional: control the value from outside (with onValueChange). */
  value?: string;
  onValueChange?: (v: string) => void;
  required?: boolean;
  className?: string;
}) {
  const listId = useId();
  const [own, setOwn] = useState(defaultValue ?? "");
  const value = controlled ?? own;
  const setValue = (v: string) => { setOwn(v); onValueChange?.(v); };
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = useMemo(() => rank(options, value), [options, value]);
  const show = open && matches.length > 0;

  function pick(v: string) {
    setValue(v);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!show) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % matches.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? matches.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault(); // pick instead of submitting the form
      pick(matches[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className={`relative ${className}`}>
      <input name={name} value={value} required={required} autoComplete="off"
        role="combobox" aria-expanded={show} aria-controls={listId} aria-autocomplete="list"
        onChange={(e) => { setValue(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none" />
      {show && (
        <ul id={listId} role="listbox"
          className="absolute left-0 right-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-line bg-white py-1 shadow-lg">
          {matches.map((m, i) => (
            <li key={m} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(m); }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 text-sm ${i === active ? "bg-accent-50 text-ink" : "text-graphite"}`}>
              <Highlight text={m} query={value} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
