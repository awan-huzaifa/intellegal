"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

export type SearchHit = {
  id: string;
  href: string;
  title: string;
  subtitle?: string;
  badge?: { text: string; muted?: boolean } | null;
  thumb?: string | null;
};

/**
 * Google-style search box: results drop down as you type; pick one to open it.
 * Enter with nothing highlighted goes to `${resultsPath}?q=...` (the full list of matches).
 */
export function LiveSearch({ search, resultsPath, placeholder, noun, defaultValue = "", big = false }: {
  search: (q: string) => Promise<SearchHit[]>;
  resultsPath: string;
  placeholder: string;
  noun: string; // e.g. "trademarks", for "No trademarks match …"
  defaultValue?: string;
  big?: boolean;
}) {
  const router = useRouter();
  const listId = useId();
  const [text, setText] = useState(defaultValue);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const q = text.trim();
    if (!q) { setHits([]); setLoading(false); return; }
    const mine = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      const res = await search(q).catch(() => []);
      if (mine === seq.current) { setHits(res); setActive(-1); setLoading(false); } // ignore stale replies
    }, 200);
    return () => clearTimeout(t);
  }, [text, search]);

  function go(hit: SearchHit) {
    setOpen(false);
    router.push(hit.href);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (active >= 0 && hits[active]) return go(hits[active]);
    const q = text.trim();
    if (q) router.push(`${resultsPath}?q=${encodeURIComponent(q)}`);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" && hits.length) { e.preventDefault(); setOpen(true); setActive((i) => (i + 1) % hits.length); }
    else if (e.key === "ArrowUp" && hits.length) { e.preventDefault(); setActive((i) => (i <= 0 ? hits.length - 1 : i - 1)); }
    else if (e.key === "Escape") setOpen(false);
  }

  const show = open && text.trim().length > 0;

  return (
    <form onSubmit={submit} role="search" className="relative w-full">
      <div className={`flex items-center gap-3 border border-line bg-white shadow-sm transition focus-within:border-accent focus-within:shadow-md ${
        big ? "rounded-full px-5 py-3.5" : "rounded-full px-4 py-2"} ${show ? "rounded-b-none rounded-t-3xl" : ""}`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5 shrink-0 text-mute" aria-hidden>
          <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
        </svg>
        <input value={text} autoFocus={big} autoComplete="off" spellCheck={false} placeholder={placeholder}
          role="combobox" aria-expanded={show} aria-controls={listId} aria-autocomplete="list"
          onChange={(e) => { setText(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKeyDown}
          className={`w-full bg-transparent text-ink placeholder:text-mute focus:outline-none ${big ? "text-base" : "text-sm"}`} />
        {text && (
          <button type="button" aria-label="Clear" onMouseDown={(e) => e.preventDefault()}
            onClick={() => { setText(""); setHits([]); }} className="text-mute hover:text-ink">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        )}
      </div>

      {show && (
        <div id={listId} role="listbox"
          className="absolute left-0 right-0 z-20 overflow-hidden rounded-b-3xl border border-t-0 border-line bg-white pb-2 shadow-md">
          <div className="mx-5 border-t border-line" />
          {hits.map((h, i) => (
            <div key={h.id} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); go(h); }} onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-3 px-5 py-2.5 ${i === active ? "bg-accent-50" : ""}`}>
              {h.thumb ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage
                <img src={h.thumb} alt="" className="h-9 w-9 shrink-0 rounded border border-line bg-white object-contain" />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-stone text-xs font-semibold text-mute">
                  {(h.title || "?").charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{h.title || "—"}</p>
                {h.subtitle && <p className="truncate text-xs text-mute">{h.subtitle}</p>}
              </div>
              {h.badge && (
                <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${h.badge.muted ? "bg-stone text-mute" : "bg-success/10 text-success"}`}>
                  {h.badge.text}
                </span>
              )}
            </div>
          ))}
          {!loading && hits.length === 0 && <p className="px-5 py-3 text-sm text-mute">No {noun} match “{text.trim()}”.</p>}
          {loading && hits.length === 0 && <p className="px-5 py-3 text-sm text-mute">Searching…</p>}
          {hits.length > 0 && (
            <button type="submit" onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(-1)}
              className="mt-1 w-full px-5 py-2 text-left text-xs font-medium text-accent hover:underline">
              See all results for “{text.trim()}” →
            </button>
          )}
        </div>
      )}
    </form>
  );
}
