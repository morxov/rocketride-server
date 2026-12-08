# JobRadar: one-minute feature demo

The [finished silent MP4](output/highlights/jobradar-60s-demo.mp4) is exactly
60 seconds. Four focused chapters show job discovery, fit explanations, resume
tailoring, and confirming an interview update from recruiting email. Each chapter
lasts 12 to 18 seconds, with short captions and normal-speed cursor movement.
Two gentle manual zooms emphasize the fit explanation and finished resume.
Cursor motion blur, click bounce, and automatic camera following are disabled.
The output is 1920 × 1080 at 30 fps, with no audio track.

Captions use a fixed footer below the app: a small chapter label, one short
left-aligned headline, and a four-part progress indicator. `caption-layout.mjs`
defines the cyan accent, system headline font, monospace chapter labels, and
shared alignment. The app occupies a 1568 × 882 area at (176, 32); the footer
begins at y=932, leaving an 18-pixel gap. The exporter checks that every headline
fits on one line. The footer remains still while the app zooms.

The [editable OpenScreen project](output/highlights/jobradar.openscreen), edited
source, pointer telemetry, [storyboard](output/highlights/storyboard.jpg) and
[verification](output/highlights/verification.json) are included. Keep the project
beside its recording and cursor sidecar when moving it between computers. The
callout text and timing are stored separately in `callouts.json`. Re-running the
exporter resolves the source path for the current computer.

The existing JobRadar screens and RocketRide shell components provide the UI.
`?walkthrough` renders the app directly, with a small demo disclosure. OpenScreen
adds the finished frame, smooth cursor and restrained camera movement. FFmpeg
places the chapter label and feature headline in the reserved footer.
Five selected shots from the verified browser recording form the four chapters.
The footage plays at its original speed, with cuts between selected moments.

## Data and isolation

- Employer names, role titles, locations, URLs and source publication timestamps
  were retrieved on December 8, 2026. Employer-board descriptions are short AI
  paraphrases of the retrieved posting. The snapshot remains fixed for
  reproducible rendering and does not claim those roles will remain open.
- Jordan Lee, the resume, applications, stage history, outcomes, reminders,
  contacts, interview appointment, and recruiting message are fictional. Seeded
  records include applications at every tracker stage. Example email addresses
  use the reserved `example.com` domain.
- Generated profile analysis, fit explanation, tailored resume, letters, practice
  plan and feedback, outreach, saved answer, mail classification and assistant
  response were recorded from the app's existing RocketRide writer pipeline using
  that fictional resume and the real Figma internship snapshot. The replay uses
  these recorded outputs rather than calling a model during rendering.
- `client.ts` implements a separate in-memory account, serves frozen public
  snapshots, and blocks other external fetches. It contains no credentials and
  never opens the user's account file store or mailbox. Refresh resets the demo.
  The actual Gmail sign-in flow is not depicted or verified by the fictional
  mailbox demonstration.
- The film has a persistent disclosure identifying employer snapshots, fictional
  personal activity and recorded AI output. It neither sends messages nor
  submits applications. The production app source and pipeline definitions are
  imported unchanged.

In the full source walkthrough, the selected Figma role starts outside the fictional
tracker. The recording actually saves it, marks it applied, exports its tailored
resume, captures another real role by URL, then confirms an interview update from
the fictional email. The final workspace contains 13 tracked roles. Existing
fictional interviews remain linked to a different tracked application until the
tour selects Figma explicitly for practice.

## One-minute story

| Time | On screen |
|---|---|
| 00:00 to 00:12 | Real Figma role, match score, freshness warning, selected posting |
| 00:12 to 00:26 | Generate a fit explanation and read the supporting resume evidence |
| 00:26 to 00:42 | Generate a tailored resume, check keywords, review the editable result and export controls |
| 00:42 to 01:00 | Review an interview invitation and confirm the proposed tracker update |

`highlights.mjs` defines the source shots, chapter captions, and cursor timing.
It keeps the normal-speed actions and selected reading pauses from the full
take, then renders through OpenScreen. Exact source ranges, playback speed,
chapter boundaries, and export checks are stored in `verification.json`.

