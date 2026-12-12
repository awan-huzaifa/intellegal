"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { SuggestInput } from "@/components/suggest-input";
import { saveClient, type ClientFormState } from "./actions";

export type ClientRecord = {
  id?: string;
  code?: string | null;
  name?: string | null;
  nationality?: string | null;
  address?: string | null;
};

const input =
  "w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none";

/**
 * New clients: the code fills in by itself with the next free code for the name's first letter
 * (e.g. a name starting with "B" gets B016), until the user types their own code.
 */
export function ClientForm({ record = {}, nextCodes = {}, nationalities = [] }: {
  record?: ClientRecord;
  nextCodes?: Record<string, string>;
  nationalities?: string[];
}) {
  const [state, action, saving] = useActionState<ClientFormState, FormData>(saveClient, {});
  const isNew = !record.id;
  const [name, setName] = useState(record.name ?? "");
  const [code, setCode] = useState(record.code ?? "");
  const [codeTouched, setCodeTouched] = useState(!isNew);

  const letter = name.trim().charAt(0).toUpperCase();
  const suggested = /[A-Z]/.test(letter) ? nextCodes[letter] : undefined;
  const shownCode = codeTouched ? code : (suggested ?? "");

  return (
    <form action={action} autoComplete="off" className="space-y-5">
      {record.id && <input type="hidden" name="id" value={record.id} />}

      <section className="rounded-lg border border-line bg-white">
        <h2 className="border-b border-line px-4 py-3 font-serif text-lg text-ink">Client</h2>
        <div className="grid gap-4 p-4 sm:grid-cols-3">
          <label className="block sm:col-span-2">
            <span className="text-xs font-medium text-graphite">Name<span className="text-accent"> *</span></span>
            <input name="name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off"
              className={`${input} mt-1`} />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-graphite">Code<span className="text-accent"> *</span></span>
            <input name="code" value={shownCode} required autoComplete="off"
              onChange={(e) => { setCodeTouched(true); setCode(e.target.value.toUpperCase()); }}
              className={`${input} mt-1 uppercase tabular-nums`} />
            <span className="mt-0.5 block text-[11px] text-mute">
              {isNew && !codeTouched
                ? suggested ? `Next free code for “${letter}”.` : "Fills in from the name's first letter."
                : isNew && suggested && code !== suggested
                  ? <>Next free for “{letter}”: <button type="button" onClick={() => setCode(suggested)}
                      className="font-medium text-accent hover:underline">{suggested}</button></>
                  : "Must be unique, e.g. B016."}
            </span>
          </label>
          <div>
            <span className="text-xs font-medium text-graphite">Nationality</span>
            <SuggestInput name="nationality" options={nationalities} defaultValue={record.nationality} className="mt-1" />
          </div>
          <label className="block sm:col-span-3">
            <span className="text-xs font-medium text-graphite">Address</span>
            <textarea name="address" defaultValue={record.address ?? ""} rows={3} className={`${input} mt-1 resize-y`} />
          </label>
        </div>
      </section>

      {state.error && <p className="rounded-md bg-accent-50 px-3 py-2 text-sm text-danger">{state.error}</p>}

      <div className="flex items-center justify-end gap-3">
        <Link href="/clients" className="rounded-md px-4 py-2 text-sm font-medium text-graphite hover:bg-stone">Cancel</Link>
        <button disabled={saving}
          className="rounded-md bg-accent px-5 py-2 text-sm font-medium text-white transition hover:bg-accent-700 disabled:opacity-50">
          {saving ? "Saving…" : isNew ? "Add client" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
