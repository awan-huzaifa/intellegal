"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const MAX_MB = 5;
const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/** The first image file on the clipboard, if any. */
function imageFrom(data: DataTransfer | null): File | null {
  if (!data) return null;
  for (const item of Array.from(data.items)) {
    if (item.kind === "file" && item.type.startsWith("image/")) return item.getAsFile();
  }
  return null;
}

/**
 * One device (logo) image for a trademark. The file goes straight from the browser to the
 * private `devices` bucket; the form then submits its storage path under `name`.
 */
export function DeviceUpload({ name, initialPath, initialUrl }: {
  name: string;
  initialPath?: string | null;
  /** Signed URL for the existing image, created by the server. */
  initialUrl?: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [path, setPath] = useState(initialPath ?? "");
  const [preview, setPreview] = useState<string | null>(initialUrl ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Free the local preview URL when it's replaced.
  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);

  // Paste (Ctrl+V) an image anywhere on the page, e.g. a logo copied from Word, a website or a screenshot.
  // Pasting into a text box still pastes text there, unless the clipboard holds only an image.
  const pickRef = useRef(pick);
  pickRef.current = pick;
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const image = imageFrom(e.clipboardData);
      if (!image) return;
      const t = e.target as HTMLElement | null;
      const inTextField = !!t && (t.isContentEditable || ["INPUT", "TEXTAREA"].includes(t.tagName));
      if (inTextField && e.clipboardData?.getData("text/plain").trim()) return;
      e.preventDefault();
      pickRef.current(image);
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  /** "Paste image" button: read the clipboard directly (the browser may ask for permission). */
  async function pasteFromClipboard() {
    setError(null);
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) {
          const blob = await item.getType(type);
          return pick(new File([blob], `pasted.${type.split("/")[1]}`, { type: blob.type || type }));
        }
      }
      setError("No image on the clipboard. Copy the device image first (right-click → Copy).");
    } catch {
      setError("Couldn't read the clipboard here. Click on the page and press Ctrl+V instead.");
    }
  }

  async function pick(file: File | undefined | null) {
    setError(null);
    if (!file) return;
    const ext = TYPES[file.type];
    if (!ext) return setError("Use a PNG, JPG or WEBP image.");
    if (file.size > MAX_MB * 1024 * 1024) return setError(`The image is larger than ${MAX_MB} MB.`);

    setBusy(true);
    const newPath = `${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await createClient().storage
      .from("devices").upload(newPath, file, { contentType: file.type, upsert: false });
    setBusy(false);
    if (input.current) input.current.value = "";
    if (upErr) {
      return setError(/bucket/i.test(upErr.message) ? "Run supabase/trademark_devices.sql first." : upErr.message);
    }
    setPath(newPath);
    setPreview(URL.createObjectURL(file));
  }

  function remove() {
    setPath("");
    setPreview(null);
    setError(null);
  }

  return (
    <div>
      <input type="hidden" name={name} value={path} />
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
        onChange={(e) => pick(e.target.files?.[0])} />

      {preview ? (
        <div className="flex items-start gap-4">
          <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-md border border-line bg-[repeating-conic-gradient(#f4f1ea_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed/blob URLs, not optimisable */}
            <img src={preview} alt="Device" className="max-h-full max-w-full object-contain" />
          </div>
          <div className="space-y-1.5 pt-1">
            <button type="button" onClick={() => input.current?.click()} disabled={busy}
              className="block rounded-md border border-line px-3 py-1.5 text-xs font-medium text-graphite hover:bg-stone disabled:opacity-50">
              {busy ? "Uploading…" : "Replace image"}
            </button>
            <button type="button" onClick={pasteFromClipboard} disabled={busy}
              className="block rounded-md border border-line px-3 py-1.5 text-xs font-medium text-graphite hover:bg-stone disabled:opacity-50">
              Paste image
            </button>
            <button type="button" onClick={remove} disabled={busy}
              className="block rounded-md px-3 py-1.5 text-xs font-medium text-mute hover:bg-accent-50 hover:text-danger">
              Remove
            </button>
            <p className="text-[11px] text-mute">Or press Ctrl+V to paste a new one.<br />Saved when you save the trademark.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
        <button type="button" onClick={() => input.current?.click()} disabled={busy}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]); }}
          className={`flex w-full flex-col items-center justify-center rounded-md border-2 border-dashed px-4 py-6 text-center transition disabled:opacity-60 ${
            dragging ? "border-accent bg-accent-50" : "border-line bg-paper hover:border-accent-300"}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} className="h-7 w-7 text-accent" aria-hidden>
            <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
            <circle cx="9" cy="10" r="1.8" />
            <path d="M20.5 16l-5-5-8 8.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="mt-2 text-sm font-medium text-ink">
            {busy ? "Uploading…" : "Drop the device image here, click to choose, or paste it (Ctrl+V)"}
          </span>
          <span className="text-xs text-mute">PNG, JPG or WEBP · up to {MAX_MB} MB · copy it from Word, a website or a screenshot</span>
        </button>
        <button type="button" onClick={pasteFromClipboard} disabled={busy}
          className="rounded-md border border-line px-3 py-1.5 text-xs font-medium text-graphite hover:bg-stone disabled:opacity-50">
          Paste image from clipboard
        </button>
        </div>
      )}
      {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
    </div>
  );
}
