"use client";

import { useEffect, useId, useMemo, useState } from "react";

export type ClientOption = { id: string; code: string; name: string };

const MAX = 8;

function rank(clients: ClientOption[], text: string): ClientOption[] {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const score = (c: ClientOption) => {
    const code = c.code.toLowerCase(), n = c.name.toLowerCase();
    if (code === q) return 0;
    if (code.startsWith(q)) return 1;
    if (n.startsWith(q)) return 2;
    if (n.split(/[^a-z0-9]+/).some((w) => w.startsWith(q))) return 3;
    return n.includes(q) ? 4 : 9;
  };
  return clients.map((c) => [score(c), c] as const).filter(([s]) => s < 9)
    .sort((a, b) => a[0] - b[0] || a[1].code.localeCompare(b[1].code)).slice(0, MAX).map(([, c]) => c);
}

/**
 * Pick the client a trademark belongs to. Submits the client's code under `name` (empty = not linked).
 * Calls onPick with the chosen client so the form can fill in the client name.
 */
export function ClientPicker({ name, clients: initial, defaultCode, onPick, reload, required }: {
  name: string;
  /** Block submitting the form until a client is picked. */
  required?: boolean;
  clients: ClientOption[];
  defaultCode?: string | null;
  onPick?: (client: ClientOption | null) => void;
  /** Fetch the latest client list, e.g. after a client was added in another tab. */
  reload?: () => Promise<ClientOption[]>;
}) {
  const listId = useId();
  const [clients, setClients] = useState(initial);

  // Coming back to this tab (e.g. after "Add a new client"): refresh the list so the new client can be picked.
  useEffect(() => {
    if (!reload) return;
    const onFocus = () => { reload().then(setClients).catch(() => {}); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);

  const byCode = useMemo(() => new Map(clients.map((c) => [c.code, c])), [clients]);
  const [code, setCode] = useState(defaultCode ?? "");
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = useMemo(() => rank(clients, text), [clients, text]);
  const picked = code ? byCode.get(code) : undefined;

  function pick(c: ClientOption | null) {
    setCode(c?.code ?? "");
    setText("");
    setOpen(false);
    setActive(-1);
    onPick?.(c);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && matches.length) { e.preventDefault(); setOpen(true); setActive((i) => (i + 1) % matches.length); }
    else if (e.key === "ArrowUp" && matches.length) { e.preventDefault(); setActive((i) => (i <= 0 ? matches.length - 1 : i - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (matches[active >= 0 ? active : 0]) pick(matches[active >= 0 ? active : 0]); }
    else if (e.key === "Escape") setOpen(false);
  }

  return (
    <div>
      <input type="hidden" name={name} value={code} />
      {code ? (
        <div className="flex min-h-[38px] items-center gap-2 rounded-md border border-line bg-paper px-3 py-1.5 text-sm">
          {picked ? (
            <a href={`/clients/${picked.id}`} target="_blank" rel="noreferrer" title={`Open ${picked.name} in a new tab`}
              className="rounded bg-accent px-1.5 py-0.5 text-xs font-semibold tabular-nums text-white transition hover:bg-accent-700">
              {code} ↗
            </a>
          ) : (
            <span className="rounded bg-accent px-1.5 py-0.5 text-xs font-semibold tabular-nums text-white">{code}</span>
          )}
          {/* The name isn't repeated here: the form shows it in the Client box. Hover the code to see it. */}
          <span className="min-w-0 flex-1 truncate text-xs text-danger">{picked ? "" : "Not found in the client list"}</span>
          <button type="button" onClick={() => pick(null)} className="text-xs font-medium text-mute hover:text-danger">
            Change
          </button>
        </div>
      ) : (
        <div className="relative">
          <input value={text} autoComplete="off" spellCheck={false} placeholder="Type a client code or name…"
            // Shown only while no client is picked, so when required it always blocks submitting, even with text typed.
            required={required}
            ref={(el) => el?.setCustomValidity(required ? "Pick the client from the list (type a code or name)." : "")}
            role="combobox" aria-expanded={open && matches.length > 0} aria-controls={listId} aria-autocomplete="list"
            onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1); }}
            onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKeyDown}
            className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none" />
          {open && text.trim() && (
            <ul id={listId} role="listbox"
              className="absolute left-0 right-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-line bg-white py-1 shadow-lg">
              {matches.map((c, i) => (
                <li key={c.code} role="option" aria-selected={i === active}
                  onMouseDown={(e) => { e.preventDefault(); pick(c); }} onMouseEnter={() => setActive(i)}
                  className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${i === active ? "bg-accent-50" : ""}`}>
                  <span className="w-12 shrink-0 font-semibold tabular-nums text-accent">{c.code}</span>
                  <span className="truncate text-graphite">{c.name}</span>
                </li>
              ))}
              {matches.length === 0 && (
                <li className="px-3 py-2 text-sm text-mute">
                  No client matches.{" "}
                  <a href="/clients/new" target="_blank" rel="noreferrer" onMouseDown={(e) => e.preventDefault()}
                    className="font-medium text-accent hover:underline">Add a new client ↗</a>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
