/** The sort menu shared by Found, Interested, Applied, Interview and Passed. Pure, so it can be tested. */
export const SORTS = [
  { id: "recent", label: "Recently updated" },
  { id: "best", label: "Best match" },
  { id: "posted_new", label: "Newest posted" },
  { id: "posted_old", label: "Oldest posted" },
  { id: "found_new", label: "Last found by MyJoby" },
  { id: "found_old", label: "First found by MyJoby" },
  { id: "pay_high", label: "Highest pay" },
  { id: "pay_low", label: "Lowest pay" },
  { id: "title", label: "Job title A to Z" },
  { id: "company", label: "Company A to Z" },
] as const;

export type SortId = (typeof SORTS)[number]["id"];

export function isSortId(v: unknown): v is SortId {
  return SORTS.some((s) => s.id === v);
}

export interface SortRow {
  matchScore: number;
  topPick: boolean;
  /** When the job last moved in this section. */
  recentAt: Date;
  jobPosting: {
    title: string;
    company: string;
    postedAt: Date | null;
    fetchedAt: Date;
    salaryMin: number | null;
    salaryMax: number | null;
    salaryPeriod: string | null;
  };
}

const PER_YEAR: Record<string, number> = { hour: 2080, day: 260, week: 52, month: 12 };

/** Yearly pay, so $45/hr and $90K compare fairly. ponytail: CAD and USD count the same; convert if mixed lists matter. */
export function yearlyPay(p: SortRow["jobPosting"]): number | null {
  const n = p.salaryMax ?? p.salaryMin;
  return n === null ? null : n * (PER_YEAR[p.salaryPeriod || ""] ?? 1);
}

/** Jobs without a posted date or pay go last whichever way the list is sorted. */
function missingLast(a: number | null, b: number | null, dir: 1 | -1): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  return (a - b) * dir;
}

export function sortJobs<T extends SortRow>(rows: T[], sort: SortId): T[] {
  const recent = (a: T, b: T) => b.recentAt.getTime() - a.recentAt.getTime();
  const posted = (r: T) => r.jobPosting.postedAt?.getTime() ?? null;
  const found = (a: T, b: T) => b.jobPosting.fetchedAt.getTime() - a.jobPosting.fetchedAt.getTime();
  const by: Record<SortId, (a: T, b: T) => number> = {
    recent: (a, b) => Number(b.topPick) - Number(a.topPick),
    best: (a, b) => b.matchScore - a.matchScore,
    posted_new: (a, b) => missingLast(posted(a), posted(b), -1),
    posted_old: (a, b) => missingLast(posted(a), posted(b), 1),
    found_new: found,
    found_old: (a, b) => found(b, a),
    pay_high: (a, b) => missingLast(yearlyPay(a.jobPosting), yearlyPay(b.jobPosting), -1),
    pay_low: (a, b) => missingLast(yearlyPay(a.jobPosting), yearlyPay(b.jobPosting), 1),
    title: (a, b) => a.jobPosting.title.localeCompare(b.jobPosting.title),
    company: (a, b) => a.jobPosting.company.localeCompare(b.jobPosting.company),
  };
  return [...rows].sort((a, b) => by[sort](a, b) || recent(a, b));
}
