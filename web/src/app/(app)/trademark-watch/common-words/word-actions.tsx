"use client";

import { useState, useTransition } from "react";
import { setWordStatus, type WordStatus } from "./actions";

export function WordActions({ word, status }: { word: string; status: WordStatus }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const set = (s: WordStatus) => start(async () => {
    setError(null);
    const res = await setWordStatus(word, s);
    if (res.error) setError(res.error);
  });

  const btn = "rounded border px-2 py-0.5 text-xs font-medium transition disabled:opacity-50";
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1">
      {status !== "approved" && (
        <button disabled={pending} onClick={() => set("approved")}
          className={`${btn} border-success/40 text-success hover:bg-success hover:text-white`}>Approve</button>
      )}
      {status !== "rejected" && (
        <button disabled={pending} onClick={() => set("rejected")}
          className={`${btn} border-line text-graphite hover:bg-stone`}>Reject</button>
      )}
      {status !== "collecting" && (
        <button disabled={pending} onClick={() => set("collecting")}
          className={`${btn} border-line text-mute hover:bg-stone`}>Undo</button>
      )}
      {error && <span className="w-full text-right text-[11px] text-danger">{error}</span>}
    </span>
  );
}