## Reproduce the one-minute demo

With this folder's dependencies, Chromium, FFmpeg, and OpenScreen installed as
described below, run `node highlights.mjs`. It uses the checked-in source recording
and cursor track in `output/calm/`, so no app server, account, or new capture is
needed. `node export-walkthrough.mjs --highlights` re-exports the edited source.

## Reproduce the full source walkthrough

Use the parent JobRadar workspace's installed application dependencies. Install
the separate film tooling with `pnpm install --ignore-workspace` in this folder.
Chromium, FFmpeg and [OpenScreen 2.4.0 or newer](https://getopenscreen.com/) must be
installed. `CHROME_PATH` selects a Chromium executable. `OPENSCREEN_EXE` selects
the OpenScreen executable; the exporter also checks `/Applications` and
`~/Applications` on macOS. No OpenScreen account or AI provider key is needed.

1. `node build.mjs --serve` builds the isolated preview and serves it at
   `http://127.0.0.1:4178`. Keep this process running.
2. In a second terminal in this folder, run `node walkthrough.mjs --rehearse`
   to verify the UI choreography without recording.
3. `node walkthrough.mjs` captures a continuous take at 1440 × 810
   and logs the pointer positions, clicks and releases. Frames are timed by the
   capture clock, so loading, scrolling and page transitions stay in the video.
4. `node export-walkthrough.mjs` writes a portable project and exports through
   OpenScreen's native compositor, with three gentle manual zooms. It adds
   frame-anchored chapter callouts with
   FFmpeg, removes the silent AAC track and compresses the result at high quality
   for sharing, then creates the poster, storyboard and verification report.

Capture fails on browser errors, external browser requests, missing targets,
missed timing, a failed manual capture or an unconfirmed tracker update. The last
result must hold for at least two seconds. Capture checks the viewport geometry
and every requested reading pause. Export verifies the pointer track,
1080p resolution, full recorded duration and zero audio tracks. Temporary frames,
checks, downloads and the intermediate native export stay ignored in `.work/`.
Only the intentional source take and deliverables are tracked in `output/`.

`walkthrough.mjs` uses the headless browser capture technique documented
by [OpenScreen](https://getopenscreen.com/docs/ai-editing/) and its
[CLI](https://getopenscreen.com/docs/cli/). The app's supported v2 project format
and cursor sidecar are created directly; no Codex plugin configuration or user
screen-recording permission is needed for this headless capture and export.

To refresh public data and record new AI output, run
`node --env-file=../.env prepare.mjs` with the parent workspace's existing local
RocketRide connection and configured model provider. This performs provider
requests, with no account-file writes. `--reuse-snapshots` preserves the employer
snapshots and records fresh writer output. Rendering the checked-in data requires
no provider credentials.

## Earlier versions

The full 6-minute, 52-second walkthrough remains in `output/calm/`. Its 16 chapters
and 25 reading pauses are defined in `calm-storyboard.mjs`.
The faster 45-second cursor walkthrough remains in `output/walkthrough/`. Add
`--quick` to both walkthrough scripts to reproduce that choreography. The earlier
still-image montage remains at `output/jobradar-45s.mp4`; its `capture.mjs` and
`render.py` scripts are retained. The one-minute feature demo is the current deliverable.

## Public sources

The snapshot's exact role URLs are in `data/companies.json` and the two
`data/simplify-*.json` files. Retrieval provenance is in `data/sources.json`.

- [Figma employer board](https://boards-api.greenhouse.io/v1/boards/figma/jobs)
- [Databricks employer board](https://boards-api.greenhouse.io/v1/boards/databricks/jobs)
- [Roblox employer board](https://boards-api.greenhouse.io/v1/boards/roblox/jobs)
- [Cloudflare employer board](https://boards-api.greenhouse.io/v1/boards/cloudflare/jobs)
- [Simplify internships](https://github.com/SimplifyJobs/Summer2027-Internships)
- [Simplify new graduate positions](https://github.com/SimplifyJobs/New-Grad-Positions)
