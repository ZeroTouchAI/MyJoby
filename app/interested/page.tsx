"use client";
import ClearAllButton from "../components/ClearAllButton";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { refreshFrame } from "../components/AppFrame";
import { JobLogo, LocationLine } from "../components/jobui";
import { Dots, openApplication, useMaterials } from "../components/materials";
import AnswersModal from "../components/AnswersModal";
import { BriefcaseI } from "../components/jbicons";
import { JobDesc, JobInfoButton, PostedLines } from "../components/JobInfo";
import { courseLink } from "../../lib/affiliates";
import { useJobList } from "../components/useJobList";
import type { JobItem } from "../components/useJobList";
import { gmailDraft } from "../../lib/gmailDraft";

const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);

export default function InterestedPage() {
  const list = useJobList("interested", 4);
  const { items, stale } = list;
  const focused = useRef(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [answersFor, setAnswersFor] = useState<JobItem | null>(null);

  // ?job=<id> (from a "Did you apply" reminder): open the page that job is on, scroll to it, and light it up.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("job");
    if (!id || focused.current || !items.some((i) => i.id === id)) return;
    focused.current = true;
    setFocusId(id);
    setTimeout(() => document.getElementById(`job-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
    setTimeout(() => setFocusId(null), 4000);
  }, [items]);

  const materials = useMaterials(() => {
    list.reload();
  });

  async function setStatus(id: string, status: string) {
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
      setError("Couldn't update that job. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="jb-page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div>
        <h1>Interested Jobs</h1>
        <p>
          These are the jobs you&apos;re interested in. Generate your documents, finish the
          application on the employer&apos;s page, then mark it applied and it moves to Applied. MyJoby never
          submits for you.
        </p>
        </div>
        <ClearAllButton view="interested" count={list.all} what="interested jobs" onDone={list.reload} />
      </div>

      {(error || list.error || materials.error) && <div className="jb-error">{error || list.error || materials.error}</div>}
      {stale > 0 && (
        <div className="jb-nudge">
          <b>Don&apos;t forget to apply.</b> You saved {stale} job{stale === 1 ? "" : "s"} 3 or more days ago.
          Postings often close within a few weeks.
        </div>
      )}
      {list.bar}
      {list.noMatches && <div className="jb-empty-row">No jobs fit that search.</div>}
      {list.loading && <div className="jb-empty-row">Loading…</div>}

      {list.empty && (
        <div className="jb-empty-row">
          No jobs waiting. Swipe right on a job to add it here.{" "}
          <Link href="/dashboard" className="jb-link">
            Start swiping
          </Link>
        </div>
      )}

      {items.map((item) => (
        <article className={`jb-job${focusId === item.id ? " jb-job-focus" : ""}`} id={`job-${item.id}`} key={item.id}>
          <div className="jb-job-top">
            <JobLogo company={item.company} logoUrl={item.logoUrl} size={52} />
            <div className="jb-job-main">
              <div className="jb-row-title">
                {item.topPick && <span className="jb-star" title="Top pick">★</span>}
                {item.title}
              </div>
              <div className="jb-row-sub">{item.company}</div>
              <div className="jb-job-meta">
                <LocationLine location={item.location} mode={item.workMode ?? (item.remote ? "remote" : null)} />
                <span className="jb-job-pay">
                  <BriefcaseI width={14} height={14} />
                  {item.salaryText || "Pay not listed"}
                </span>
                <span className="jb-muted">
                  {item.matchScore}% match · {item.applyModeLabel} · {item.sourceLabel}
                </span>
              </div>
              <PostedLines card={item} savedAt={item.savedAt} />
              <JobDesc text={item.summary} />
              {daysSince(item.savedAt) >= 3 && <span className="jb-stale">Waiting {daysSince(item.savedAt)} days: apply soon</span>}
              {item.keywordsMissing.length > 0 && (
                <div className="jb-gap">
                  <span>Not on your resume yet:</span>
                  {item.keywordsMissing.map((k) => (
                    <a key={k} href={courseLink(k)} target="_blank" rel="noreferrer" title={`Find a course on ${k}`}>
                      {k} <small>Learn &rarr;</small>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="jb-job-actions">
            {(() => {
              const busy = materials.generatingId === item.id;
              const again = item.status === "drafted" ? "Regenerate" : "Generate";
              return (
                <>
                  <button className="jb-btn jb-btn-primary" disabled={busy} onClick={() => materials.generate(item, false)}>
                    {busy && !materials.withCover ? <>Generating<Dots /></> : `${again} Resume`}
                  </button>
                  <button className="jb-btn jb-btn-primary" disabled={busy} onClick={() => materials.generate(item, true)}>
                    {busy && materials.withCover ? <>Generating<Dots /></> : `${again} Resume + Cover Letter`}
                  </button>
                </>
              );
            })()}
            {item.applyUrl && (
              <a
                className="jb-btn jb-btn-blue"
                href={item.applyUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => openApplication(item.applyUrl!, e)}
              >
                Open Application
              </a>
            )}
            {item.applyEmail && (
              <a
                className="jb-btn jb-btn-blue"
                href={gmailDraft(item.applyEmail, item.title, item.company)}
                target="_blank"
                rel="noreferrer"
                title={`Opens a ready-made email to ${item.applyEmail} in your Gmail`}
              >
                Email in Gmail
              </a>
            )}
            {!item.applyUrl && !item.applyEmail && <span className="jb-muted">No apply link listed</span>}
            <button
              className="jb-btn jb-btn-green"
              disabled={busyId === item.id}
              onClick={() => setStatus(item.id, "applied")}
            >
              Mark as Applied
            </button>
            <button className="jb-btn jb-btn-amber" onClick={() => setAnswersFor(item)}>
              Open Saved Answers
            </button>
            <button
              className="jb-btn jb-btn-outline jb-btn-danger"
              disabled={busyId === item.id}
              onClick={() => setStatus(item.id, "rejected")}
            >
              Pass
            </button>
            <JobInfoButton card={item} />
          </div>
        </article>
      ))}
      {list.pager}

      {answersFor && (
        <AnswersModal jobTitle={answersFor.title} company={answersFor.company} onClose={() => setAnswersFor(null)} />
      )}

      {materials.modal}
    </div>
  );
}
