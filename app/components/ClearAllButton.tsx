"use client";

import { useState } from "react";
import { refreshFrame } from "./AppFrame";
import ConfirmDialog from "./ConfirmDialog";

/**
 * "Clear all" for one section (Found, Interested, Applied and its filters,
 * Passed). Cleared jobs are hidden everywhere and never come back in the job
 * search. `count` is every job in the section, not just the ones a search shows.
 */
export default function ClearAllButton({
  view,
  status,
  count,
  what,
  onDone,
}: {
  view: string;
  status?: string | null;
  count: number;
  what: string;
  onDone: () => void;
}) {
  const [asking, setAsking] = useState(false);

  async function clear() {
    const params = new URLSearchParams({ view });
    if (status) params.set("status", status);
    const res = await fetch(`/api/queue?${params}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) throw new Error("Couldn't clear the list. Try again.");
    onDone();
    refreshFrame();
  }

  return (
    <>
      {count > 0 && (
        <button className="jb-btn jb-btn-outline jb-btn-danger" onClick={() => setAsking(true)}>
          Clear all
        </button>
      )}
      {asking && (
        <ConfirmDialog
          title={`Clear all ${what}?`}
          text={`This clears ${count === 1 ? "the 1 job" : `all ${count} jobs`} here, including any your search is hiding. It can't be undone.`}
          action="Clear all"
          onConfirm={clear}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}
