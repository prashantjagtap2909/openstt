# OpenSTT

**A free, open-source speech-to-text studio that runs entirely in your browser.**

No account. No server. No uploads. Your audio never leaves your device.

**Repository:** https://github.com/prashantjagtap2909/openstt
**Live site:** https://openstt.prashantjagtap06532.workers.dev/

![License](https://img.shields.io/badge/license-MIT-blue.svg) ![Next.js](https://img.shields.io/badge/Next.js-16-black) ![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)

OpenSTT opens **straight into the studio** - there is no homepage, no
paywall and no per-minute billing. Drop in an audio or video file (or
record with your microphone), and Whisper transcribes it locally in
your browser. Edit the transcript with synced playback, label
speakers, and export subtitles or text - unlimited and free.

## Features

- **Private by design** - transcription runs on your device with
  Whisper (Tiny/Base models via Transformers.js, in a Web Worker).
  No accounts, no uploads, no per-minute fees - ever.
- **File transcription** - drag-and-drop audio/video, automatic
  16 kHz decoding, voice-activity detection that skips silence,
  chunked progress, and cancel support.
- **Recorder** - record with your microphone (with pause/resume),
  plus optional live captions in Chrome/Edge via the Web Speech API
  (clearly labelled: your browser vendor processes that audio).
- **Transcript studio** - clickable waveform seeking, sentence list
  synced to playback with follow-scroll, inline editing, speaker
  labels with renaming, and find & replace.
- **Exports** - TXT (with timestamps/speakers), SRT, VTT, JSON and
  Markdown - all free, no paywall.
- **Tiny and Base models only** - deliberately small: fast downloads
  and inference in the browser, in English-only and multilingual
  flavours, with translate-to-English on multilingual models.
- **Library** - transcripts and their audio stored locally in
  IndexedDB; reopen with synced playback, re-transcribe any time.
- **Cloudflare-ready** - deploy to Cloudflare Workers in one command
  (`npm run cf:deploy`); COOP/COEP headers enable multi-threaded WASM.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000 - the studio, immediately
```

Requires Node `>= 20`. The first transcription downloads the selected
Whisper model once (Tiny ~80 MB, Base ~150 MB) from Hugging Face; it
is cached in your browser afterwards and works fully offline.

```bash
npm run build      # fully static export into out/
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm test           # Vitest unit tests
npm run cf:deploy  # build + deploy to Cloudflare Workers
```

## Deployment

**Cloudflare Workers (recommended):**

```bash
npx wrangler login
npm run cf:deploy
```

**GitHub Pages:** enable Settings -> Pages -> Source: GitHub Actions;
the included workflow builds with `NEXT_PUBLIC_BASE_PATH=/openstt`
automatically. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## How it works

```
src/app/                  Routes only: / (studio), /models, /library, /settings
src/components/ui/        shadcn-style primitives (button, input, badge, dialog, switch)
src/components/studio/    Studio: source, recorder, waveform, player, transcript editor
src/components/models/    Model comparison page (Tiny/Base only)
src/components/library/   Transcripts library page
src/lib/stt/              audio.ts (decode/VAD) · engine.ts (Whisper) · worker.ts · export.ts
src/lib/storage.ts        IndexedDB transcripts store
src/store/                Zustand store (persisted settings)
src/data/models.ts        Tiny/Base model catalog
```

Audio is decoded to mono 16 kHz samples, split into speech chunks
(voice activity detection, ~28 s max), and sent one by one to a
Whisper pipeline running in a Web Worker
(`@huggingface/transformers`). Timestamps are offset back to file
time, producing the editable, seek-synced transcript.

Honest limits: Tiny/Base are fast but less accurate than large cloud
models on noisy multi-speaker audio; speaker labels are manual
(rename/assign per segment) rather than automatic diarization.

## Design and conventions

Next.js 16 + React 19, Tailwind CSS v4, shadcn/ui "new-york" style,
neutral colour scheme with indigo primary, Inter font,
`--radius: 0.625rem`, Zustand, `@/` aliases, strict TypeScript -
the same conventions as the sibling OpenLaTeX and OpenTTS projects.
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Project files

| File | Purpose |
| --- | --- |
| [LICENSE](LICENSE) | MIT license |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Setup, coding standards, PR checklist |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Contributor Covenant |
| [SECURITY.md](SECURITY.md) | Privately reporting vulnerabilities |
| [SUPPORT.md](SUPPORT.md) | How to get help |
| [GOVERNANCE.md](GOVERNANCE.md) | How decisions are made; project non-negotiables |
| [CHANGELOG.md](CHANGELOG.md) | Release history |
| [CONTRIBUTORS.md](CONTRIBUTORS.md) | Contributor list |
| [CITATION.cff](CITATION.cff) | How to cite OpenSTT |
| [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | Dependency and model licenses |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Engines, worker pipeline and privacy model |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Cloudflare Workers and other hosting |
| [Dockerfile](Dockerfile) | Containerised deployment |
| [.github/](.github) | Issue/PR templates, CI and deploy workflows, Dependabot |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). All four checks must pass:
`lint`, `typecheck`, `test`, `build`.

## License

MIT - see [LICENSE](LICENSE). Models keep their own licenses (see
THIRD_PARTY_NOTICES.md). Free for personal and commercial use,
including self-hosting your own instance.
