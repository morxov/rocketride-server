# JobRadar: cursor-following product demo

The [finished silent MP4](output/walkthrough/jobradar-cursor-demo.mp4) is a
continuous 45-second walkthrough rendered with OpenScreen 2.4.0. It follows
recorded cursor movements and clicks with smooth zooms, cursor motion blur and
click bounce. The output is 1920 × 1080 at 30 fps, with no audio track.

The [editable OpenScreen project](output/walkthrough/jobradar.openscreen), source
take, pointer telemetry, [storyboard](output/walkthrough/storyboard.jpg) and
[verification](output/walkthrough/verification.json) are included. Keep the project
beside its recording and cursor sidecar when moving it between computers. The
callout text and timing are stored separately in `callouts.json`. Re-running the
exporter resolves the source path for the current computer.

The existing JobRadar screens and RocketRide shell components provide the UI.
`?walkthrough` renders the app directly, with a small demo disclosure. OpenScreen
adds the finished frame, smooth cursor and camera movement. FFmpeg places the
short callouts on the final frame so they stay fixed during pans. There
are no slideshow cuts or prerecorded stills in this version.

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

In walkthrough mode, the selected Figma role starts outside the fictional
tracker. The recording actually saves it, marks it applied, exports its tailored
resume, captures another real role by URL, then confirms an interview update from
the fictional email. The final workspace contains 13 tracked roles. Existing
fictional interviews remain linked to a different tracked application until the
tour selects Figma explicitly for practice.

## Story

| Time | On screen |
|---|---|
| 00:00 to 00:07 | Dashboard, job search, freshness filter, real Figma role, fit explanation |
| 00:07 to 00:16 | Tailored resume, keyword coverage, TXT download, cover letter and application plan |
| 00:16 to 00:25 | Tracker, actual manual job capture, fictional email review and confirmed update |
| 00:25 to 00:33 | Alert inbox, networking outreach, interview schedule and practice feedback |
| 00:33 to 00:40 | Saved answer bank, search assistant and source-grounded profile analysis |
| 00:40 to 00:45 | Funnel analytics, weekly goal and application cadence |

This is an overview of the main feature areas. The runtime does not allow a
thorough explanation of every setting or time to read entire documents.

## Reproduce the cursor walkthrough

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
3. `node walkthrough.mjs` captures a continuous 45-second take at 3200 × 1800
   and logs the pointer positions, clicks and releases. Frames are timed by the
   capture clock, so loading, scrolling and page transitions stay in the video.
4. `node export-walkthrough.mjs` writes a portable project and exports through
   OpenScreen's native compositor, with five cursor-following zooms and a
   gentle closing zoom on the analytics. It adds frame-anchored callouts with
   FFmpeg, removes the silent AAC track and compresses the result at high quality
   for sharing, then creates the poster, storyboard and verification report.

Capture fails on browser errors, external browser requests, missing targets,
missed timing, a failed manual capture or an unconfirmed tracker update. The last
result must hold for at least two seconds. Export verifies the pointer track,
1080p resolution, 45-second duration and zero audio tracks. Temporary frames,
checks, downloads and the intermediate native export stay ignored in `.work/`.
Only the intentional source take and deliverables are tracked in `output/`.

`walkthrough.mjs` uses the headless high-resolution capture technique documented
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

## Earlier montage

The earlier still-image montage remains at `output/jobradar-45s.mp4`; its
`capture.mjs` and `render.py` scripts are retained. The cursor walkthrough above is
the current deliverable.

## Public sources

The snapshot's exact role URLs are in `data/companies.json` and the two
`data/simplify-*.json` files. Retrieval provenance is in `data/sources.json`.

- [Figma employer board](https://boards-api.greenhouse.io/v1/boards/figma/jobs)
- [Databricks employer board](https://boards-api.greenhouse.io/v1/boards/databricks/jobs)
- [Roblox employer board](https://boards-api.greenhouse.io/v1/boards/roblox/jobs)
- [Cloudflare employer board](https://boards-api.greenhouse.io/v1/boards/cloudflare/jobs)
- [Simplify internships](https://github.com/SimplifyJobs/Summer2027-Internships)
- [Simplify new graduate positions](https://github.com/SimplifyJobs/New-Grad-Positions)
