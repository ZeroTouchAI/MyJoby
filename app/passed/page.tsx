"use client";
import ClearAllButton from "../components/ClearAllButton";

import { useState } from "react";
import Link from "next/link";
import { refreshFrame } from "../components/AppFrame";
import { JobLogo, LocationLine } from "../components/jobui";
import { JobDesc, JobInfoButton, PostedLines } from "../components/JobInfo";
import { useJobList } from "../components/useJobList";

export default function PassedPage() {
  const list = useJobList("passed", 8);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function move(id: string, status: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/jobs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error(String(res.status));
      await list.reload();
      refreshFrame();
    } catch {
      setError("Couldn't move that job. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="jb-page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div>
          <h1>Passed Jobs</h1>
          <p>Jobs you passed on. Changed your mind? Move one back to Interested.</p>
        </div>
        <ClearAllButton view="passed" count={list.all} what="passed jobs" onDone={list.reload} />
      </div>

      {list.bar}
      {(error || list.error) && <div className="jb-error">{error || list.error}</div>}
      {list.noMatches && <div className="jb-empty-row">No jobs fit that search.</div>}
      {list.loading && <div className="jb-empty-row">Loading…</div>}

      {list.empty && (
        <div className="jb-empty-row">
          You haven&apos;t passed on anything yet.{" "}
          <Link href="/dashboard" className="jb-link">
            Start swiping
          </Link>
        </div>
      )}

      <div className="jb-rows">
        {list.items.map((item) => (
          <div className="jb-row jb-row-passed" key={item.id}>
            <JobLogo company={item.company} logoUrl={item.logoUrl} />
            <div className="jb-row-main">
              <div className="jb-row-title">{item.title}</div>
              <div className="jb-row-sub">{item.company}</div>
            </div>
            <div className="jb-row-info">
              <LocationLine location={item.location} mode={item.workMode ?? (item.remote ? "remote" : null)} />
              <span className="jb-row-pay">{item.salaryText || <span className="jb-muted">Pay not listed</span>}</span>
              <PostedLines card={item} />
              <JobDesc text={item.summary} />
            </div>
            <div className="jb-row-actions">
              {item.applyUrl && (
                <a className="jb-btn jb-btn-outline jb-btn-sm" href={item.applyUrl} target="_blank" rel="noreferrer">
                  View
                </a>
              )}
              <button
                className="jb-btn jb-btn-primary jb-btn-sm"
                disabled={busyId === item.id}
                onClick={() => move(item.id, "queued")}
              >
                Move to Interested
              </button>
              <JobInfoButton card={item} />
            </div>
          </div>
        ))}
      </div>
      {list.pager}
    </div>
  );
}
