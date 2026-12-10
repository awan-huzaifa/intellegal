"use server";

import { createClient } from "@/lib/supabase/server";
import type { ReviewStatus } from "@/lib/types";

const STATUSES: ReviewStatus[] = ["pending", "not_conflict", "oppose"];

export async function updateReview(id: string, status: ReviewStatus, notes: string | null) {
  if (!STATUSES.includes(status)) throw new Error("Invalid status");
  const supabase = await createClient();
  const { error } = await supabase
    .from("matches")
    .update({
      review_status: status,
      review_notes: notes?.trim() || null,
      reviewed_at: status === "pending" ? null : new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  // No revalidatePath: the table keeps reviewed rows visible until the detail card is closed,
  // then refreshes itself. Other pages are dynamic and read fresh data on navigation.
}
