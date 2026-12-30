import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../lib/auth";
import { db } from "../../../lib/db";
import { dropRepeats } from "../../../lib/deck";
import { richCard } from "../../../lib/cardInfo";

const WINDOW_MS = 24 * 60 * 60 * 1000;
const DEFAULT_BATCH = 100;
const MAX_BATCH = 200;

/** Optional daily cap. 0 (the default) means the whole deck is available. */
const DAILY_CAP = Number(process.env.DAILY_DECK_SIZE) > 0 ? Number(process.env.DAILY_DECK_SIZE) : 0;

/**
 * The swipe deck: the user's unswiped matches, best first. By default the
 * whole deck is available; the page asks for it in batches and loads the next
 * batch as the stack runs low. `?limit=` sets the batch size (max 200).
 * Set DAILY_DECK_SIZE to bring back a per-24-hours cap.
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = (session.user as { id: string }).id;

  const wanted = Math.floor(Number(req.nextUrl.searchParams.get("limit")) || DEFAULT_BATCH);
  const batch = Math.max(1, Math.min(MAX_BATCH, wanted));

  const since = new Date(Date.now() - WINDOW_MS);
  const swipedToday = await db.application.count({
    where: { userId, swipedAt: { gte: since } },
  });

  // Every unswiped match, names only, minus repeats of jobs the user already acted on under a different
  // posting ID (sources re-issue listings). `remaining` counts these, never the hidden repeats: counting
  // the repeats made the page ask for "more" forever.
  const names = { title: true, company: true };
  const [candidates, acted] = await Promise.all([
    db.application.findMany({
      where: { userId, status: "suggested", swipe: null },
      select: { id: true, jobPosting: { select: names } },
      orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }],
    }),
    db.application.findMany({
      where: { userId, status: { not: "suggested" } },
      select: { jobPosting: { select: names } },
    }),
  ]);
  const fresh = dropRepeats(
    candidates.map((a: (typeof candidates)[number]) => ({ id: a.id, ...a.jobPosting })),
    acted.map((a: (typeof acted)[number]) => a.jobPosting)
  );
  const left = fresh.length;

  const capLeft = DAILY_CAP > 0 ? Math.max(0, DAILY_CAP - swipedToday) : Infinity;
  const ids = fresh.slice(0, Math.min(batch, capLeft)).map((f) => f.id);
  const apps = ids.length
    ? await db.application.findMany({ where: { id: { in: ids }, userId }, include: { jobPosting: true } })
    : [];
  apps.sort((a: { id: string }, b: { id: string }) => ids.indexOf(a.id) - ids.indexOf(b.id));

  return NextResponse.json({
    cards: apps.map((a: (typeof apps)[number]) => richCard(a)),
    remaining: left,
    dailyLimit: DAILY_CAP,
    swipedToday,
  });
}
