# Working on MyJoby

- **Always push live.** Every finished change goes live in the same session, without asking again: branch, pull request, wait for the checks, merge to `main` (Vercel deploys it), then confirm the live site shows the new version. Never merge with a failing check or build.
- Every change bumps the version in `package.json` and adds a `CHANGELOG.md` entry.
- Section order everywhere: Interested, Passed, Applied, Interview, Found.
