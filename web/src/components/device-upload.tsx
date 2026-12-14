"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const MAX_MB = 5;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/** The first image file on the clipboard, if any. */
function imageFrom(data: DataTransfer | null): File | null {
  if (!data) return null;
  const files = Array.from(data.items).filter((i) => i.kind === "file" && i.type.startsWith("image/"));
  // Word and others offer several formats at once: prefer one we accept as-is.
  const best = files.find((i) => TYPES[i.type]) ?? files[0];
  return best?.getAsFile() ?? null;
}

/** Turn any image the browser can display (GIF, BMP, SVG, AVIF, …) into a PNG. Keeps transparency. */
async function toPng(file: Blob): Promise<File | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || 512, h = img.naturalHeight || 512;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")?.drawImage(img, 0, 0, w, h);
    const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
    return png ? new File([png], "device.png", { type: "image/png" }) : null;
  } catch {
    return null; // the browser can't read this format
  } finally {
    URL.revokeObjectURL(url);
  }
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
  const [zoomed, setZoomed] = useState(false);
  const [scale, setScale] = useState(1);
  const zoomBy = (dir: 1 | -1) =>
    setScale((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((z + dir * 0.5) * 10) / 10)));

  // Ctrl + scroll zooms the image instead of the whole page (needs a non-passive listener).
  const viewer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = viewer.current;
    if (!zoomed || !el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setScale((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((z + (e.deltaY < 0 ? 0.5 : -0.5)) * 10) / 10)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomed]);

  // Esc closes the full-screen view.
  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setZoomed(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [zoomed]);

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
        // Prefer a format we accept as-is (Word offers several; the first isn't always PNG).
        const images = item.types.filter((t) => t.startsWith("image/"));
        const type = images.find((t) => TYPES[t]) ?? images[0];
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
    if (!TYPES[file.type]) {
      // Other formats (GIF, BMP, SVG, …) are converted to PNG when the browser can read them.
      const png = await toPng(file);
      if (!png) {
        return setError(`This image format (${file.type || "unknown"}) can't be read. Save it as PNG or JPG and upload that instead.`);
      }
      file = png;
    }
    const ext = TYPES[file.type];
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
      <input ref={input} type="file" accept="image/*" className="sr-only"
        onChange={(e) => pick(e.target.files?.[0])} />

      {preview ? (
        <div className="flex items-start gap-4">
          <button type="button" onClick={() => { setScale(1); setZoomed(true); }} title="Click to view full size"
            className="group relative flex h-32 w-32 cursor-zoom-in items-center justify-center overflow-hidden rounded-md border border-line bg-[repeating-conic-gradient(#f4f1ea_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] transition hover:border-accent">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed/blob URLs, not optimisable */}
            <img src={preview} alt="Device" className="max-h-full max-w-full object-contain" />
            <span className="absolute bottom-1 right-1 rounded bg-ink/70 px-1.5 py-0.5 text-[10px] font-medium text-white opacity-0 transition group-hover:opacity-100">
              View
            </span>
          </button>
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
          <span className="text-xs text-mute">Any image (PNG, JPG, GIF, BMP, …) · up to {MAX_MB} MB · copy it from Word, a website or a screenshot</span>
        </button>
        <button type="button" onClick={pasteFromClipboard} disabled={busy}
          className="rounded-md border border-line px-3 py-1.5 text-xs font-medium text-graphite hover:bg-stone disabled:opacity-50">
          Paste image from clipboard
        </button>
        </div>
      )}
      {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}

      {zoomed && preview && (
        <div role="dialog" aria-modal="true" aria-label="Device image"
          className="fixed inset-0 z-50 flex flex-col bg-ink/90 backdrop-blur-sm">
          {/* Toolbar */}
          <div className="flex items-center justify-center gap-2 px-4 py-3 text-white">
            <button type="button" aria-label="Zoom out" onClick={() => zoomBy(-1)} disabled={scale <= MIN_ZOOM}
              className="h-9 w-9 rounded-full bg-white/10 text-lg leading-none transition hover:bg-white/20 disabled:opacity-30">−</button>
            <button type="button" onClick={() => setScale(1)} title="Fit to screen"
              className="min-w-16 rounded-full bg-white/10 px-3 py-2 text-xs font-medium tabular-nums transition hover:bg-white/20">
              {Math.round(scale * 100)}%
            </button>
            <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1)} disabled={scale >= MAX_ZOOM}
              className="h-9 w-9 rounded-full bg-white/10 text-lg leading-none transition hover:bg-white/20 disabled:opacity-30">+</button>
            <button type="button" aria-label="Close" onClick={() => setZoomed(false)}
              className="absolute right-4 top-3 rounded-full bg-white/10 p-2 transition hover:bg-white/20">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>

          {/* Image: fills the screen at 100%; zoom in further and scroll/drag around. */}
          <div ref={viewer} className="flex-1 overflow-auto" onClick={() => setZoomed(false)}>
            <div className="flex min-h-full min-w-full items-center justify-center p-4" style={{ width: `${scale * 100}%` }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- signed/blob URLs, not optimisable */}
              <img src={preview} alt="Device, full size" onClick={(e) => { e.stopPropagation(); zoomBy(1); }}
                style={{ height: `calc(${scale} * (100vh - 7rem))` }}
                className="max-w-none cursor-zoom-in rounded bg-[repeating-conic-gradient(#f4f1ea_0%_25%,#fff_0%_50%)] bg-[length:20px_20px] object-contain shadow-2xl" />
            </div>
          </div>
          <p className="py-2 text-center text-xs text-white/60">
            Click the image or + to zoom in · Ctrl + scroll to zoom · click outside or Esc to close
          </p>
        </div>
      )}
    </div>
  );
}
