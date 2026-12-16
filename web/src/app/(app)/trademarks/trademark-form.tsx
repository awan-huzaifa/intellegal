"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { DatePicker } from "@/components/date-picker";
import { DeviceUpload } from "@/components/device-upload";
import { SuggestInput } from "@/components/suggest-input";
import { getClientOptions } from "./client-options";
import { Select } from "@/components/select";
import { YearSelect } from "@/components/year-select";
import { STATUS_CHOICES, STATUSES } from "@/lib/trademark-status";
import { ClientPicker, type ClientOption } from "./client-picker";
import { saveTrademark, type TrademarkFormState } from "./actions";

export type TrademarkRecord = {
  id?: string;
  serial_no?: number | null;
  client?: string | null;
  client_code?: string | null;
  mark?: string | null;
  class?: number | null;
  application_no?: string | null;
  device?: string | null;
  device_title?: string | null;
  goods?: string | null;
  use_since?: number | null;
  status?: string | null;
  tmj_no?: string | null;
  remarks?: string | null;
  filing_date?: string | null;
  priority_date?: string | null;
  show_cause_date?: string | null;
  response_date?: string | null;
  pa_filed_date?: string | null;
  acceptance_date?: string | null;
  publication_date?: string | null;
  tm11_date?: string | null;
  registration_date?: string | null;
  renewed_upto?: string | null;
};

const input =
  "w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none";

