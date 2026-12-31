"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SORTS } from "../../lib/jobSort";
import type { SortId } from "../../lib/jobSort";
import type { InfoCard } from "./JobInfo";
import { PinI, SearchI, TagI } from "./jbicons";
import { Pager } from "./Pager";

/** A job as /api/queue sends it. */
export interface JobItem extends InfoCard {
  status: string;
  topPick: boolean;
  applyUrl: string | null;
  applyEmail: string | null;
  appliedAt: string | null;
  savedAt: string;
}

interface Result {
  items: JobItem[];
  total: number;
  all: number;
  stale: number;
  page: number;
  totalPages: number;
}

const EMPTY = { q: "", loc: "", kw: "" };

/**
 * One section's jobs with its search boxes, sort menu and page buttons.
 * Found, Interested, Applied, Interview and Passed all use it.
 */
export function useJobList(view: string, size: number, status: string | null = null) {
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState(EMPTY);
  const [sort, setSort] = useState<SortId>(view === "found" ? "best" : "recent");
  const [page, setPage] = useState(1);
  const latest = useRef(0); // only the newest request may update the page
  const jobParam = useRef(true); // ?job=<id> picks the page once, on the first load

  const load = useCallback(async () => {
    const mine = ++latest.current;
    setError(null);
    try {
      const params = new URLSearchParams({ view, size: String(size), page: String(page), sort });
      if (status) params.set("status", status);
      for (const [k, v] of Object.entries(filters)) if (v.trim()) params.set(k, v.trim());
      const job = jobParam.current && new URLSearchParams(window.location.search).get("job");
      if (job) params.set("job", job);
      const res = await fetch(`/api/queue?${params}`);
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as Result;
      if (mine !== latest.current) return;
      jobParam.current = false;
      setData(next);
      setPage(next.page);
    } catch {
      if (mine === latest.current) setError("Couldn't load your jobs. Try again.");
    }
  }, [view, size, status, filters, sort, page]);

  useEffect(() => {
    const t = setTimeout(load, latest.current === 0 ? 0 : 250);
    return () => clearTimeout(t);
  }, [load]);

  const set = (change: Partial<typeof EMPTY>) => {
    setFilters((f) => ({ ...f, ...change }));
    setPage(1);
  };
  const searching = Object.values(filters).some((v) => v.trim());

  const box = (key: keyof typeof EMPTY, label: string, Icon: typeof SearchI) => (
    <label className="jb-input">
      <Icon width={16} height={16} />
      <input type="text" aria-label={label} placeholder={`${label}...`} value={filters[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );

  const bar = data && (data.all > 0 || searching) && (
    <div className="jb-searchbar" role="search">
      {box("q", "Job title or company", SearchI)}
      {box("loc", "City or region", PinI)}
      {box("kw", "Any word in the posting", TagI)}
      <select
        className="jb-select"
        aria-label="Sort by"
        value={sort}
        onChange={(e) => {
          setSort(e.target.value as SortId);
          setPage(1);
        }}
      >
        {SORTS.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
      {searching && (
        <button className="jb-btn jb-btn-outline" onClick={() => set(EMPTY)}>
          Clear search
        </button>
      )}
    </div>
  );

  const pager = data && (
    <Pager
      page={data.page}
      totalPages={data.totalPages}
      total={data.total}
      size={size}
      onGo={(n) => {
        setPage(n);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
    />
  );

  return {
    items: data?.items ?? [],
    all: data?.all ?? 0,
    stale: data?.stale ?? 0,
    loading: !data && !error,
    /** The section itself is empty (not just this search). */
    empty: !!data && data.all === 0,
    noMatches: !!data && data.all > 0 && data.total === 0,
    error,
    bar,
    pager,
    reload: load,
    /** For Applied's tabs: a new tab starts at page 1. */
    toFirstPage: () => setPage(1),
  };
}
