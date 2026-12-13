# Governance

OpenSTT is maintained by its contributors under the MIT license.

## Maintainers

- Day-to-day maintainers review issues and pull requests, merge code,
  and cut releases.
- A maintainer is anyone with merge access to the main branch who has
  a track record of accepted contributions.
- New maintainers are added by consensus of existing maintainers.

## Decision making

- Small changes (bug fixes, docs, small features) are merged after
  review and green CI (`lint`, `typecheck`, `test`, `build`).
- Larger changes (new engines, storage format, model additions) start
  as a GitHub issue describing the proposal before a pull request.
- Disagreements are resolved by discussion; if consensus is not reached,
  a maintainer makes the final call and records the reasoning in the PR.

## Non-negotiables

1. **Frontend-only and private.** No server processing of audio, no
   accounts, no telemetry by default. Content never leaves the
   browser (the labelled Chrome live-captions exception aside).
2. **No homepage/paywall.** The app opens straight into the studio
   and every export is free.
3. **Tiny and Base models only** in the browser build - larger models
   need a discussion first.
4. **MIT licensed.** Code remains MIT; models keep their own licenses
   (see THIRD_PARTY_NOTICES.md).

## Releases

- Versions follow SemVer. Release notes go in CHANGELOG.md.
- `main` is always buildable; releases are cut from tagged commits.