function Field({ label, name, value, type = "text", required, hint, wide }: {
  label: string;
  name: keyof TrademarkRecord;
  value?: string | number | null;
  type?: string;
  required?: boolean;
  hint?: string;
  wide?: boolean;
}) {
  if (type === "date")
    return (
      <div className={wide ? "sm:col-span-2" : ""}>
        <label htmlFor={`f-${name}`} className="text-xs font-medium text-graphite">
          {label}{required && <span className="text-accent"> *</span>}
        </label>
        <DatePicker id={`f-${name}`} name={name} defaultValue={value == null ? null : String(value)} className="mt-1" />
        {hint && <span className="mt-0.5 block text-[11px] text-mute">{hint}</span>}
      </div>
    );
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="text-xs font-medium text-graphite">
        {label}{required && <span className="text-accent"> *</span>}
      </span>
      <input name={name} type={type} defaultValue={value ?? ""} required={required} autoComplete="off"
        className={`${input} mt-1`} />
      {hint && <span className="mt-0.5 block text-[11px] text-mute">{hint}</span>}
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-white">
      <h2 className="border-b border-line px-4 py-3 font-serif text-lg text-ink">{title}</h2>
      <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

export function TrademarkForm({ record = {}, deviceUrl, clientNames = [], clients = [], classGoods = {} }: {
  record?: TrademarkRecord;
  deviceUrl?: string | null;
  clientNames?: string[];
  /** Client list (code + name) for linking the trademark to a client. */
  clients?: ClientOption[];
  /** Goods text for each class (from the class_goods table), used to fill Goods when a class is entered. */
  classGoods?: Record<number, string>;
}) {
  const [state, action, saving] = useActionState<TrademarkFormState, FormData>(saveTrademark, {});
  const r = record;
  const [clientName, setClientName] = useState(r.client ?? "");

  // Class -> Goods auto-fill. Goods is only replaced while it is empty or still the text we filled in,
  // so goods someone typed or edited by hand are never overwritten.
  const [cls, setCls] = useState(r.class == null ? "" : String(r.class));
  const [goods, setGoods] = useState(r.goods ?? "");
  const goodsFor = (c: string) => (/^\d+$/.test(c.trim()) ? classGoods[+c.trim()] : undefined);
  const isAuto = (g: string) => !g.trim() || Object.values(classGoods).includes(g);
  const suggested = goodsFor(cls);

  function changeClass(next: string) {
    setCls(next);
    if (isAuto(goods)) setGoods(goodsFor(next) ?? "");
  }

  return (
    <form action={action} autoComplete="off" className="space-y-5">
      {r.id && <input type="hidden" name="id" value={r.id} />}

      <Section title="Mark">
        <div>
          <span className="text-xs font-medium text-graphite">Client code<span className="text-accent"> *</span></span>
          <div className="mt-1">
            <ClientPicker name="client_code" required clients={clients} defaultCode={r.client_code} reload={getClientOptions}
              onPick={(c) => { if (c) setClientName(c.name); }} />
          </div>
          <span className="mt-0.5 block text-[11px] text-mute">Links this trademark to a client in Clients.</span>
        </div>
        <div className="sm:col-span-2">
          <span className="text-xs font-medium text-graphite">Client<span className="text-accent"> *</span></span>
          <SuggestInput name="client" options={clientNames} value={clientName} onValueChange={setClientName} required className="mt-1" />
          <span className="mt-0.5 block text-[11px] text-mute">Filled in when you pick a client code. You can still type a name.</span>
        </div>
        <Field label="Serial no." name="serial_no" value={r.serial_no} type="number" />
        <Field label="Mark" name="mark" value={r.mark} required wide />
        <label className="block">
          <span className="text-xs font-medium text-graphite">Class</span>
          <input name="class" type="number" value={cls} onChange={(e) => changeClass(e.target.value)} autoComplete="off"
            className={`${input} mt-1`} />
        </label>
        <Field label="Application no." name="application_no" value={r.application_no} />
        <div>
          <span className="text-xs font-medium text-graphite">Status</span>
          <Select name="status" label="Status" defaultValue={r.status ?? ""} className="mt-1"
            options={[
              { value: "", label: "—" },
              // Older records hold free-text statuses: keep theirs selectable so saving doesn't lose it.
              ...(r.status && !STATUSES.includes(r.status) ? [{ value: r.status, label: `${r.status} (old value)` }] : []),
              ...STATUS_CHOICES.flatMap((c) => (c.options ?? [c.label]).map((o) => ({ value: o, label: o, group: c.options && c.label }))),
            ]} />
        </div>
        <div>
          <span className="text-xs font-medium text-graphite">Use since</span>
          <YearSelect name="use_since" defaultValue={r.use_since} className="mt-1" />
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <label htmlFor="f-goods" className="text-xs font-medium text-graphite">Goods</label>
          <textarea id="f-goods" name="goods" value={goods} onChange={(e) => setGoods(e.target.value)} rows={3}
            className={`${input} mt-1 resize-y`} />
          <span className="mt-0.5 block text-[11px] text-mute">
            {suggested && goods !== suggested ? (
              <>
                Goods differ from the class {cls.trim()} heading.{" "}
                <button type="button" onClick={() => setGoods(suggested)} className="font-medium text-accent hover:underline">
                  Use class {cls.trim()} goods
                </button>
              </>
            ) : suggested ? (
              `Filled from class ${cls.trim()}. Edit to keep only the goods this application covers.`
            ) : (
              "Fills in automatically when you enter a class."
            )}
          </span>
        </div>
      </Section>

      <section className="rounded-lg border border-line bg-white">
        <h2 className="border-b border-line px-4 py-3 font-serif text-lg text-ink">Device</h2>
        <div className="space-y-4 p-4">
          <label className="block max-w-xl">
            <span className="text-xs font-medium text-graphite">Title of device</span>
            <input name="device_title" defaultValue={r.device_title ?? ""} autoComplete="off" className={`${input} mt-1`} />
          </label>
          <DeviceUpload name="device" initialPath={r.device} initialUrl={deviceUrl} />
        </div>
      </section>

      <Section title="Dates">
        <Field label="Filing date" name="filing_date" value={r.filing_date} type="date" />
        <Field label="Priority date" name="priority_date" value={r.priority_date} type="date" />
        <Field label="Show cause" name="show_cause_date" value={r.show_cause_date} type="date" />
        <Field label="Response" name="response_date" value={r.response_date} type="date" />
        <Field label="PA filed" name="pa_filed_date" value={r.pa_filed_date} type="date" />
        <Field label="Acceptance" name="acceptance_date" value={r.acceptance_date} type="date" />
        <Field label="Publication" name="publication_date" value={r.publication_date} type="date" />
        <Field label="TMJ no." name="tmj_no" value={r.tmj_no} />
        <Field label="TM-11" name="tm11_date" value={r.tm11_date} type="date" />
        <Field label="Registration" name="registration_date" value={r.registration_date} type="date" />
        <Field label="Renewed up to" name="renewed_upto" value={r.renewed_upto} type="date" />
      </Section>

      <section className="rounded-lg border border-line bg-white p-4">
        <label className="block">
          <span className="text-xs font-medium text-graphite">Remarks</span>
          <textarea name="remarks" defaultValue={r.remarks ?? ""} rows={3} className={`${input} mt-1 resize-y`} />
        </label>
      </section>

      {state.error && <p className="rounded-md bg-accent-50 px-3 py-2 text-sm text-danger">{state.error}</p>}

      <div className="flex items-center justify-end gap-3">
        <Link href="/trademarks" className="rounded-md px-4 py-2 text-sm font-medium text-graphite hover:bg-stone">Cancel</Link>
        <button disabled={saving}
          className="rounded-md bg-accent px-5 py-2 text-sm font-medium text-white transition hover:bg-accent-700 disabled:opacity-50">
          {saving ? "Saving…" : r.id ? "Save changes" : "Add trademark"}
        </button>
      </div>
    </form>
  );
}
