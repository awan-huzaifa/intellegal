export type ReviewStatus = "pending" | "not_conflict" | "oppose" | "common_word";

export const REVIEW_LABELS: Record<ReviewStatus, string> = {
  pending: "Pending",
  not_conflict: "Not a conflict",
  oppose: "Oppose",
  common_word: "Common word",
};

export const INACTIVE_STATUSES = ["Abandoned", "Lapsed", "Not interested", "Refused", "REFUSED", "Withdrawn"];

export type MatchRow = {
  id: string;
  score: number;
  spelling_score: number;
  sound_score: number;
  contained_score: number;
  reason: "spelling" | "sound" | "contained";
  class_relation: "same" | "related" | "other";
  is_own_mark: boolean;
  review_status: ReviewStatus;
  review_notes: string | null;
  reviewed_at: string | null;
  trademarks: {
    client: string;
    mark: string | null;
    class: number | null;
    status: string | null;
    application_no: string | null;
    filing_date: string | null;
    registration_date: string | null;
    renewed_upto: string | null;
    remarks: string | null;
    device: string | null;
  };
  journal_entries: {
    application_no: string;
    mark: string | null;
    classes: number[] | null;
    applicant: string | null;
    agent: string | null;
    goods: string | null;
    disclaimer: string | null;
    filing_date: string | null;
    page_no: number | null;
    journals: { journal_no: number; journal_date: string | null; opposition_deadline: string | null };
  };
};

export type Journal = {
  id: string;
  journal_no: number;
  journal_date: string | null;
  opposition_deadline: string | null;
  entry_count: number | null;
};
