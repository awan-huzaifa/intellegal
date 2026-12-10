import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader, linkCls } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { daysUntil, fmtDate } from "@/lib/trademark-watch";
import { AutoRefresh } from "./auto-refresh";
import { DeletePdf } from "./delete-pdf";
import { RetryButton } from "./retry-button";
import { UploadForm } from "./upload-form";

export const metadata: Metadata = { title: "Journals · Trademark Watch" };

type Upload = {
  id: string;
  file_name: string;
  file_size: number | null;
  status: "queued" | "processing" | "done" | "failed";
  message: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

const MINUTE = 60_000;

/** Failed, never started (trigger lost), or processing far longer than a journal takes (crashed). */
function needsRetry(u: Upload, now: number) {
  if (u.status === "failed") return true;
  if (u.status === "queued") return now - new Date(u.created_at).getTime() > 2 * MINUTE;
  if (u.status === "processing") return !!u.started_at && now - new Date(u.started_at).getTime() > 10 * MINUTE;
  return false;
}

type JournalRow = {
  id: string;
  journal_no: number;
  journal_date: string | null;
  publication_date: string | null;
  opposition_deadline: string | null;
  entry_count: number | null;
  page_count: number | null;
  file_name: string | null;
};

const STATUS_STYLE: Record<Upload["status"], string> = {
  queued: "bg-stone text-graphite",
  processing: "bg-[#fff8e6] text-warning",
  done: "bg-success/10 text-success",
  failed: "bg-accent-50 text-danger",
};

const STATUS_LABEL: Record<Upload["status"], string> = {
  queued: "Queued",
  processing: "Processing",
  done: "Done",
  failed: "Failed",
};

function fmtDateTime(d: string) {
  return new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default async function JournalsPage() {
  const supabase = await createClient();
  const [{ data: uploads, error: upErr }, { data: journals }, { data: doneUploads }] = await Promise.all([
    supabase.from("journal_uploads")
      .select("id, file_name, file_size, status, message, created_at, started_at, finished_at")
      .order("created_at", { ascending: false }).limit(10),
    supabase.from("journals")
      .select("id, journal_no, journal_date, publication_date, opposition_deadline, entry_count, page_count, file_name")
      .order("journal_no", { ascending: false }),
    // Which journals still have their PDF in storage. "*" so this works before
    // journal_pdf_delete.sql adds pdf_deleted_at (then every PDF counts as stored).
    supabase.from("journal_uploads").select("*").eq("status", "done").not("journal_id", "is", null),
  ]);
  const storedMb = new Map<string, number>(); // journal id -> MB still stored
  for (const u of (doneUploads ?? []) as { journal_id: string; file_size: number | null; pdf_deleted_at?: string | null }[])
    if (!u.pdf_deleted_at) storedMb.set(u.journal_id, (storedMb.get(u.journal_id) ?? 0) + (u.file_size ?? 0) / 1048576);
  const uploadRows = (uploads ?? []) as Upload[];
  const journalRows = (journals ?? []) as JournalRow[];
  const now = new Date().getTime();
  const working = uploadRows.some((u) => u.status === "queued" || u.status === "processing");

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
      <AutoRefresh active={working} />
      <PageHeader eyebrow="Trademark Watch" title="Journals">
        Upload each new Trade Marks Journal as soon as it&apos;s published. Every advertised application is read
        and compared against the client marks automatically.
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Card title="Upload a journal">
            <UploadForm />
          </Card>
        </div>

        <div className="lg:col-span-3">
          <Card title="Recent uploads">
            {upErr ? (
              <p className="px-4 py-6 text-sm text-danger">
                Could not load uploads: {upErr.message}. Has <code>supabase/journal_uploads.sql</code> been run?
              </p>
            ) : uploadRows.length === 0 ? (
              <p className="px-4 py-6 text-sm text-mute">No uploads yet.</p>
            ) : (
              <ul className="divide-y divide-line/70">
                {uploadRows.map((u) => (
                  <li key={u.id} className="flex items-start gap-3 px-4 py-3">
                    <span className={`mt-0.5 shrink-0 rounded px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[u.status]}`}>
                      {u.status === "processing" && <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-warning align-middle" />}
                      {STATUS_LABEL[u.status]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink" title={u.file_name}>{u.file_name}</p>
                      <p className="text-xs text-mute">
                        {fmtDateTime(u.created_at)}
                        {u.file_size ? ` · ${(u.file_size / 1048576).toFixed(1)} MB` : ""}
                        {u.status === "queued" && " · Waiting to start"}
                      </p>
                      {u.message && u.status !== "queued" && (
                        <p className={`mt-0.5 text-xs ${u.status === "failed" ? "text-danger" : "text-graphite"}`}>{u.message}</p>
                      )}
                    </div>
                    {needsRetry(u, now) && <RetryButton uploadId={u.id} />}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Card title="Loaded journals">
        {journalRows.length === 0 ? (
          <p className="px-4 py-6 text-sm text-mute">No journals loaded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-line bg-stone/60 text-[11px] uppercase tracking-[0.12em] text-mute">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Journal</th>
                  <th className="px-4 py-2.5 font-medium">Dated</th>
                  <th className="px-4 py-2.5 font-medium">Published</th>
                  <th className="px-4 py-2.5 font-medium">Entries</th>
                  <th className="px-4 py-2.5 font-medium">Opposition deadline</th>
                  <th className="px-4 py-2.5 font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {journalRows.map((j) => {
                  const days = j.opposition_deadline ? daysUntil(j.opposition_deadline) : null;
                  return (
                    <tr key={j.id}>
                      <td className="px-4 py-3">
                        <span className="font-serif text-lg">No. {j.journal_no}</span>
                        {j.file_name && <span className="block text-xs text-mute">{j.file_name}</span>}
                        <span className={`mt-0.5 block text-[11px] ${storedMb.has(j.id) ? "text-graphite" : "text-mute italic"}`}>
                          {storedMb.has(j.id) ? `PDF stored · ${storedMb.get(j.id)!.toFixed(1)} MB` : "No PDF stored"}
                        </span>
                      </td>
                      <td className="px-4 py-3">{fmtDate(j.journal_date)}</td>
                      <td className="px-4 py-3">{fmtDate(j.publication_date)}</td>
                      <td className="px-4 py-3 tabular-nums">
                        {j.entry_count?.toLocaleString()} <span className="text-xs text-mute">· {j.page_count?.toLocaleString()} pages</span>
                      </td>
                      <td className="px-4 py-3">
                        {fmtDate(j.opposition_deadline)}
                        {days !== null && (
                          <span className={`ml-2 text-xs ${days < 0 ? "text-mute" : "font-medium text-accent"}`}>
                            {days < 0 ? "passed" : `${days} days left`}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-start justify-end gap-3">
                          <Link href={`/trademark-watch/matches?journal=${j.journal_no}`} className={`${linkCls} py-1`}>Review matches →</Link>
                          {storedMb.has(j.id) && <DeletePdf journalId={j.id} journalNo={j.journal_no} sizeMb={storedMb.get(j.id)!} />}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </main>
  );
}
