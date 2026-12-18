# Mintframe video engine: architecture and contracts

This file is the single contract every part of the engine follows. If code and this file disagree, fix one of them in the same change.

## Goal

A user types a prompt (optionally choosing a template). On the first try they get a finished, premium video. Later turns edit that video.

The core rule: **the director (Claude) writes a plan, the VideoSpec, and never writes video code.** A library of tested scene blocks renders the plan, and a sound engine scores it from the same timeline. Quality comes from:
- the blocks
- the style presets
- automatic checks: schema validation, house-rule lints, and a vision check of rendered stills before the full render.

## Repo layout

```
.env                    local secrets and settings (gitignored); .env.example documents every key
docs/ARCHITECTURE.md    this file
supabase/               local Supabase config + migrations (Postgres + Storage, run in Docker)
packages/spec/          @mintframe/spec: VideoSpec schema (zod), timeline + schedules, lints, presets, CLI
  generated/            committed build output read by the backend: videospec.schema.json, catalog.json
worker/                 Node 22 + Remotion 4.0.529: scene blocks, sound engine, job runner (worker/Dockerfile)
backend/                Python 3.13 + FastAPI (uv): API, director agent (Claude), pipeline (backend/Dockerfile)
web/                    Next.js frontend (already built), wired to backend via web/src/lib/api.ts
.dockerignore           build context is the repo root for both images; excludes .env*, node_modules, renders
```

Container images (deploy target: Railway, one service each):
- `docker build -f backend/Dockerfile -t mintframe-backend .` builds `packages/spec` (so `dist/cli.mjs` and `generated/` are in the image), adds a Node binary for the spec CLI and runs uvicorn on `$PORT` (default 8000).
- `docker build -f worker/Dockerfile -t mintframe-worker .` installs Chrome's Linux libraries and ffmpeg, builds `packages/spec`, downloads Chrome Headless Shell at build time (`npx remotion browser ensure`) and runs `npm run worker` with `RENDER_GL=swangle`.
- Secrets are never baked in; they come from the host's environment.

## Run locally

| Service | Command | Port |
|---|---|---|
| Spec (once, and after spec changes) | `cd packages/spec && npm install && npm run build` (writes `dist/`, gitignored, and `generated/`, committed) | none |
| Supabase | `npx supabase start -x logflare,vector,edge-runtime,imgproxy` (repo root) | API 54321, DB 54322, Studio 54323 |
| Backend | `cd backend && uv run uvicorn app.main:app --reload --port 8000` (on Windows without `--reload`, add `--loop app.loop:selector_loop`: psycopg async needs the selector loop) | 8000 |
| Worker | `cd worker && npm run worker` | none (pulls jobs from Postgres) |
| Web | `cd web && npm run dev` | 3000 |

Step-by-step setup on Windows, plus troubleshooting, is in `docs/RUNNING.md`. Apply new migrations to a running local stack with `npx supabase migration up`.

All services read the repo-root `.env`. Keys:

```
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SECRET_KEY=<from `npx supabase status`>
MEDIA_BUCKET=media
ANTHROPIC_API_KEY=            # empty => DIRECTOR_MODE falls back to mock
DIRECTOR_MODE=auto            # auto | claude | mock   (auto = claude if key set, else mock)
DIRECTOR_MODEL=claude-opus-5-5
SARVAM_API_KEY=               # later: TTS voiceover
API_PORT=8000
WEB_ORIGIN=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:8000   # web/.env.local
```

## Audio and asset policy (hard rule)

- **No copyrighted audio.** Music and sound effects are **synthesised in code** by the worker's sound engine. No samples from `D:\Breeders\audio`, no commercial songs, no files from the web.
- Fonts: only SIL Open Font License families, shipped with their licence files: Inter, Inter Tight, Geist, Geist Mono, Figtree, Sora. **No serif or italic-serif fonts anywhere** (the user rejected them).
- No client brands from Breeders (Clueso, Pine, Claude, Gemini, Sarvam, Framer and others), no real people, no real logos. The user's own brand comes in through the spec.

## The VideoSpec (packages/spec)

