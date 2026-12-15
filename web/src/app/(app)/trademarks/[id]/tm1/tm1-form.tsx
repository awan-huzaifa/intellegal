"use client";

import { useEffect, useRef, useState } from "react";
import { DatePicker } from "@/components/date-picker";

type Defaults = {
  date: string; client: string; nationality: string; address: string; mark: string; cls: string; goods: string; useSince: string;
};
type Filing = { date: string; seq: number; mine: boolean };

/** Render a Word file into `el` as pages (letterhead, header and footer included). */
async function renderDocx(blob: Blob, el: HTMLElement) {
  const { renderAsync } = await import("docx-preview");
  el.innerHTML = "";
  await renderAsync(blob, el, undefined, {
    inWrapper: false, breakPages: true, renderHeaders: true, renderFooters: true, useBase64URL: true, ignoreLastRenderedPageBreak: true,
  });
}

/** Word file -> PDF, by drawing each rendered page (A4) into the PDF. */
async function docxToPdf(blob: Blob): Promise<Blob> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-20000px;top:0;background:#fff;color:#000";
  document.body.appendChild(host);
  try {
    await renderDocx(blob, host);
    const pages = Array.from(host.querySelectorAll<HTMLElement>("section.docx"));
    if (!pages.length) throw new Error("Couldn't lay out the PDF pages.");
    const pdf = new jsPDF({ unit: "mm", format: "a4" });
    for (const [i, page] of pages.entries()) {
      const canvas = await html2canvas(page, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
      if (i) pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297);
    }
    return pdf.output("blob");
  } finally {
    host.remove();
  }
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const input = "w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none";

function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <span className="block text-xs font-medium text-graphite">
      {children}
      {hint && <span className="ml-1 font-normal text-mute">· {hint}</span>}
    </span>
  );
}

