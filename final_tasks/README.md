# Final Tasks Before Evaluation — Group 05

**Prepared:** 2026-12-31 by Muhammad Abdullah (coordinator)
**Evaluation:** Monday 2027-01-04
**Deadline for these tasks:** Sunday 2027-01-03, 18:00. Open your PR by then so there is time to review and merge.

## Status update — 2026-12-31 evening

| Task | Owner | Status |
|---|---|---|
| Live backend integration | Muhammad Moawiz Sipra | **Done**, PR #7. Report in `integration_assignments/` |
| UI and accessibility check | Muhammad Umar Shafiq | **Done**, PR #6. Report and screenshots in `integration_assignments/` |
| D5 addendum + demo script | Musab Tahir | **Written by Muhammad Abdullah** on 2026-12-31 because the deadline was close: `Deliverables/SE_Deliverable_D5_Group_05_Addendum.pdf` and [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md). Musab still needs to read both and rehearse his part of the demo (steps 3 and 4) |
| README + PHASES rewrite | Abdullah Rashid | **Written by Muhammad Abdullah** on 2026-12-31. Abdullah Rashid still needs to read the README and rehearse his part of the demo (step 5) |
| Final checklist and fixes | Muhammad Abdullah | **Done**: [`FINAL_VERIFICATION.md`](FINAL_VERIFICATION.md). Two sync bugs fixed, `.gitignore` fixed |

**What everyone still has to do before Monday:** read [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md), rehearse your own step once on the demo laptop, and know the short answers in "Likely questions".

## Where the project stood when the tasks were assigned

All four integration assignments in `integration_assignments/` are **done and merged** (PRs #2, #3, #4 and Sipra's backend records commit). On `main`:

- `npx tsc --noEmit` is clean.
- `npm test`: 151/151 frontend tests pass.
- `npm run build` succeeds.
- Backend `npm test` (inside `backend/`): 361/361 tests pass.
- D1–D6 are all in `Deliverables/`.

What is left is **verification that only a person can do** (live backend, screen sizes, keyboard), plus **documents that are out of date** with the code. Nobody has to write a new feature.

## Who does what

| Member | File | Task | Size |
|---|---|---|---|
| Muhammad Moawiz Sipra | [`moawiz_sipra.md`](moawiz_sipra.md) | Run the frontend and backend together against a real MongoDB database, then write up the results | Largest |
| Muhammad Umar Shafiq | [`umar_shafiq.md`](umar_shafiq.md) | Check screen widths, keyboard use and contrast by hand, and fix any problems in the styles | Medium |
| Musab Tahir | [`musab_tahir.md`](musab_tahir.md) | Reconcile D5 with the endpoints and fields we actually used, and write the demo script | Medium |
| Abdullah Rashid | [`abdullah_rashid.md`](abdullah_rashid.md) | Rewrite `README.md` and `PHASES.md` so they describe the finished app | Small–medium |
| Muhammad Abdullah | [`muhammad_abdullah.md`](muhammad_abdullah.md) | Review and merge the PRs, run the final checklist, decide how Monday's demo runs | Coordinator |

## Rules (same as before)

1. `git checkout main && git pull` first, then create your own branch (the names are in each file).
2. Change **only** the files listed in your task. If something outside your files is broken, report it to the coordinator. Do not fix it yourself.
3. Before opening a PR, run `npm test`, `npx tsc --noEmit` and `npm run build`. All three must pass.
4. Open a PR into `main`. Do not merge it yourself.
5. Never commit `.env.local`, passwords, the MongoDB connection string, `node_modules/`, `coverage/` or `dist/`.
6. When you finish, post the "Completion report" from your file in the group chat.

## Order

```
Moawiz (live backend) ──┐
Umar   (UI checks)    ──┼──> Abdullah Rashid (README uses their results) ──> Coordinator final checklist
Musab  (D5 + demo)    ──┘
```

Moawiz, Umar and Musab can start straight away. Abdullah Rashid can start too, but should leave space for the live-backend results and fill them in once Moawiz reports.
