# Running Mintframe locally (Windows)

This guide starts the whole system on one Windows machine: Supabase (database and file storage, in Docker), the FastAPI backend, the render worker and the Next.js web app. A prompt typed on the home page then becomes a finished MP4 with music and sound effects. The contracts behind it are in `docs/ARCHITECTURE.md`.

Everything here was run end to end on Windows 11 with Node 22, Python 3.13, uv, ffmpeg 8.1 and Docker Desktop.

## What you need

| Tool | Version used | Check |
|---|---|---|
| Docker Desktop | running | `docker ps` |
| Node.js | 22.x | `node -v` |
| Python + uv | 3.13, uv on PATH | `uv --version` |
| ffmpeg | 8.x on PATH (recommended) | `ffmpeg -version` |
| Microsoft Edge or Chrome | any | only for the Playwright checks |

The sound engine also works with Remotion's bundled ffmpeg. That copy has no `ebur128` filter, so loudness is then measured with `loudnorm` instead. An ffmpeg on PATH is the tested setup.

## One-time setup

Run these from the repo root (`E:\Emergentme`) in Git Bash or PowerShell.

1. **Build the spec package.** The worker links to it, and the backend calls its CLI.
   ```
   cd packages/spec
   npm install
   npm run build
   ```
2. **Install the dependencies.**
   - `cd worker && npm install`. On its first render, Remotion downloads Chrome Headless Shell into `worker/node_modules/.remotion`.
   - `cd backend && uv sync`
   - `cd web && npm install`
3. **Start Supabase** (Docker must be running):
   ```
   npx supabase start -x logflare,vector,edge-runtime,imgproxy
   ```
   - The first start applies `supabase/migrations/20261214000000_init.sql`. That creates the 6 tables and the public `media` bucket.
   - Check it with `npx supabase status`. You should see API 54321, DB 54322 and Studio 54323.
   - If the stack was already running from an older checkout, apply new migrations with `npx supabase migration up` (for example `20261215000000_pipeline_runs.sql`, which the backend needs).
4. **Create the repo-root `.env`:**
   - Copy `.env.example` to `.env`.
   - Set `SUPABASE_SECRET_KEY` to the `SECRET_KEY` value from `npx supabase status -o env`. This is the `sb_secret_…` key, which supabase-js accepts for Storage uploads.
   - Leave `ANTHROPIC_API_KEY` empty to use the mock director. With `DIRECTOR_MODE=auto` (or `mock`), no API key is needed.
   - `.env` is gitignored (`git check-ignore -v .env` confirms it). Never commit it.
5. **Point the web app at the API.** Create `web/.env.local` containing `NEXT_PUBLIC_API_URL=http://localhost:8000`. It is gitignored too.

## Start everything

Use four terminals. Start Supabase first; the other three can start in any order.

| # | Where | Command | Ready when |
|---|---|---|---|
| 1 | repo root | `npx supabase start -x logflare,vector,edge-runtime,imgproxy` (if not already running) | `npx supabase status` lists the services |
| 2 | `backend/` | `uv run uvicorn app.main:app --port 8000 --loop app.loop:selector_loop` | `http://localhost:8000/api/health` returns `{"ok":true,"directorMode":"mock","db":true}` |
| 3 | `worker/` | `npm run worker` | the log line `"ready; waiting for jobs"` (bundling takes about 20 s) |
| 4 | `web/` | `npm run dev` | open http://localhost:3000 |

Then type a prompt on the home page, for example "Launch video for Ledgerly, an AI bookkeeping app for freelancers", and press Enter.

- A project tab opens, and the director's steps update live: plan, look frames, render, soundtrack.
- After a few minutes the video card appears and the Video tab plays the MP4 with sound.
- In the chat you can then ask for an edit, such as "make it vertical 9:16 and a bit shorter". The result arrives as version 2.

**Expected timings on this machine** (8 cores, another heavy render running at the same time):