The **source of truth is zod** (`packages/spec/src/spec.ts`):
- `npm run build` writes `generated/videospec.schema.json` (JSON Schema, used by the backend as Claude's structured-output schema).
- It also writes `generated/catalog.json`, a human-readable description of every scene type, preset and rule, pasted into the director's system prompt.

Schema rules required by Claude structured outputs:
- every object is `.strict()` (`additionalProperties: false`)
- **every property is required**; absent values are `null`, not omitted
- no recursion
- numeric and length limits are enforced by zod and lints, not in the JSON Schema; the exporter strips `minimum`/`maximum`/`minLength`/`maxLength`/`minItems`/`maxItems`/`pattern`/`format` (except `date-time`).
- the exporter also inlines everything (no `$ref`), turns `oneOf` and type arrays (`["string","null"]`) into `anyOf`, and `const` into a one-value `enum`.

```ts
VideoSpec = {
  version: 1,
  meta: {
    title: string,                 // "Ledgerly launch"
    template: "saas-launch" | "custom",
    concept: string,               // one paragraph: story idea
    language: string,              // BCP-47, "en"
    aspect: "16:9" | "9:16" | "1:1",
    resolution: "720p" | "1080p",
    notes: string | null,          // director's notes for the user (assumptions, shortened lines, change note); never rendered
  },
  brand: {
    name: string,                  // product name shown on screen
    tagline: string | null,
    url: string | null,            // "ledgerly.app" (display text only)
    logoAssetUrl: string | null,   // uploaded logo; null => generated wordmark (letter mark + name)
    palette: { bg, surface, ink, muted, accent, accent2: string | null },   // hex "#RRGGBB"
    fontDisplay: FontFamily, fontText: FontFamily,
  },
  style: {
    preset: "keynote-dark" | "minimal-light" | "playful" | "social-reel",
    background: "solid" | "spotlight" | "grid" | "mesh",
    motion: "calm" | "punchy",
    grain: boolean,
    captions: boolean,             // burn VO lines as captions (useful when VO mode is none)
  },
  music: { bpm: number /* 90-128, default 120 */, mood: "driving" | "uplifting" | "minimal" | "cinematic", dropSceneId: string | null },
  voiceover: { mode: "none" | "upload" | "tts", audioUrl: string | null, provider: "sarvam" | null, voice: string | null },
  scenes: Scene[],                 // 6-14 scenes
}

Scene = { id: string /* "s1".. unique */, type, beats: integer /* 4-16 */, transition: Transition, vo: string | null, props: <per type> }
Transition = "cut" | "fade" | "rise" | "zoom" | "whip" | "blur"
FontFamily = "Inter" | "Inter Tight" | "Geist" | "Figtree" | "Sora"
IconName = one of a fixed list of 46 lucide icon names in kebab-case, e.g. "chart-line" (exported as ICONS; iconComponentName() gives the lucide-react export name, "ChartLine")
```

### Scene types (SaaS launch grammar)

| type | props | what it shows |
|---|---|---|
| `hook` | `{ lines: string[1-3], style: "words" \| "stat", stat: { value: string, label: string } \| null }` | Opening: word-by-word statement or a big stat, first 2 s |
| `problem` | `{ headline: string, pains: string[2-4] }` | Pain points as stacked, jittering cards or notifications |
| `logo-reveal` | `{ tagline: string \| null }` | Brand mark + name reveal; the usual music drop |
| `prompt` | `{ label: string \| null, text: string, submit: string }` | Composer box, text typed in, submit pressed |
| `agent-working` | `{ title: string, steps: string[3-5] }` | Agent step list ticking through with spinners and checks |
| `ui-showcase` | `{ headline: string \| null, screen: Screen, camera: "push" \| "pan" \| "tilt" }` | Product UI revealed in depth with a camera move |
| `feature-demo` | `{ headline: string, screen: Screen, actions: Action[1-4], zoom: string \| null /* anchor */ }` | Cursor drives the UI; zoom-punch on the key action |
| `feature-grid` | `{ headline: string \| null, items: { icon: IconName, title: string, body: string }[3-4] }` | 3-4 feature cards staggering in |
| `stat` | `{ value: number, decimals: number, prefix: string \| null, suffix: string \| null, label: string }` | Counter rolling up to a number |
| `tagline` | `{ text: string, emphasis: string \| null }` | Big payoff line; `emphasis` is a word in `text` set in the accent colour |
| `cta` | `{ headline: string, button: string, url: string \| null }` | Call to action with a button press |
| `logo-outro` | `{ url: string \| null }` | Closing lockup; the last second (`fadeOutStart` = max(settled, d - 30)) fades to black on dark presets, back to the background colour on light ones |

```ts
Screen = {
  kind: "dashboard" | "table" | "chat" | "editor" | "kanban" | "analytics",
  appName: string, title: string,
  nav: string[] | null,                 // sidebar items (max 6)
  items: { id: string, label: string, value: string | null, status: "neutral" | "good" | "warn" | "accent" }[],  // 2-8 rows/cards/messages
  chart: number[] | null,               // 4-12 points for analytics/dashboard
  primary: string | null,               // primary button label
}
Action = { kind: "move" | "click" | "type" | "highlight", target: string /* anchor */, text: string | null, beat: number /* scene-local beat 0..beats */ }
```

Anchors, which name places in a screen:
- `primary`: the primary button
- `search`: the search/input field (exists on `dashboard`, `table`, `chat`, `kanban`, `analytics`; not on `editor`; exported as `SEARCH_KINDS`)
- `nav:<i>`: the i-th nav item, 0-based
- `item:<id>`: an item by id

Every Screen renderer must expose all its anchors' centre points, so the cursor can target them.

### Timeline and schedules (shared by video and audio)

`packages/spec/src/timeline.ts`:
- `fps = 30`
- `framesPerBeat = round(fps * 60 / bpm)`
- scene `durationInFrames = beats * framesPerBeat`
- scenes play back to back, with no overlap
- a transition is the incoming scene's entry effect over its first ~10 frames (`TRANSITION_FRAMES`), so every cut lands on a beat.
- a scene's first element starts at `startFrame(scene)`: frame 0 on a hard `cut` (the cut lands on content, and entrances that start on frame 0 begin partly revealed), `START` (6) under an entry effect.
- sizes come from `frameSize(aspect, resolution)` / `SIZES` (table under Worker).

`buildTimeline(spec)` returns:

```ts
{ fps, framesPerBeat, totalFrames, width, height,
  scenes: { id, type, from, durationInFrames, heroFrame /* scene-local */, transition, summary /* one-line visual description */ }[],
  events: { frame, kind: EventKind, sceneId, strength /* 0..1 */ }[],
  voSlots: { sceneId, from /* = scene start */, durationInFrames /* scene frames - 9 (0.3 s tail) */, text, estSeconds /* words / 2.6 */ }[] }
EventKind = "cut" | "whoosh" | "reveal" | "pop" | "type" | "click" | "tick" | "check" | "count" | "count-end" | "riser" | "drop" | "hit" | "outro"
```

Per-scene **schedules**: `schedules.ts` has one pure function per scene type, `(scene, framesPerBeat) => local frame timings` (when each word appears, each character is typed, each step checks, when the cursor clicks, when the counter starts and ends). `scheduleScene(scene, framesPerBeat, { brandName })` dispatches (logo-reveal needs the brand name for its letter timings). Every schedule also returns `heroFrame` (scene fully composed; used for stills), `lastFrame` (last trigger) and its local `events`. `buildTimeline` derives all scene events from these and adds only the boundary events: `cut` on every scene after the first (strength 0.2 on a hard cut, where the beat itself marks it; 0.5 under an entry effect), `whoosh` for whip/zoom/rise/blur entries, `riser` + `drop` on the drop scene's first frame. The worker's scene components and the sound engine both read these functions. **Visuals and sound effects can never drift apart.**

`lint(spec)` returns `{ errors: string[], warnings: string[] }`. Errors block rendering; warnings go back to the director. The house rules from the Breeders playbook:
- 6-14 scenes; total length 20-60 s
- the first scene is `hook`; the last scene is `logo-outro` (the score resolves on it)
- at most one `logo-reveal` and at most one `logo-outro`; no two adjacent scenes share a type
- every scene at least 2.5 s; the beats before `dropSceneId`, and the total beats, are multiples of 4 (warning)
- at most 2 non-`cut` transitions per film, never two in a row (warning)
- `captions` true with voiceover mode `none` (warning)
- url fields: `brand.url`, `cta.url`, `logo-outro.url` are all null or all identical (warning)
- scene `beats` within each type's range (`BEAT_RANGES`), with shots of 2.5 s or more at the given bpm
- each scene's animation (from its schedule) ends 8 frames before the cut and then holds fully composed for 18 frames
- feature-demo actions at least 2 beats apart and the last by `beats - 3` (warning)
- `vo` line fits its slot (`words / 2.6 words per second <= scene seconds - 0.3`)
- at most 4 distinct type sizes (enforced by blocks)
- one accent colour
- every text field within its type's character limits, so blocks never overflow
- every Action anchor exists in its screen; `dropSceneId` refers to a scene
- `voiceover.audioUrl` and `brand.logoAssetUrl` are https URLs (or http on 127.0.0.1 / localhost) and never private or internal addresses; the worker further requires the project's own storage (`${SUPABASE_URL}/storage/v1/object/`)
- palette contrast (WCAG formula): ink vs bg >= 7:1, accent vs bg >= 3:1; muted vs bg and vs surface >= 4.5:1 and ink vs surface >= 4.5:1 (warnings)
- ids unique

### Presets

`presets.ts`: four style presets. Each one has:
- default palette (accent overridden by the brand)
- type scale (exactly 4 sizes: display, title, body, label), as fractions of the frame's short side (= height in 16:9 and 1:1, width in 9:16); `typeScalePx(preset, width, height)` resolves pixels
- default background
- motion intensity
- default music mood
- default aspect

| Preset | Look |
|---|---|
| `keynote-dark` | The benchmark: Pine-like near-black, white type, single accent |
| `minimal-light` | Off-white, ink type, soft shadows |
| `playful` | Saturated, rounded, bouncier springs |
| `social-reel` | Dark, larger type, 9:16 first |

### CLI (used by the backend)

`node packages/spec/dist/cli.mjs <command>` reads JSON on stdin and writes JSON to stdout:

| Command | Output |
|---|---|
| `validate` | `{ ok, errors, warnings, spec }`. zod parse + lint; `spec` is normalised, with null defaults filled (when the schema fails, `spec` is the normalised input as-is) |
| `timeline` | `buildTimeline` output; `{ ok: false, errors, warnings }` if the spec fails the schema |
| `fixture <name>` | A sample spec (`ledgerly`, `nimbus-ai`, `pulseboard`), used by the mock director and tests; `{ ok: false, errors }` for an unknown name |

Exit code is 0 whenever JSON was written (including `ok: false`), 1 on a crash, 2 on an unknown command. `dist/cli.mjs` bundles zod, so it runs without `node_modules`.

## Database (supabase/migrations)

All tables are in `public` with RLS enabled and no policies: only server code connecting as `postgres` through `DATABASE_URL` can read or write. The browser never talks to Supabase directly; it talks to the backend.

| table | columns |
|---|---|
| `projects` | id uuid pk, title text, prompt text, template_id text null, settings jsonb, status text (`idle` \| `working` \| `error`), error text null, created_at, updated_at |
| `spec_versions` | id uuid pk, project_id fk, version int, spec jsonb, source text (`director` \| `qa-fix` \| `edit`), notes text null, created_at; unique(project_id, version) |
| `chat_items` | id uuid pk, project_id fk, seq bigint identity, payload jsonb (a frontend `ChatItem`), created_at, updated_at |
| `jobs` | id uuid pk, project_id fk, spec_version_id fk, kind text (`stills` \| `render`), status text (`queued` \| `running` \| `done` \| `error`), progress real, params jsonb, result jsonb null, error text null, attempts int, locked_by text null, locked_at timestamptz null, created_at, updated_at |
| `frames` | id uuid pk, project_id fk, spec_version_id fk, scene_id text, url text, created_at |
| `videos` | id uuid pk, project_id fk, spec_version_id fk, version int, url text, poster_url text null, duration_sec real, width int, height int, aspect text, created_at |
| `pipeline_runs` | project_id uuid pk fk, owner text (backend instance id), started_at, heartbeat_at (migration `20261215000000_pipeline_runs.sql`) |

- An insert on `jobs` fires `pg_notify('jobs', id)`.
- Storage bucket `media` is public-read for local development. Paths:
  - `{projectId}/v{version}/frames/{sceneId}.png`
  - `{projectId}/v{version}/video.mp4` (render quality `final`; `preview` renders go to `video-preview.mp4` so they never replace a final)
  - `{projectId}/v{version}/poster.jpg`
  - `{projectId}/v{version}/vo-script.srt`
- Public URL: `${SUPABASE_URL}/storage/v1/object/public/media/<path>`.

## Worker (worker/)

- Node 22, TypeScript run with `tsx`; ESM.
- Remotion 4.0.529 + `@remotion/bundler` + `@remotion/renderer`.
- `postgres` (porsager) for the DB, `@supabase/supabase-js` for Storage.
- ffmpeg comes from `@remotion/renderer`'s bundled binary, or `ffmpeg` on PATH.

```
worker/src/video/      Remotion project: Root.tsx registers composition "MintVideo"
  core/                ported Breeders utils (useT, ease, ramp, kf, pop, punch, typed, u), fonts, presets, backgrounds, transitions
  kit/                 UI kit: AppWindow, Sidebar, Table, ChatThread, Composer, Cursor, Button, Chip, Card, Spinner, Check, Counter, WordReveal, Wordmark, Screen renderers with anchors
  scenes/              one component per scene type, props = the scene + timeline context
  MintVideo.tsx        <Series> of scenes from the spec; calculateMetadata sets duration/size from buildTimeline
worker/src/audio/      sound engine: synth.ts (oscillators, noise, envelopes, filters, reverb), music.ts, sfx.ts, mix.ts, srt.ts, wav.ts, ffmpeg.ts, analysis.ts, index.ts, cli.ts, verify.ts
worker/src/runner/     job loop, render.ts, storage.ts, db.ts
worker/public/fonts/   OFL woff2 + licence files
```

The composition `MintVideo` gets `inputProps = { spec: VideoSpec }`. Size comes from aspect and resolution:

| | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| 1080p | 1920x1080 | 1080x1920 | 1080x1080 |
| 720p | 1280x720 | 720x1280 | 720x720 |

Layouts use `useVideoConfig()` and safe zones, so every scene works in all three aspects.

Sound engine API (`worker/src/audio/index.ts`): `composeSoundtrack(spec, timeline, opts: { outDir: string, voPath?: string, stems?: boolean }) => Promise<{ wavPath, srtPath, loudnessLUFS, truePeakDb, durationSec, normalization, internal, stems?, timingsMs }>`. It writes `outDir/soundtrack.wav` (24-bit, 48 kHz stereo, exactly `totalFrames * 1600` samples) and `outDir/vo-script.srt`; `stems: true` adds `music.wav` and `sfx.wav` for sync checks. `renderStems(spec, timeline)` is the pure, file-free synthesis.
- Pure TypeScript DSP, no samples (`synth.ts`). 48 kHz, so one video frame is exactly 1600 samples.
- Music (`music.ts`) is synthesised to the mood and runs for the full length. One beat is `framesPerBeat * 1600` samples, so the effective tempo is `1800 / framesPerBeat` bpm, which equals `spec.music.bpm` whenever it divides evenly. Bars count from the drop scene's first frame. Key and patterns are seeded from `brand.name` + mood, so re-renders are bit-identical and copy edits keep the same music. The form:
  - a sparse intro under hook/problem
  - a build (2 bars, or 1 when the pre-drop is under 16 beats) with a riser and a half-beat gap
  - the drop on the drop scene's first frame (`music.dropSceneId`, else the logo-reveal)
  - energy per scene type, and a tagline break after the drop (pad only, one bass note every 2 bars)
  - section dynamics on the music bus: intro -6 dB, the build ramps -6 dB to 0 dB exactly on the drop, break -6 dB, cadence -2 dB, ending -3 dB (gain changes glide over ~60 ms)
  - the dominant before `logo-outro`, then a resolved tonic ending with a tail that fades with the outro's `fadeOutStart`.
- Sound effects (`sfx.ts`) are placed from `timeline.events`, one synth voice per EventKind. Transient voices put their attack onset on the event frame; swells (whoosh, riser) put their envelope peak there. `strength` scales level, and a seeded variation makes repeats differ.
- If `voPath` is given, music is ducked by 9 dB under VO slots (0.15 s pre-dip, 0.5 s release).
- Mastering (`mix.ts`): 20 Hz high-pass, gentle 1.5:1 glue compressor above -12 dB (so the section dynamics survive), then a 4x-oversampled lookahead true-peak limiter (ceiling -2 dBTP) with gain iterated to -14 LUFS on an internal BS.1770 meter. Then ffmpeg `loudnorm` two-pass (linear) to -14 LUFS / -1.5 dBTP (headroom for the AAC encode; after the mux the worker measures the encoded true peak and, if it is over -1 dBTP, re-encodes the audio with a gain cut of 0.5x, then 1x, then 1.5x the overshoot until it is under; `muxWithPeakCeiling` in `runner/ffmpeg.ts`), measured with `ebur128` (or `loudnorm` when the ffmpeg lacks it). ffmpeg is `$FFMPEG_PATH`, else `ffmpeg` on PATH, else Remotion's bundled binary.
- It also writes an `.srt` of the VO lines (`srt.ts`), so the user can record a voiceover to the timing.
- CLI: `npm run audio -- --fixture <name|all> --out <dir> [--spec file.json] [--vo file] [--stems]`. Verification: `npx tsx src/audio/verify.ts` (loudness, true peak, SFX sync, plus dynamics: drop scene >= 4 dB over every pre-drop scene, tagline break >= 4 dB under its groove neighbours, LRA >= 5 LU, >= 4 for the `minimal` mood).

Job runner (`npm run worker`):
- It `LISTEN jobs`, with polling every 2 s as a fallback.
- It claims a job with `UPDATE ... WHERE id = (SELECT id FROM jobs WHERE status='queued' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`.
- The Remotion bundle is built once at startup.

| Job | params | What it does | result |
|---|---|---|---|
| `stills` | `{}` | Renders one PNG per scene at the scene's "hero" frame (from schedules), uploads them | `{ frames: [{ sceneId, url, frame }] }` |
| `render` | `{ quality: "preview" \| "final" }` | Renders silent MP4 (h264, crf 18 final / 23 preview, `--scale 0.5` for preview), composes the soundtrack, muxes AAC 192k, poster at the logo frame, uploads mp4 + poster + srt | `{ url, posterUrl, srtUrl, durationSec, width, height }` |

- It writes `progress` (0..1) as it goes, at most once a second; each progress write also refreshes `locked_at` (heartbeat, plus every 15 s during steps without progress). If a heartbeat finds the job no longer `running` under this worker (the backend cancelled it, or stale recovery took it), the render is aborted and nothing is written.
- On failure it restarts the shared browser first, then sets `status='error'` with the message, and retries at most once: `attempts` is incremented on claim, and a failed job with `attempts < 2` goes back to `queued` (error kept, lock cleared). Failures a retry cannot fix (spec fails `validateSpec`, bad params, media URL outside our storage) go straight to `error`.
- Remote media in a spec is only fetched from the project's own storage; a voiceover must be .wav/.mp3/.m4a, at most 50 MB (streamed with a byte cap), and ffmpeg decodes it with `-protocol_whitelist file`.
- The job's working folder is deleted after success and after failure (`keepFiles` only for debugging).
- If the shared headless browser is gone (Chrome killed or crashed: "Target closed", "Session closed"), the worker restarts it and puts the job back in the queue without spending an attempt, once per job; a second browser failure counts as a normal failure.
- Every finishing write is guarded by `locked_by = <worker id> AND status = 'running'`.
- On startup (and every 60 s) `running` jobs whose `locked_at` is older than 3 min are requeued (or set to `error` when out of attempts).
- SIGINT/SIGTERM cancels the running render and puts the job back in the queue without spending an attempt.
- The worker only writes `jobs`. The backend creates `frames` and `videos` rows from the job results.
- Rendering: `renderStill` per scene at `timeline.scenes[i].from + heroFrame` (PNG); `renderMedia` H.264 `yuv420p`, `bt709`, muted; `composeSoundtrack`; ffmpeg mux (`-c:v copy`, AAC 192k 48 kHz, `apad=whole_dur` + `-t` at the timeline duration, `-shortest`, `+faststart`), then the decoded AAC is checked with the 4x-oversampled true-peak meter and re-muxed with a stepped `volume` cut if it is over -1 dBTP (loudness can then land a few tenths of a LU under -14); poster is a JPEG `renderStill` at the hero frame of `logo-reveal`, else `logo-outro`. One headless Chrome is shared by all renders.
- Optional env (defaults in brackets): `RENDER_GL` [`angle` on Windows/macOS, GPU via ANGLE; `swangle` on Linux/Docker, software], `WORKER_CONCURRENCY` [cores - 2, max 8], `WORKER_ID` [`hostname-pid`], `FFMPEG_PATH` [Remotion's bundled ffmpeg], `WORKER_WORK_DIR` [`worker/.cache/jobs`], `REMOTION_LOG_LEVEL` [`error`], `LOG_LEVEL` [`info`]. Logs are one JSON object per line.
- Local render without DB or Storage: `npm run render:local -- --fixture ledgerly [--aspect 9:16] [--resolution 720p] [--quality preview|final] [--out <dir>] [--spec file.json] [--stills-only] [--smoke]`.

## Backend (backend/)

- FastAPI, uvicorn, `anthropic`, `psycopg[binary,pool]` (async), `python-dotenv`, `jsonschema`, `pillow` (downscales stills for vision QA so 14 frames stay under the 32 MB request limit).
- It never calls Supabase Storage itself; URLs come from job results (it only reads the stills over HTTP for vision QA).
- Optional backend env keys (defaults in brackets): `JOB_POLL_INTERVAL` [1 s], `JOB_QUEUE_TIMEOUT` [120 s: a job `queued` this long since it last became queued, with no running job anywhere, means the worker is down], `STILLS_TIMEOUT` [600 s] and `RENDER_TIMEOUT` [1800 s] (one run of the job, measured from when it starts running and reset on a retry; queue time never counts), `JOB_MAX_WAIT` [3 h overall cap per job], `SPEC_CLI_TIMEOUT` [30 s], `NODE_BIN` [`node`], `PIPELINE_STALE_AFTER` [60 s], `MAX_ACTIVE_PROJECTS` [4; 0 = no limit], `API_INSTANCE_ID` [`hostname-pid-random`].
- Settings mapping: `format` `auto` lets the director choose (Step 5), `3:4` becomes `9:16` (noted in `meta.notes`); `resolution` `auto` becomes `1080p`. `templateId` other than `saas-launch` is treated as null.
- A project accepts `POST /messages` only when it is not `working` (409 otherwise). `POST /projects` and `POST /messages` return 429 while `MAX_ACTIVE_PROJECTS` projects are `working` (a cost guard, not auth).
- Pipeline leases: starting a pipeline (in the same statement that sets `working`) writes a `pipeline_runs` row owned by this process; a background loop refreshes `heartbeat_at` every 15 s and the row is deleted when the pipeline ends. On startup and every 30 s the API fails only `working` projects whose lease is missing or older than `PIPELINE_STALE_AFTER` (their process died): status `error`, their queued and running jobs cancelled, a chat note posted. Projects leased to another live process are left alone, so a restart, an overlapping deploy or a second instance never fails live work.
- When a pipeline fails or gives up, it cancels its project's unfinished jobs (`status='error'`, error `cancelled: ...`), so the worker never renders orphans.
- Pipelines are in-process asyncio tasks: stopping a backend process interrupts its videos (they are marked `error` with a chat note). Run one backend instance until pipelines are resumable.

### Before a public deploy

These are deliberately not done yet (local-first), and block a public URL:
- **Auth.** The API has no authentication or ownership: anyone who can reach it can create projects (paid Claude calls + render CPU) and list every project. Add Supabase Auth (verify the JWT in a router dependency), `projects.owner_id` filtered on every query, and per-user rate limits. `MAX_ACTIVE_PROJECTS` only caps total concurrent work.
- **Storage.** Make the `media` bucket private and return signed URLs from `mapping.py`. Supabase cloud caps uploads at its project-wide file size limit (50 MB by default; a bucket limit cannot exceed it): a 40 s 1080p final is about 56 MB, so raise the global limit (Pro plan, Storage settings) before deploying.
- **Database URL.** Use a direct connection or the session pooler (port 5432 on the pooler host) for the backend and the worker: LISTEN needs a session, and the backend is long-running. On the transaction pooler (6543) both turn prepared statements off automatically.

API (JSON; CORS allows `WEB_ORIGIN`):

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/api/health` | | `{ ok, directorMode, db }` |
| POST | `/api/projects` | `{ prompt, templateId: string \| null, settings: { resolution, format } }` | `Project` (frontend shape). Starts the pipeline in the background |
| GET | `/api/projects` | | `{ id, title, status, posterUrl, updatedAt }[]` |
| GET | `/api/projects/{id}` | | `Project` |
| POST | `/api/projects/{id}/messages` | `{ text }` | `Project`. Starts an edit turn |
| GET | `/api/projects/{id}/events` | | SSE: `event: project` with the full `Project` whenever it changes (poll the DB every 1 s, send on change), `event: ping` every 15 s |

`Project` is the frontend type in `web/src/lib/types.ts`:
- **Script** is built from the latest spec + timeline. `beats` = scenes, with start/end seconds, `visual` = summary and `voiceover` = vo.
- **frames** = one group `"Look frames"` with images.
- **scenes** = one per scene, with the frame image.
- **videos** = rendered versions.
- **chat** = chat_items in seq order.
- `credits` is a constant 100 for now.
- `Media` gains optional `src` (image or video URL), `poster` and `kind: "image" | "video"`. Gradients stay as the fallback while media is pending.

Pipeline for a new project. Each step updates one `agent-run` chat item live, using the frontend `ToolStep` kinds:

| Step | Kind | What happens |
|---|---|---|
| 1 | `skill` | "Loaded SaaS launch template" (or "Planned a custom video") |
| 2 | `file` | Director writes the VideoSpec, then validates it with the CLI. On errors, one repair round with the errors fed back. Warnings are fed back once too |
| 3 | `canvas` | Stills job → frames rows |
| 4 | `read` | Claude vision QA of the stills against the checklist: legibility, overflow, empty or broken frames, contrast, crowding, brand consistency, one accent. Output: `{ pass, issues: [{ sceneId, problem, fix }] }`. On fail: the director revises the spec with the issues (source `qa-fix`), then stills again. At most 2 rounds |
| 5 | `video` + `audio` | Render job (`final`) → videos row |
| 6 | | `agent-text` summary of what was made and what to try next, then a `video-result` item |

Edit turn (`POST /messages`):
- The user item is appended.
- The director gets the current spec + request and returns the full new spec; the change note is in `meta.notes` (source `edit`).
- Validate, then stills + QA (1 round), then render, then reply.

Director: its behaviour, workflow and rules are defined in **docs/DIRECTOR-AGENT.md**. `prompts.py` loads that file from the line `## 1. Mission` to the end, verbatim, as the system prompt, followed by `generated/catalog.json` and an "Output format" section that carries `generated/videospec.schema.json` (compact); do not paraphrase it in code. The chat reply after a render is written from `meta.notes` + the spec (a small Claude call without the schema, or a template in mock mode).
- `claude-opus-5-5` via `anthropic` (sync client in a thread or `AsyncAnthropic`), with:
  - spec turns are **plain JSON replies, not structured outputs**: the API rejects the VideoSpec as a `json_schema` format (too many nullable/union fields, and the compiled grammar is too large even after encoding them away; checked 2026-12-15). The reply is parsed leniently (code fences or stray prose tolerated), one retry is asked for if it is not JSON, `restore_nulls()` maps `""` / `[]` / missing nullable fields to null, then the spec CLI validates and the repair loop runs.
  - `output_config.effort = "high"`
  - adaptive thinking is on by default on this model; don't send `thinking: disabled`
  - streaming + `get_final_message()` with `max_tokens` 32000
  - large stable system prompt (role + playbook rules + `catalog.json`) with `cache_control: {type: "ephemeral"}`
  - check `stop_reason` for `refusal` / `max_tokens`.
- Vision QA sends the PNG stills as base64 image blocks, with structured output for the verdict.
- Mock mode (`DIRECTOR_MODE=mock`, or no key) picks a CLI fixture, rewrites brand name, title and copy from the prompt with simple heuristics, and skips vision QA. It is fully runnable without any key.
