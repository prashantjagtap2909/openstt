# Contributing to OpenSTT

Thank you for helping build a free, private speech-to-text studio.
This project is frontend-only (Next.js, React, TypeScript) - there is
no backend to run.

## Setup

```bash
git clone https://github.com/prashantjagtap2909/openstt.git
cd open-stt
npm install
npm run dev        # http://localhost:3000  (opens the studio directly)
```

Node `>= 20` is required. Whisper models (Tiny/Base only) download
from Hugging Face on first transcription and are cached in the
browser - transcription itself is fully offline afterwards.

## Before you open a PR

```bash
npm run lint       # ESLint (Next.js config)
npm run typecheck  # tsc --noEmit
npm test           # Vitest unit tests (audio chunking, exports)
npm run build      # production build (fully static export to out/)
```

All four must pass. Add or update tests for anything in `src/lib/stt/`
(VAD chunking, subtitle/text export, speaker helpers) - those are
pure functions and easy to test.

## Code standards

- **TypeScript + TSX everywhere.** No `.js`/`.jsx` source files. Strict mode is on.
- **File layout:** `src/app` (routes only), `src/components/ui`
  (shadcn-style primitives), `src/components/<feature>`,
  `src/lib/stt` (Whisper engine, worker, audio, exports),
  `src/lib/storage.ts` (IndexedDB), `src/store`, `src/types`, `src/data`.
- **Imports:** always `@/...` aliases.
- **Styling:** Tailwind v4 + tokens in `src/app/globals.css`
  (neutral, indigo primary, `--radius: 0.625rem`).
- **State:** Zustand/persist for settings; transcripts + audio blobs
  in IndexedDB. Everything stays in the browser - **never add a
  server, upload, analytics, or account**. The one labelled exception
  is the optional Chrome/Edge live-captions mode (Web Speech API),
  whose privacy note must stay visible in the UI.
- **Worker:** Whisper inference runs in `src/lib/stt/worker.ts`;
  keep chunk payloads transferable (copy ArrayBuffers before posting)
  and keep the main-thread fallback in `engine.ts` working.
- **Models:** only Tiny and Base Whisper checkpoints (see
  `src/data/models.ts`). Adding a larger model needs a discussion
  issue first (download size and speed in-browser).
- **Icons:** `lucide-react` only. Plain hyphens (`-`) in user-visible text.

## Commits and PRs

- Small, focused commits; imperative summary.
- Describe what changed and how you verified it (tests; browser used
  for transcription testing, model, and sample audio characteristics).
- Update `CHANGELOG.md` under *Unreleased* for user-visible changes.

## Reporting bugs

Use the bug-report template. Include: browser/OS, model, language,
file type/duration, the exact behaviour, and console errors. Never
attach private recordings to public issues.