| Step | Time |
|---|---|
| Plan | under 1 s (mock director) |
| 11 look frames | 15-20 s |
| 40 s film at 1080p | 4-5 min |
| 24 s film at 1080x1920 | about 3 min |

## Where the output goes

- **Files** are in Supabase Storage, bucket `media`, under `{projectId}/v{version}/`:
  - `frames/s1.png` and the other scene frames
  - `video.mp4`, `poster.jpg`, `vo-script.srt`
- **Public URLs** look like `http://127.0.0.1:54321/storage/v1/object/public/media/<path>`.
- **Rows:** `projects`, `spec_versions`, `chat_items`, `jobs`, `frames` and `videos` in the local Postgres. Browse them in Studio at http://127.0.0.1:54323.

## Checks and tests

| Part | Command | Result at integration time |
|---|---|---|
| spec | `cd packages/spec && npm run build && npm run typecheck && npm test` | 98 tests pass |
| worker | `cd worker && npx tsc --noEmit -p . && npx vitest run` | 45 tests pass (audio, runner). Needs local Supabase. **Stop `npm run worker` first**, or it may claim the test jobs |
| backend | `cd backend && uv run ruff check . && uv run ruff format --check . && uv run pytest -q` | 59 tests pass. The API tests need local Supabase and also require the real worker to be stopped |
| web | `cd web && npx tsc --noEmit && npm run lint && npm run build` | clean |
| single render, no DB | `cd worker && npm run render:local -- --fixture ledgerly --quality final --out out/local/ledgerly` | MP4 in `worker/out/local/ledgerly/` |

To check a finished MP4 by hand:

```
ffprobe -v error -show_entries stream=codec_name,width,height -of csv=p=0 video.mp4
ffmpeg -hide_banner -nostats -i video.mp4 -filter_complex ebur128=peak=true -f null -
```

You should see:
- h264 video and AAC audio, at the size the spec asks for
- integrated loudness of about -14 LUFS
- a true peak at or below -1 dBTP. The master is made at -1.5 dBTP; if the AAC encode still pushes it over -1, the worker re-encodes the audio with a small gain cut (loudness may then read -14.3 to -14.5) (the `render stats` log line shows `encodedTruePeakDb`).

## Disk space

Each worker start writes a ~30 MB Remotion bundle to the system temp folder; the worker deletes it on a clean shutdown (Ctrl+C), not when it is killed. Uploaded videos live in the Supabase storage volume inside Docker's disk image, which grows and does not shrink on its own. If the system drive fills up, Docker Desktop stops answering (Supabase calls time out, `docker ps` hangs): free space, restart Docker Desktop, then `npx supabase start`.

## Stopping

- **Backend, worker and web:** press Ctrl+C in each terminal. The worker hands a running job back to the queue on Ctrl+C.
- **Supabase:** `npx supabase stop`. Your data is kept for the next `start`.
- **Killing processes from a script:** see "Port 8000 already in use" below. `uv run` and `npm run` start child processes, so stopping the parent is not enough.

## Troubleshooting (found during integration)

**Port 8000 already in use** (`[winerror 10048]` when uvicorn starts)
- An old backend is still running. `uv run` launches `uvicorn.exe`, which starts `python.exe`, which starts the server `python.exe`. Killing only the `uv` or `uvicorn.exe` parent leaves the server alive and still serving the old code.
- Find and stop the whole tree:
  - In PowerShell: `Get-CimInstance Win32_Process | ? { $_.CommandLine -match 'uvicorn' -and $_.CommandLine -match 'app.main:app' } | % { Stop-Process -Id $_.ProcessId -Force }`
  - Or find the owning PID with `netstat -ano | findstr :8000`.
- The same applies to the worker: `npm run worker` → `tsx` → `node`. Match on `src/runner/main.ts`.

