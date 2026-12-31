import { db } from "./db";
import { dropRepeats } from "./deck";

/**
 * The jobs still waiting for a decision, best match first, minus repeats of
 * jobs the user already acted on under a different posting ID (sources
 * re-issue listings). The swipe deck, the Found list, the Found count and the
 * "new jobs" messages all use this one list, so their numbers always agree.
 */
export async function foundJobs(userId: string) {
  const names = { title: true, company: true };
  const [candidates, acted] = await Promise.all([
    db.application.findMany({
      where: { userId, status: "suggested", swipe: null },
      select: { id: true, jobPostingId: true, jobPosting: { select: names } },
      orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }],
    }),
    db.application.findMany({
      where: { userId, status: { not: "suggested" } },
      select: { jobPosting: { select: names } },
    }),
  ]);
  return dropRepeats(
    candidates.map((a) => ({ id: a.id, jobPostingId: a.jobPostingId, ...a.jobPosting })),
    acted.map((a) => a.jobPosting)
  );
}
