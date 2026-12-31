import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../lib/auth";
import { richCard } from "../../../lib/cardInfo";
import { db } from "../../../lib/db";
import { PASSED } from "../../../lib/deck";
import { foundJobs } from "../../../lib/found";
import { isSortId, sortJobs } from "../../../lib/jobSort";

// Every section, and Applied's filter tabs. "Clear all" empties exactly what the section shows.
const SECTIONS: Record<string, string[]> = {
  found: ["suggested"],
  interested: ["queued", "drafted"], // swiped right/up, not applied yet
  applied: ["applied", "interview", "offer"],
  "applied:applied": ["applied"],
  "applied:interview": ["interview", "offer"],
  "applied:offer": ["offer"],
  passed: PASSED,
};

function sectionOf(params: URLSearchParams): { view: string; statuses: string[] | undefined } {
  const view = params.get("view") || "";
  const status = params.get("status");
  const key = status ? `${view}:${status}` : view;
  return { view, statuses: Object.hasOwn(SECTIONS, key) ? SECTIONS[key] : undefined };
}

const has = (text: string) => ({ contains: text, mode: "insensitive" as const });

/**
 * One page of a section. `view` (and `status` for Applied's tabs) picks it.
 * Filters: `q` job title or company, `loc` city or region, `kw` words anywhere
 * in the posting. `sort` is an id from lib/jobSort.ts. `page` and `size` page
 * the result; `job` opens the page that job is on instead.
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = (session.user as { id: string }).id;
  const params = req.nextUrl.searchParams;
  const { view, statuses } = sectionOf(params);
  if (!statuses) return NextResponse.json({ error: "Unknown section" }, { status: 400 });

  const text = (name: string) => (params.get(name) || "").trim().slice(0, 200);
  const q = text("q");
  const loc = text("loc");
  const words = text("kw").split(/\s+/).filter(Boolean).slice(0, 10);
  const sortParam = params.get("sort");
  const sort = isSortId(sortParam) ? sortParam : view === "found" ? "best" : "recent";
  const size = Math.max(1, Math.min(50, Math.floor(Number(params.get("size"))) || 5));

  const section = { userId, status: { in: statuses } };
  const staleBefore = new Date(Date.now() - 3 * 86_400_000);
  const [found, matching, sectionCount, stale] = await Promise.all([
    view === "found" ? foundJobs(userId) : null,
    db.application.findMany({
      where: {
        ...section,
        jobPosting: {
          AND: [
            ...(q ? [{ OR: [{ title: has(q) }, { company: has(q) }] }] : []),
            ...(loc ? [{ location: has(loc) }] : []),
            ...words.map((w) => ({
              OR: [{ title: has(w) }, { company: has(w) }, { location: has(w) }, { rawText: has(w) }],
            })),
          ],
        },
      },
      select: {
        id: true,
        matchScore: true,
        topPick: true,
        swipedAt: true,
        createdAt: true,
        updatedAt: true,
        jobPosting: {
          select: { title: true, company: true, postedAt: true, fetchedAt: true, salaryMin: true, salaryMax: true, salaryPeriod: true },
        },
      },
    }),
    db.application.count({ where: section }),
    // Saved 3 or more days ago and still not applied for.
    view === "interested"
      ? db.application.count({
          where: { ...section, OR: [{ swipedAt: { lte: staleBefore } }, { swipedAt: null, createdAt: { lte: staleBefore } }] },
        })
      : 0,
  ]);

  const visible = found && new Set(found.map((f) => f.id));
  const rows = sortJobs(
    matching
      .filter((r) => !visible || visible.has(r.id))
      .map((r) => ({
        ...r,
        recentAt: view === "interested" ? r.swipedAt ?? r.createdAt : view === "found" ? r.createdAt : r.updatedAt,
      })),
    sort
  );

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / size));
  const at = params.get("job") ? rows.findIndex((r) => r.id === params.get("job")) : -1;
  const wanted = at >= 0 ? Math.floor(at / size) + 1 : Math.floor(Number(params.get("page"))) || 1;
  const page = Math.max(1, Math.min(totalPages, wanted));
  const ids = rows.slice((page - 1) * size, page * size).map((r) => r.id);

  const apps = await db.application.findMany({ where: { id: { in: ids }, userId }, include: { jobPosting: true } });
  apps.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));

  return NextResponse.json({
    items: apps.map((a) => ({
      ...richCard(a),
      status: a.status,
      topPick: a.topPick,
      applyEmail: a.jobPosting.applyEmail,
      appliedAt: a.appliedAt ? a.appliedAt.toISOString() : null,
      savedAt: (a.swipedAt ?? a.createdAt).toISOString(),
    })),
    total, // jobs that fit the search
    all: found ? found.length : sectionCount, // every job in the section, searched or not
    stale,
    page,
    totalPages,
  });
}

/**
 * Clear all for one section. The jobs are marked "cleared" (hidden
 * everywhere) rather than deleted, so the job search never brings them back.
 */
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { statuses } = sectionOf(req.nextUrl.searchParams);
  if (!statuses) {
    return NextResponse.json({ error: "Unknown section" }, { status: 400 });
  }
  const userId = (session.user as { id: string }).id;
  const { count } = await db.application.updateMany({
    where: { userId, status: { in: statuses } },
    data: { status: "cleared" },
  });
  return NextResponse.json({ cleared: count });
}
