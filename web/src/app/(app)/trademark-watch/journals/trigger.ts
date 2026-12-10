import { createClient } from "@/lib/supabase/client";

export type TriggerResult =
  | { ok: true }
  /** No processing function here (local `npm run dev`): the upload stays queued for api/worker.py. */
  | { ok: false; noFunction: true }
  | { ok: false; error: string };

/**
 * Asks the Vercel function (web/api/process.py) to process an upload. Resolves when processing
 * finishes (about a minute). The function records progress and the result on the upload row,
 * so the page shows status even if this request is interrupted.
 */
export async function triggerProcessing(uploadId: string): Promise<TriggerResult> {
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { ok: false, error: "Not signed in" };

  try {
    const res = await fetch("/api/process", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ upload_id: uploadId }),
    });
    if (res.status === 404) return { ok: false, noFunction: true };
    if (res.ok) return { ok: true };
    const body = await res.json().catch(() => null);
    return { ok: false, error: body?.error ?? `Processing request failed (${res.status})` };
  } catch {
    // Network drop or timeout. The function may still be running; the upload row shows the truth.
    return { ok: false, error: "Lost connection while processing. Check the status below." };
  }
}
