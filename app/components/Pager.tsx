"use client";

/** Page numbers to show: first, last, and a window around the current page. */
function pageWindow(current: number, total: number): (number | "…")[] {
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/** Page buttons and "Showing 1-5 of 40 jobs". */
export function Pager({ page, totalPages, total, size, onGo }: { page: number; totalPages: number; total: number; size: number; onGo: (n: number) => void }) {
  if (total === 0) return null;
  return (
    <div className="jb-pager-row">
      {totalPages > 1 && (
        <nav className="jb-pager" aria-label="Pages">
          <button disabled={page <= 1} onClick={() => onGo(page - 1)} aria-label="Previous page">
            &lsaquo;
          </button>
          {pageWindow(page, totalPages).map((n, i) =>
            n === "…" ? (
              <span key={`gap-${i}`}>…</span>
            ) : (
              <button key={n} className={n === page ? "on" : ""} onClick={() => onGo(n)} aria-current={n === page ? "page" : undefined}>
                {n}
              </button>
            )
          )}
          <button disabled={page >= totalPages} onClick={() => onGo(page + 1)} aria-label="Next page">
            &rsaquo;
          </button>
        </nav>
      )}
      <span className="jb-muted">
        Showing {(page - 1) * size + 1}&ndash;{Math.min(page * size, total)} of {total} {total === 1 ? "job" : "jobs"}
      </span>
    </div>
  );
}
