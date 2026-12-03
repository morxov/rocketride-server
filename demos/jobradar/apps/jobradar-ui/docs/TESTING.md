# JobRadar regression testing

Run on November 25, 2026 against the private Cloud app `aidenbuck.jobradar`,
including fixes published as registry version 10 (app version 0.3.0).

## Automated and live service checks

- `node --test scripts/tests/features.test.mjs`: 16 passing tests.
- App TypeScript check: passed. Cloud compilation and private publication: passed.
- Changed check scripts: ESLint passed.
- `scripts/check-jobradar-career.mjs`: Cloud writer validation returned zero
  errors and warnings. Fictional-source live tests passed for six candidate
  practice questions, exact source-supported stories, practice feedback,
  networking outreach and an application answer within its requested target.
- Storage tests cover failed reads, rollback after failed writes, recovery,
  serialized updates, expiration and conditional writes. The new regression
  exercises actual tracker functions with a stale view, plan updates, failed
  note saves, status changes, posting closure/reopening and disk reopening.

## Real screen-control coverage on Cloud

All mutations used records explicitly prefixed `JobRadar Regression`. Original
resume/profile and existing applications were preserved. Post-cleanup SDK reads
confirmed the original profile, resume, preferences and three application records
were byte-for-byte unchanged, with zero remaining career fixtures. Cleanup removes only
known fixture records and their related cache/reminder/stat entries.

| Flow                 | Checks                                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Manual capture       | Required title, private URL rejection, normalized duplicate rejection, long saved description, successful Cloud save and reload            |
| Application plan     | Priority, checklist completion, add/remove custom step, notes, status transition, reload and independent backing-file verification         |
| Contacts             | Invalid email rejection, create, edit, mark contacted, search, reload, remove confirmation and cancellation                                |
| Answer bank          | Manual create, edit without duplication, invalid drafting limit, search, clipboard contents, reload, remove confirmation and cancellation  |
| Interviews           | Required time and minimum duration validation, seeded-event edit, saved duration/title, persistence, remove confirmation and cancellation  |
| Interview generation | Real Cloud practice plan, candidate-facing questions, separate employer questions, supported evidence, cache refresh after writer revision |
| Posting retrieval    | Successful Firecrawl read, DNS failure on reserved `.invalid` host, visible error and re-enabled form controls                             |
| Responsive layout    | Desktop, 768 px tablet and 390 px phone; header containment, drawer bounds, long posting and career forms                                  |
| Keyboard             | Career tabs support Home, End and arrow navigation with selected-tab updates                                                               |

## Bugs found and corrected

1. Whole-record note, status and posting-closure saves could replace newer plan
   fields. They now compose field updates against the latest in-page record.
   Note-save failures also produce a visible error instead of an unhandled rejection.
2. The wrapped phone navigation retained a percentage height and overlapped the
   page. Its phone height is now automatic.
3. The job drawer remained 620 px wide on phones. It is capped to its containing
   viewport, with scrolling tabs and wrapping posting text.
4. Empty searches described an empty account. Existing libraries now show
   specific no-match messages.
5. The model put employer questions in candidate practice. The prompt now
   explicitly separates these, uses a new pipeline project ID and binds saved
   plans to the writer revision as well as the source resume.

## Limits of this pass

- This is a targeted regression, not exhaustive browser/device certification.
  Native Safari/Firefox, physical touch devices and screen readers were not tested.
- Chrome's native empty date-time picker could not be reliably driven by the
  automation tool. Required-field validation was verified. Cloud interview editing
  used a seeded fictional event with a valid time; initial creation through the
  native picker was covered locally in the preceding acceptance pass.
- Destructive UI confirmations were cancelled. Fixture cleanup used the SDK;
  successful permanent deletion was not clicked in the production UI.
- There was no full browser-offline or server-restart test. Backend fault injection
  covers storage failures; the browser pass covers a real posting DNS failure.
- Concurrent editing across tabs/devices remains unsupported by file snapshots.
  Use one active editing page per account. This was not stress-tested against real
  account data, because a stale page can overwrite another page's snapshot.
- Unsaved form edits and generated drafts are temporary and can be lost when
  switching workspace tabs. Save library records before navigating away.
- Gmail remains disconnected at the user's request. OAuth consent, real inbox
  access, external calendar writes, mail delivery and automatic applications were
  outside this pass. Drafting does not send anything.

## December 2, 2026: empty Cloud job cache

The demo dashboard displayed `Unexpected end of JSON input`. SDK reads and file
metadata confirmed `.jobradar/v1/jobs.json` existed with zero bytes. User and seen
snapshots remained readable. The cause of the earlier truncation was not established.

The storage reader now rebuilds empty/malformed job-cache snapshots and ignores
malformed cached JSON index values. It validates snapshot rows and keeps unreadable
user/seen files protected from writes. Authorization failures still propagate.
The dashboard no longer describes an initial failed refresh as caught up.

- 19 Node tests passed, including an actual refresh against a mocked public feed
  starting with empty, truncated and structurally invalid snapshots.
- TypeScript, script ESLint and Cloud build/private publication passed (registry v11).
- Real Chrome screen control verified the recovered dashboard: 1,621 postings
  checked, 67 matches, no JSON error, then another successful Check now refresh.
- Post-refresh SDK comparison confirmed the original profile, resume, preferences,
  career record and all three tracked applications were unchanged. The reconstructed
  job cache was valid JSON. Private verification copies and probe files were removed.

Rebuilding the disposable cache restarts its first-seen/repost history. This fix
recovers that cache; it does not add cross-device locking or atomic file replacement.

## December 2, 2026: profile and application workspace (0.4.0)

Published privately as registry v13 after a v12 screen-control pass and a small
validation-message correction.

- 22 Node tests and TypeScript checks passed. New tests cover reviewed identity
  normalization, one-snapshot saves/rollback, LinkedIn URL validation, source-bound
  profile review, evidence filtering, alert freshness, hidden/tracked exclusions,
  unsafe links, pause and fingerprint deduplication.
- `scripts/check-jobradar-workspace.mjs` validated the new profile and writer
  revisions on Cloud with no errors/warnings. Fictional LinkedIn-style text
  extraction, evidence-supported profile analysis and cover-letter generation passed.
- Real Cloud screen control exercised invalid alert scores, preference save, pause,
  unread filtering, and quick actions opening the correct Resume/letter tab.
- A clearly named QA role was used for actual resume generation, cover-letter
  generation, manual letter edits, save and reopen. Backing-file checks confirmed
  the tailored resume, edited letter, read state, score preference and pause persisted.
- Fictional pasted LinkedIn text reached the review screen. An empty reviewed name
  was blocked, then the import was discarded. A stale validation message after
  discard was corrected. Successful identity replacement was tested automatically,
  rather than replacing the user's real source in the browser.
- Profile analysis ran through the UI and displayed five source-verified quotes.
  That useful source-bound review was retained. All fixture roles, documents,
  alert rows, notification fingerprints and seen markers were removed. Original
  source/profile, preferences, identity provenance, career records and tracked roles
  were compared against the private pre-test snapshot and preserved.
- The Profile flow fit a 390 px viewport without document overflow. Navigation can
  scroll horizontally at narrow widths. Final screens were also checked at 768 px.

Alerts require the app to stay open and use the ten-minute poll. There is no
background push, social integration or automatic application submission. LinkedIn
intake uses text/PDF supplied by the user; its URL field is reference metadata.
Cover-letter word targets are advisory and over-target drafts show a word-count
warning for manual editing. Human review remains necessary for every generated claim.