**Backend code changes don't take effect**
- Without `--reload`, restart the backend after editing Python files.
- The worker caches its Remotion bundle for the life of the process, so restart it after changes to `worker/src/video` or `worker/src/runner`.
- The web dev server hot-reloads.

**`--reload` on Windows**
- `uv run uvicorn app.main:app --reload --port 8000` works in a normal terminal.
- Without `--reload` you must add `--loop app.loop:selector_loop`. psycopg's async pool needs the selector event loop, and Windows defaults to the proactor loop.

**"The render worker didn't pick up the job"** in chat
- No worker was running for 120 s (`JOB_QUEUE_TIMEOUT`) while a job waited.
- Start `cd worker && npm run worker`, then send any message in the project to try again.

**"The server restarted while this video was being made"**
- The backend process running that project stopped. Each running pipeline holds a lease (`pipeline_runs`) that its process refreshes every 15 s; about a minute after the process dies (`PIPELINE_STALE_AFTER`), any running backend marks the project `error`, cancels its jobs and posts this note. A graceful stop (Ctrl+C) does it immediately.
- Send a message to that project to retry, or start a new project.

**"… videos are already being made. Wait for one to finish"** (HTTP 429)
- At most `MAX_ACTIVE_PROJECTS` (default 4) projects can be `working` at once. Wait, or raise the limit in `.env`.

**A job stays `running` after the worker was killed**
- The worker heartbeats every 15 s. Any worker requeues a `running` job whose heartbeat is older than 3 min, at startup and every 60 s, so a restarted worker picks it up within about 3-4 min.

**Worker log shows `Protocol error (Target.createTarget): Target closed`**
- The shared headless Chrome was killed or crashed, for example by a cleanup script or by another Remotion render on the same machine.
- The worker now restarts the browser and requeues the job once without spending an attempt (`worker/src/runner/jobs.ts`).
- If it keeps happening, look for something on the machine that kills `chrome-headless-shell.exe`.

**Renders are slow**
- Frame rendering is CPU-bound and runs at `WORKER_CONCURRENCY` (default: cores − 2, at most 8). Another Remotion render on the same machine roughly halves the speed.
- `render` jobs with `{"quality":"preview"}` render at half scale.

**CORS errors in the browser**
- The backend allows only `WEB_ORIGIN` (default `http://localhost:3000`).
- If you open the app as `http://127.0.0.1:3000`, add that origin to `WEB_ORIGIN`. It is a comma-separated list.

**Hydration warning about `caret-color` on the home page textareas** (Next dev overlay shows "1 Issue")
- The server HTML has `style="caret-color: transparent"`, which the app code never sets. It is injected into the page before React hydrates, most likely by the browser or an extension.
- It is harmless and was already present before the backend wiring.

**Running the tests while the worker is up**
- `npm run worker` claims every queued job, including those created by the backend API tests and the worker's own e2e tests.
- Stop the worker before running `uv run pytest` or `npx vitest run src/runner`.

**Docker images** (for the later Railway deploy; not needed locally)
- From the repo root: `docker build -f backend/Dockerfile -t mintframe-backend .` and `docker build -f worker/Dockerfile -t mintframe-worker .`
- Quick check without a database: `docker run --rm mintframe-worker sh -c "npx tsx src/runner/local.ts --fixture ledgerly --stills-only --resolution 720p --out /tmp/o"`.
- Pass settings with `--env-file`/`-e`; inside a container, `127.0.0.1` is the container itself, so point `DATABASE_URL` and `SUPABASE_URL` at `host.docker.internal` to reach the local Supabase.
- Before deploying, read "Before a public deploy" in `docs/ARCHITECTURE.md` (auth, storage size limit, pooler).

**Resetting local data**
- Run `npx supabase db reset --local`. It re-applies the migration, empties all tables and re-creates the bucket.
- Files already in Storage are not deleted by a reset. Remove them in Studio (Storage → media), or use `npx supabase stop --no-backup` to start completely fresh.
