# Scheduling

## Why the lists stopped updating every 30 minutes

The `schedule` trigger on `Update Proxies` is set to every 30 minutes, but GitHub treats
scheduled workflows as best effort. Since late August 2026 it has been heavily throttling
them for small repositories: runs arrive hours late or are dropped entirely. Measured in
this repository (GitHub Actions API):

| Month    | Workflow runs |
| -------- | ------------- |
| 2026-07  | 3868 (from Jul 7) |
| 2026-08  | 5172          |
| 2026-09  | 189           |
| 2026-10  | 155           |
| 2026-11  | 104           |
| 2026-12  | 92            |

That is roughly 3 runs per day instead of 48 — hence updates only every ~5 hours.

## The fix: a wait-timer tick chain

GitHub's `workflow_dispatch` API is not throttled: dispatched runs start within seconds.
The 30-minute clock is now kept alive by [`workflows/schedule-tick.yml`](workflows/schedule-tick.yml):

1. A tick run starts and its job waits in the `proxy-tick` environment. The environment's
   **wait timer** holds the job for 30 minutes without using a runner (GitHub does not bill
   wait time).
2. When the timer expires, the tick job dispatches `update-proxies.yml` (which updates the
   lists and commits them) and then dispatches the next tick.
3. `update-proxies.yml` also has a watchdog step at the end of every run: if the tick
   chain ever stops (failed dispatch, outage), the next update run restarts it.

### One-time setup (repository admin)

1. Push these workflow changes to `main`.
2. Open **Settings → Environments → New environment**, name it `proxy-tick`.
3. Enable **Wait timer**, set it to **30** minutes, click **Save protection rules**.
4. Open **Actions → Schedule Tick → Run workflow** once. The run shows as waiting for
   30 minutes, then starts the chain.

If the wait timer is missing, the tick job fails with a clear error and dispatches nothing
— it cannot loop. A workflow run that uses an environment with a wait timer looks "waiting"
in the Actions UI; that is expected.

## Fallback and extra triggers

- The `schedule` trigger on `Update Proxies` (`7,37 * * * *`) stays as a last-resort
  fallback. Even when GitHub delays it, it performs an update and restarts a dead tick
  chain.
- External triggers via `workflow_dispatch` (for example cron-job.org) still work. They are
  optional with the tick chain; `concurrency` groups make sure extra triggers never run
  overlapping updates.

### Existing cron-job.org job

The README status badge points to a cron-job.org public status page for a job named
"Trigger Update Proxies". That job succeeded 144/144 times per day until **2026-08-31** and
has failed 0/144 every day since **2026-09-01**. Likely reasons: its URL still uses the old
username (`https://api.github.com/repos/cyberh4ck3r/free-proxy-list/...` now answers with a
301 redirect, which breaks a POST with auth headers), and/or its token expired.

To fix it (instead of, or in addition to, the tick chain):

- **URL** (POST):
  `https://api.github.com/repos/z3a4/free-proxy-list/actions/workflows/update-proxies.yml/dispatches`
- **Headers**:
  - `Accept: application/vnd.github+json`
  - `Authorization: Bearer <fine-grained PAT>` (repository `z3a4/free-proxy-list` only,
    permission **Actions: Read and write**)
  - `Content-Type: application/json`
- **Body**: `{"ref":"main"}`
- **Schedule**: every 30 minutes (`*/30 * * * *`). A successful test run returns HTTP 200
  or 204 (no error).
- Fine-grained tokens expire; set a reminder or use the longest allowed expiry, and enable
  cron-job.org failure notifications.
