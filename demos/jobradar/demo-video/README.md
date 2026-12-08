# JobRadar: 45-second silent demo

The finished [1080p MP4](output/jobradar-45s.mp4) is exactly 45 seconds long and
has no audio track. [Verification](output/verification.json) records the duration,
resolution, browser checks and successful downloads.

The film renders the existing JobRadar React screens and RocketRide shell
components. It covers all eight main navigation areas and the four Career tools
tabs in 15 chapters. The short runtime makes this a feature overview; it does not
show every setting or pause long enough to read entire documents.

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

## Chapters

Each chapter lasts three seconds. Resume editing, manual capture and planning,
mail confirmation, and interview practice include additional views within their
chapter.

| Time | Feature area |
|---|---|
| 00:00 | Dashboard, new matches and follow-ups |
| 00:03 | Resume/LinkedIn import, preferences and profile analysis |
| 00:06 | Search, filters, match scores, freshness and duplicate merging |
| 00:09 | Role-specific fit explanation |
| 00:12 | Resume tailoring, keyword coverage, editing and export |
| 00:15 | Cover letter and drafting workspace |
| 00:18 | Application board, notes, reminders and CSV export |
| 00:21 | Manual job capture, saved descriptions and application plans |
| 00:24 | Role alert settings and inbox |
| 00:27 | Fictional email review and confirmed tracker update |
| 00:30 | Search assistant |
| 00:33 | Networking contacts, outreach drafts and follow-up dates |
| 00:36 | Interview schedule, calendar export and practice feedback |
| 00:39 | Reusable answer bank and application drafting |
| 00:42 | Funnel analytics, weekly goals and application cadence |

## Reproduce

Use the parent JobRadar workspace's installed application dependencies. Install
the separate film tooling with `pnpm install --ignore-workspace` in this folder.
Chromium and FFmpeg must be installed. `CHROME_PATH` can select a Chromium
executable; otherwise capture uses Playwright's installed browser or an existing
macOS headless-shell installation.

1. `node build.mjs --serve` builds the isolated preview and serves it at
   `http://127.0.0.1:4178`. Keep this process running.
2. In a second terminal in this folder, run `node capture.mjs`.
3. Run `python3 render.py` to create the MP4, poster and verification report.

Capture asserts the seeded email really moves the selected application to
Interview, saves actual TXT, CSV and iCalendar downloads, and fails on browser
errors or external browser requests. Rendering checks 1920 × 1080, 30 fps,
45 seconds and zero audio tracks. Temporary screenshots, browser downloads,
bundles and video segments stay ignored in `.work/` and `dist/`.

To refresh public data and record new AI output, run
`node --env-file=../.env prepare.mjs` with the parent workspace's existing local
RocketRide connection and configured model provider. This performs provider
requests. It never writes account files. `--reuse-snapshots` preserves the
employer snapshots and records fresh writer output. Rendering the checked-in
snapshots requires no provider credentials.

## Public sources

The snapshot's exact role URLs are in `data/companies.json` and the two
`data/simplify-*.json` files. Retrieval provenance is in `data/sources.json`.

- [Figma employer board](https://boards-api.greenhouse.io/v1/boards/figma/jobs)
- [Databricks employer board](https://boards-api.greenhouse.io/v1/boards/databricks/jobs)
- [Roblox employer board](https://boards-api.greenhouse.io/v1/boards/roblox/jobs)
- [Cloudflare employer board](https://boards-api.greenhouse.io/v1/boards/cloudflare/jobs)
- [Simplify internships](https://github.com/SimplifyJobs/Summer2027-Internships)
- [Simplify new graduate positions](https://github.com/SimplifyJobs/New-Grad-Positions)
