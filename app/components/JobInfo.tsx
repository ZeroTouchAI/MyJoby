"use client";

import { useEffect, useRef, useState } from "react";
import { JobLogo, LocationLine, MatchRing } from "./jobui";
import { BriefcaseI } from "./jbicons";

/** What both the swipe deck and the list view know about a job. */
export interface InfoCard {
  id: string;
  matchScore: number;
  keywordsMatched: string[];
  keywordsMissing: string[];
  title: string;
  company: string;
  location: string | null;
  remote: boolean;
  workMode: string | null;
  sourceLabel: string;
  attribution: string | null;
  applyModeLabel: string;
  applyUrl?: string | null;
  summary: string;
  details?: string;
  postedAt: string;
  postedExact?: boolean;
  addedAt?: string;
  salaryText: string | null;
  logoUrl: string | null;
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
}

function ago(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 60) return `${days} days ago`;
  return `${Math.round(days / 30)} months ago`;
}

/** Posted date from the employer, in bold, and the date MyJoby found the job (bold when there is no posted date). */
export function PostedLines({ card, savedAt }: { card: Pick<InfoCard, "postedAt" | "postedExact" | "addedAt">; savedAt?: string }) {
  const exact = card.postedExact !== false;
  return (
    <div className="jb-posted">
      {exact ? (
        <b>
          Posted {fmtDate(card.postedAt)} ({ago(card.postedAt)})
        </b>
      ) : (
        <span>Posted date not listed</span>
      )}
      {card.addedAt && (exact ? <span>Found by MyJoby {fmtDate(card.addedAt)}</span> : <b>Found by MyJoby {fmtDate(card.addedAt)}</b>)}
      {savedAt && <span>You saved it {fmtDate(savedAt)} ({ago(savedAt)})</span>}
    </div>
  );
}

/** A few lines of the job description. */
export function JobDesc({ text }: { text: string }) {
  return text ? <p className="jb-desc">{text}</p> : null;
}

export function InfoButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="jb-info-btn" aria-label="Show details about this post" title="Details" onClick={onClick}>
      i
    </button>
  );
}

/** The "i" in the bottom-right corner of a listing, with the pop-up it opens. */
export function JobInfoButton({ card }: { card: InfoCard }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <InfoButton onClick={() => setOpen(true)} />
      {open && <JobDetailsModal card={card} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The details pop-up for one job, with the full description. */
export function JobDetailsModal({ card, onClose }: { card: InfoCard; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [full, setFull] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  useEffect(() => {
    let live = true;
    fetch(`/api/jobs/${card.id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => live && setFull(d.description))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [card.id]);

  return (
    <dialog
      ref={ref}
      className="modal-card jb-dialog jb-details"
      aria-label={`${card.title} at ${card.company}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div>
        <div className="modal-header">
          <h2>About this job</h2>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>

        <div className="jb-details-head">
          <JobLogo company={card.company} logoUrl={card.logoUrl} size={52} />
          <div className="jb-details-title">
            <b>{card.title}</b>
            <span>{card.company}</span>
          </div>
          <MatchRing score={card.matchScore} size={58} />
        </div>

        <div className="jb-details-lines">
          <LocationLine location={card.location} mode={card.workMode ?? (card.remote ? "remote" : null)} />
          <span className="jb-job-pay">
            <BriefcaseI width={14} height={14} />
            {card.salaryText || "Pay not listed"}
          </span>
          <PostedLines card={card} />
        </div>

        <p className="jb-details-summary">{full || card.details || card.summary}</p>
        {failed && <div className="jb-muted">Couldn&apos;t load the full description. Open the posting to read the rest.</div>}

        {card.keywordsMatched.length > 0 && (
          <div className="jb-details-skills">
            <b>Matches your skills:</b> {card.keywordsMatched.join(", ")}
          </div>
        )}
        {card.keywordsMissing.length > 0 && (
          <div className="jb-details-miss">Not on your resume: {card.keywordsMissing.join(", ")}</div>
        )}
        <div className="jb-muted" style={{ marginTop: 10 }}>
          {card.sourceLabel}
          {card.applyModeLabel ? ` \u00b7 ${card.applyModeLabel}` : ""}
          {card.attribution ? ` \u00b7 ${card.attribution}` : ""}
        </div>

        {card.applyUrl && (
          <a className="jb-btn jb-btn-primary jb-btn-block" style={{ marginTop: 16 }} href={card.applyUrl} target="_blank" rel="noreferrer">
            Open the posting &rarr;
          </a>
        )}
      </div>
    </dialog>
  );
}
