"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { triggerProcessing } from "./trigger";

const MAX_MB = 100;

export function UploadForm() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  function pick(f: File | undefined | null) {
    setError(null);
    if (!f) return;
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) return setError("Please choose a PDF file.");
    if (f.size > MAX_MB * 1024 * 1024) return setError(`The file is larger than ${MAX_MB} MB.`);
    setFile(f);
  }

  async function upload() {
    if (!file) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.pdf`;
    try {
      const { error: upErr } = await supabase.storage
        .from("journals")
        .upload(path, file, { contentType: "application/pdf", upsert: false });
      if (upErr) throw upErr;
      const { data: row, error: dbErr } = await supabase
        .from("journal_uploads")
        .insert({ file_path: path, file_name: file.name, file_size: file.size })
        .select("id")
        .single();
      if (dbErr) throw dbErr;
      setFile(null);
      if (input.current) input.current.value = "";
      router.refresh();
      // Start processing now. Runs ~1 minute; the list below follows progress via auto-refresh.
      // Locally there's no function (404) and the upload waits for api/worker.py instead.
      triggerProcessing(row.id).then((res) => {
        if (!res.ok && !("noFunction" in res)) setError(res.error);
        router.refresh();
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 p-4">
      <label
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]); }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-8 text-center transition ${
          dragging ? "border-accent bg-accent-50" : "border-line bg-paper hover:border-accent-300"}`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} className="h-8 w-8 text-accent" aria-hidden>
          <path d="M12 16V4m0 0l-4 4m4-4l4 4M5 16v3a1 1 0 001 1h12a1 1 0 001-1v-3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {file ? (
          <p className="mt-2 text-sm font-medium text-ink">{file.name} <span className="font-normal text-mute">· {(file.size / 1048576).toFixed(1)} MB</span></p>
        ) : (
          <>
            <p className="mt-2 text-sm font-medium text-ink">Drop the journal PDF here, or click to choose</p>
            <p className="text-xs text-mute">Trade Marks Journal from IPO Pakistan · PDF up to {MAX_MB} MB</p>
          </>
        )}
        <input ref={input} type="file" accept="application/pdf,.pdf" className="sr-only"
          onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {error && <p className="rounded-md bg-accent-50 px-3 py-2 text-sm text-danger">{error}</p>}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-mute">
          After upload the journal is read and matched automatically. This takes about a minute.
        </p>
        <button onClick={upload} disabled={!file || busy}
          className="shrink-0 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-700 disabled:opacity-40">
          {busy ? "Uploading…" : "Upload & process"}
        </button>
      </div>
    </div>
  );
}
