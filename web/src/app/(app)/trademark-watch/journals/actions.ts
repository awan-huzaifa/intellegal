"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Deletes a journal's PDF file(s) from storage to save space. The journal, its entries,
 * matches and review decisions are kept. Reprocessing it later needs a fresh upload.
 */
export async function deleteJournalPdf(journalId: string): Promise<{ error?: string }> {
  const supabase = await createClient();

  const { data: uploads, error } = await supabase
    .from("journal_uploads").select("id, file_path")
    .eq("journal_id", journalId).eq("status", "done").is("pdf_deleted_at", null);
  if (error) return { error: error.message.includes("pdf_deleted_at") ? "Run supabase/journal_pdf_delete.sql first." : error.message };
  if (!uploads?.length) return { error: "No stored PDF for this journal." };
  const ids = uploads.map((u) => u.id);

  // Mark first: this also proves we're allowed to, before anything is removed.
  const { data: marked, error: markErr } = await supabase
    .from("journal_uploads").update({ pdf_deleted_at: new Date().toISOString() }).in("id", ids).select("id");
  if (markErr) return { error: markErr.message };
  if (!marked?.length) return { error: "Not allowed. Run supabase/journal_pdf_delete.sql first." };

  const { data: removed, error: rmErr } = await supabase.storage.from("journals").remove(uploads.map((u) => u.file_path));
  if (rmErr || !removed?.length) {
    await supabase.from("journal_uploads").update({ pdf_deleted_at: null }).in("id", ids);
    return { error: rmErr?.message ?? "The PDF could not be removed. Run supabase/journal_pdf_delete.sql first." };
  }

  revalidatePath("/trademark-watch/journals");
  return {};
}
