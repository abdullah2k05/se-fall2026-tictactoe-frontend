# Final Task — Muhammad Abdullah (BSDSF24A020), Coordinator

## Task

**Review and merge the final PRs, run the final checklist on `main`, and decide how Monday's demo runs.**

## Steps

1. **Track the PRs** (by Sunday 2027-01-03):
   - [ ] Moawiz: `sipra/live-integration` (live-integration report)
   - [ ] Umar: `umar/ui-verification` (UI verification + screenshots)
   - [ ] Musab: `musab/d5-reconcile-demo` (D5 addendum + `final_tasks/DEMO_SCRIPT.md`)
   - [ ] Abdullah Rashid: `rashid/docs-final` (README + PHASES)

   Before merging each one: CI-style checks pass locally (`npm test`, `npx tsc --noEmit`, `npm run build`), only the listed files changed, and no `.env.local`, secrets, `coverage/`, `dist/` or `node_modules/`.

   Suggested merge order: Moawiz → Umar → Musab → Abdullah Rashid (the README links to the others' files).

2. **Final checklist.** Once everything is merged, work through section 9 of `integration_assignments/INTEGRATION_COORDINATION.md` on a **fresh clone** of `main`, and tick it.

3. **Demo decision.** If Moawiz reports the live backend works, demo with it and keep the local-only mode as a fallback. If not, demo local-only and use his report to explain why.

4. **Rehearsal.** Saturday or Sunday, everyone runs through `final_tasks/DEMO_SCRIPT.md` once, on the laptop that will be used Monday.

5. **Clean up.** Make sure `git status` on the demo machine is clean. **Do not delete any branch.** `sipra_work` and `sipra/testing` hold commits that are not in `main`'s history (they are also tagged `archive/sipra-work` and `archive/sipra-testing`). The commit history is our record of the time we put in.
