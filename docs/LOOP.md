# How the loop is kept in bounds

One page on the four pieces that stop the agent loop from spending more than you meant. Background: PLAN.md section 1. From Foliage's docs/LOOP.md (same author, MIT).

- **The loop** (`loop/RUN.md`): one task per run. No scheduled task starts it until the owner says so. Step 1 is the guard.
- **The guard** (`node scripts/guard.mjs`): costs no tokens. Prints `GO` or `STOP <reason>` and always exits 0, so the run reads the word, not the exit code. `--why` also prints the numbers it used.
- **The limits** (`loop/limits.json`): `runsPerDay`, `tokensPerWeek`, `usagePercentStop`. Edit the numbers to change the pace.
- **The status-line script** (`scripts/usage-statusline.mjs`): set it as Claude Code's status-line command. It writes the 5-hour and weekly usage figures to `loop/usage.json` (git-ignored) each time the status line is drawn.

## What stops a run

In this order: a review gate open in `loop/BOARD.md` (`**Gate:** open`); no task lines under Queue; the last seven days of `loop/LOG.md` adding up to `tokensPerWeek`; today's logged runs reaching `runsPerDay`; a fresh `loop/usage.json` (under 2 hours old) whose weekly figure is at or over `usagePercentStop`.

## What the guard reads from the log

Lines that start with a date (`2026-11-21 · ...`). A token figure on the line (`186k tokens`, `2.8M`, `213,000 tokens`) counts toward the week; lines without one add nothing, so each run must log its subagent token count. A line counts as a run today if it names a task (`T-123`) and is not a `no-op`. A summary line that repeats earlier figures (such as "about 2.8M in 13 runs") is counted too: write totals without a date at the start, or leave them out, if that is not wanted.

## Caveat

It is untested whether an unattended scheduled run receives the usage figures. The status line only runs while an interactive session draws it, so `loop/usage.json` may be missing or stale in a scheduled run. The guard ignores the file if it is absent or older than two hours, and the token budget does not depend on it. Check in the first week whether `loop/usage.json` is ever fresh at run time.

## Review sheets

Not built yet. They come with M1, when there is rock to judge: fixed views of every rock each round, at walking height in Terrain's first canyon, with a reference photograph beside each (CC0 only, and only once the owner has said to list and fetch them). The script will be adapted from Foliage's `scripts/review-sheets.mjs`.
