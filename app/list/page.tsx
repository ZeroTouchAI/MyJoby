"use client";
import ClearAllButton from "../components/ClearAllButton";

import { useState } from "react";
import { refreshFrame } from "../components/AppFrame";
import { JobLogo, LocationLine, MatchRing } from "../components/jobui";
import { InfoButton, JobDesc, JobDetailsModal, PostedLines } from "../components/JobInfo";
import type { InfoCard } from "../components/JobInfo";
import { useJobList } from "../components/useJobList";

/** Posted within the last two days. */
function isNew(iso: string): boolean {
  return Date.now() - new Date(iso).getTime() < 2 * 86_400_000;
}

export default function ListPage() {
  const list = useJobList("found", 5);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [details, setDetails] = useState<InfoCard | null>(null);

  async function swipe(card: InfoCard, dir: "right" | "left") {
    setBusyId(card.id);
    setError(null);
    try {
      const res = await fetch("/api/swipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: card.id, dir }),
      });
      if (!res.ok && res.status !== 409) throw new Error(String(res.status));
      refreshFrame();
      await list.reload();
    } catch {
      setError("Couldn't save that. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="jb-page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div>
          <h1>Found Jobs</h1>
          <p>Search and sort the jobs you haven&apos;t swiped on yet. The details match the swipe deck.</p>
        </div>
        <ClearAllButton
          view="found"
          count={list.all}
          what="found jobs"
          onDone={list.reload}
        />
      </div>

      {list.bar}

      {(error || list.error) && <div className="jb-error">{error || list.error}</div>}
      {list.loading && <div className="jb-empty-row">Loading your matches...</div>}

      {list.empty && (
        <div className="jb-empty-row">
          <b>Nothing left to swipe.</b> New jobs arrive after the next sync, or add more searches in{" "}
          <a href="/jobs" className="jb-link">
            Add/Edit Jobs
          </a>
          .
        </div>
      )}
      {list.noMatches && <div className="jb-empty-row">No jobs fit that search.</div>}

      <div className="jb-rows">
        {list.items.map((c) => (
          <div className="jb-row" key={c.id}>
            <JobLogo company={c.company} logoUrl={c.logoUrl} />
            <div className="jb-row-main">
              <div className="jb-row-title">
                {c.title}
                {isNew(c.postedAt) && <span className="jb-new">NEW</span>}
              </div>
              <div className="jb-row-sub">{c.company}</div>
            </div>
            <div className="jb-row-info">
              <LocationLine location={c.location} mode={c.workMode ?? (c.remote ? "remote" : null)} />
              <span className="jb-row-pay">{c.salaryText || <span className="jb-muted">Pay not listed</span>}</span>
              <PostedLines card={c} />
              <JobDesc text={c.summary} />
              <div className="jb-row-skills">
                {c.keywordsMatched.length > 0
                  ? `Matches your skills: ${c.keywordsMatched.slice(0, 3).join(", ")}`
                  : "Few skills overlap with your resume."}
              </div>
            </div>
            <div className="jb-ringcol">
              <MatchRing score={c.matchScore} size={50} />
              <InfoButton onClick={() => setDetails(c)} />
            </div>
            <div className="jb-row-actions">
              <button
                className="jb-btn jb-btn-blue jb-btn-sm"
                disabled={busyId === c.id}
                onClick={() => swipe(c, "right")}
              >
                Interested
              </button>
              <button
                className="jb-btn jb-btn-red jb-btn-sm"
                disabled={busyId === c.id}
                onClick={() => swipe(c, "left")}
              >
                Pass
              </button>
            </div>
          </div>
        ))}
      </div>

      {list.pager}

      {details && <JobDetailsModal card={details} onClose={() => setDetails(null)} />}
    </div>
  );
}