export function Tm1Form({ trademarkId, serialNo, defaults, deviceUrl, advocates, filings }: {
  trademarkId: string;
  serialNo: number | null;
  defaults: Defaults;
  deviceUrl: string | null;
  advocates: string[];
  filings: Filing[];
}) {
  const [date, setDate] = useState(defaults.date);
  const [entity, setEntity] = useState<"company" | "national">("company");
  const [colourClaim, setColourClaim] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // Which number the form gets on this date: its own if already generated, else the next one.
  const onDate = filings.filter((f) => f.date === date);
  const seq = onDate.find((f) => f.mine)?.seq ?? Math.max(0, ...onDate.map((f) => f.seq)) + 1;
  const year = /^\d{4}/.test(date) ? date.slice(0, 4) : "____";
  const ourRef = serialNo == null ? "— (trademark has no serial no.)" : `TM/${year}/${1000 + serialNo}`;

  const formRef = useRef<HTMLFormElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<null | "preview" | "word" | "pdf">(null);
  const [preview, setPreview] = useState<{ blob: Blob; seq: string } | null>(null);

  /** Build the Word file on the server. "preview" doesn't save or use up a form number. */
  async function fetchDocx(mode: "preview" | "download") {
    const form = formRef.current!;
    if (!form.reportValidity()) return null;
    const body = new FormData(form);
    body.set("mode", mode);
    const res = await fetch(`/trademarks/${trademarkId}/tm1/download`, { method: "POST", body });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error ?? `Couldn't create the form (error ${res.status}).`);
    }
    const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "TM-1.docx";
    return { blob: await res.blob(), name, seq: (res.headers.get("X-Form-Seq") ?? "").padStart(2, "0") };
  }

  async function run(kind: "preview" | "word" | "pdf") {
    setError(null);
    setDone(null);
    setBusy(kind);
    try {
      const file = await fetchDocx(kind === "preview" ? "preview" : "download");
      if (!file) return;
      if (kind === "preview") return setPreview({ blob: file.blob, seq: file.seq });
      if (kind === "word") {
        save(file.blob, file.name);
      } else {
        const pdfName = file.name.replace(/\.docx$/i, ".pdf");
        save(await docxToPdf(file.blob), pdfName);
        file.name = pdfName;
      }
      setPreview(null);
      setDone(`Downloaded “${file.name}” (form ${file.seq} for this date).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the form.");
    } finally {
      setBusy(null);
    }
  }

  // Draw the previewed Word file (with the letterhead) inside the preview window.
  useEffect(() => {
    if (!preview || !previewRef.current) return;
    const el = previewRef.current;
    renderDocx(preview.blob, el).catch(() => { el.textContent = "Couldn't show the preview. Try downloading the Word file."; });
  }, [preview]);

  useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPreview(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [preview]);

  const btn = "rounded-md px-4 py-2 text-sm font-medium transition disabled:opacity-50";
  const actions = (
    <>
      <button type="button" onClick={() => run("word")} disabled={!!busy || serialNo == null}
        className={`${btn} border border-accent text-accent hover:bg-accent-50`}>
        {busy === "word" ? "Creating…" : "Download Word"}
      </button>
      <button type="button" onClick={() => run("pdf")} disabled={!!busy || serialNo == null}
        className={`${btn} bg-accent text-white hover:bg-accent-700`}>
        {busy === "pdf" ? "Creating PDF…" : "Download PDF"}
      </button>
    </>
  );

  return (
    <form ref={formRef} onSubmit={(e) => { e.preventDefault(); run("preview"); }} autoComplete="off" className="space-y-5">
      <section className="rounded-lg border border-line bg-white">
        <h2 className="border-b border-line px-4 py-3 font-serif text-lg text-ink">Letter details</h2>
        <div className="grid gap-4 p-4 sm:grid-cols-3">
          <div>
            <Label>Filing date</Label>
            <DatePicker id="f-date" name="date" defaultValue={defaults.date} className="mt-1" onChange={setDate} />
          </div>
          <div>
            <Label hint="from serial no.">Our ref</Label>
            <p className="mt-1 rounded-md bg-paper px-3 py-2 text-sm tabular-nums text-ink">{ourRef}</p>
          </div>
          <div>
            <Label hint="same-date number">Form no.</Label>
            <p className="mt-1 rounded-md bg-paper px-3 py-2 text-sm font-semibold tabular-nums text-ink">{String(seq).padStart(2, "0")}</p>
          </div>
          <label className="block sm:col-span-3">
            <Label>Advocate</Label>
            <select name="advocate" defaultValue={advocates[0]} className={`${input} mt-1`}>
              {advocates.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-white">
        <h2 className="border-b border-line px-4 py-3 font-serif text-lg text-ink">Applicant</h2>
        <div className="grid gap-4 p-4 sm:grid-cols-3">
          <label className="block sm:col-span-3">
            <Label>Client name</Label>
            <input name="client" defaultValue={defaults.client} required className={`${input} mt-1`} />
          </label>
          <label className="block">
            <Label hint="e.g. Pakistani, Chinese">Nationality</Label>
            <input name="nationality" defaultValue={defaults.nationality} className={`${input} mt-1`} />
          </label>
          <div className="sm:col-span-2">
            <Label>Applicant is a</Label>
            <div className="mt-1 flex gap-2">
              {(["company", "national"] as const).map((v) => (
                <label key={v} className={`cursor-pointer rounded-md border px-4 py-2 text-sm transition ${
                  entity === v ? "border-accent bg-accent-50 font-medium text-ink" : "border-line text-graphite hover:bg-stone"}`}>
                  <input type="radio" name="entity" value={v} checked={entity === v} onChange={() => setEntity(v)} className="sr-only" />
                  {v === "company" ? "Company" : "Individual (national)"}
                </label>
              ))}
            </div>
          </div>
          <label className="block sm:col-span-3">
            <Label>Business address</Label>
            <textarea name="address" defaultValue={defaults.address} required rows={2} className={`${input} mt-1 resize-y`} />
          </label>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-white">
        <h2 className="border-b border-line px-4 py-3 font-serif text-lg text-ink">Trademark</h2>
        <div className="grid gap-4 p-4 sm:grid-cols-3">
          <label className="block sm:col-span-2">
            <Label>Trademark</Label>
            <input name="mark" defaultValue={defaults.mark} required className={`${input} mt-1`} />
          </label>
          <label className="block">
            <Label>Class</Label>
            <input name="class" defaultValue={defaults.cls} required className={`${input} mt-1`} />
          </label>
          <label className="flex items-start gap-2 sm:col-span-3">
            <input type="checkbox" name="gpa" defaultChecked className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]" />
            <span className="text-sm text-graphite">
              Include the General Power of Authority sentence
              <span className="block text-xs text-mute">Adds “A copy of the General Power of Authority…” and “Copy of GPA” to the enclosures.</span>
            </span>
          </label>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-white">
        <h2 className="border-b border-line px-4 py-3 font-serif text-lg text-ink">
          Application <span className="text-sm font-normal text-mute">· page 2</span>
        </h2>
        <div className="grid gap-4 p-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Label>Device</Label>
            {deviceUrl ? (
              <div className="mt-1 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL */}
                <img src={deviceUrl} alt="Device" className="h-16 w-24 rounded border border-line bg-white object-contain p-1" />
                <span className="text-xs text-mute">Printed in colour, as uploaded.</span>
              </div>
            ) : (
              <p className="mt-1 text-xs text-mute">No device uploaded, so the mark’s name is printed instead.</p>
            )}
          </div>
          <label className="block">
            <Label hint="year">Use since</Label>
            <input name="use_since" defaultValue={defaults.useSince} required inputMode="numeric" pattern="\d{4}" maxLength={4}
              title="The year the mark has been used in Pakistan since, e.g. 2019" placeholder="e.g. 2019"
              className={`${input} mt-1 tabular-nums`} />
          </label>
          <label className="block sm:col-span-3">
            <Label>Goods</Label>
            <textarea name="goods" defaultValue={defaults.goods} required rows={4} className={`${input} mt-1 resize-y`} />
          </label>
          <label className="flex items-start gap-2 sm:col-span-3">
            <input type="checkbox" name="colour_claim" checked={colourClaim} onChange={(e) => setColourClaim(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]" />
            <span className="text-sm text-graphite">
              Colour is claimed
              <span className="block text-xs text-mute">Adds “If colour is claimed, indicate here and state the colour(s): …”.</span>
            </span>
          </label>
          {colourClaim && (
            <label className="block sm:col-span-3">
              <Label>Colours</Label>
              <input name="colours" required placeholder="e.g. Burgundy, Black" className={`${input} mt-1`} />
            </label>
          )}
        </div>
      </section>

      {error && <p className="rounded-md bg-accent-50 px-3 py-2 text-sm text-danger">{error}</p>}
      {done && <p className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">{done}</p>}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <button type="submit" disabled={!!busy || serialNo == null}
          className={`${btn} border border-line text-graphite hover:bg-stone`}>
          {busy === "preview" ? "Preparing preview…" : "Preview"}
        </button>
        {actions}
      </div>

      {preview && (
        <div role="dialog" aria-modal="true" aria-label="Form TM-1 preview" className="fixed inset-0 z-50 flex flex-col bg-ink/80 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 shadow">
            <div>
              <p className="font-serif text-lg text-ink">Preview · Form TM-1</p>
              <p className="text-xs text-mute">Form {preview.seq} for this date. Nothing is saved until you download.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {actions}
              <button type="button" onClick={() => setPreview(null)} className={`${btn} text-graphite hover:bg-stone`}>Close</button>
            </div>
          </div>
          <div className="flex-1 overflow-auto py-6">
            <div ref={previewRef} className="mx-auto w-fit text-black [&_section.docx]:mb-6 [&_section.docx]:bg-white [&_section.docx]:shadow-2xl" />
          </div>
        </div>
      )}
    </form>
  );
}
