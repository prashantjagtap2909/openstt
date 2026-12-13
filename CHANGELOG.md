# Changelog

All notable changes to OpenSTT are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Studio-first interface: the app opens straight into speech-to-text at `/` - no homepage, no sign-up, no per-minute fees.
- Whisper transcription in a Web Worker with Tiny/Base models only (English and multilingual), automatic language detection, and translate-to-English on multilingual models.
- File transcription with drag-and-drop, 16 kHz decoding, voice-activity chunking, progress reporting, and cancellation.
- Microphone recording with pause/resume, plus optional live captions via the Web Speech API (Chrome/Edge, clearly labelled).
- Transcript editor with clickable waveform seeking, synced playback highlighting, follow-scroll, speaker labels with renaming, and find & replace.
- Free exports: TXT (timestamps/speakers), SRT, VTT, JSON and Markdown.
- Library page storing transcripts and audio locally in IndexedDB; Models comparison page; Settings page (model, language, VAD, storage, cache clearing).
- Cloudflare Workers deployment (`wrangler.jsonc`, COOP/COEP `_headers`, `cf:deploy` script) plus GitHub Pages fallback workflow.
- Design tokens, file layout and coding standards matched to the reference client (Next.js 16, React 19, Tailwind v4, shadcn/new-york, Zustand).

## [1.0.0] - 2026-12-13

### Added
- Initial open-source release.
