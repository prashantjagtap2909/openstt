# Architecture

OpenSTT is a **frontend-only** Next.js application. There is no
backend, no database and no audio ever leaves the browser (apart from
the one-time Whisper model download, and the clearly-labelled optional
Chrome live-captions mode).

## Data flow

```
/ (studio)                  /models             /library            /settings
    |                         |                    |                   |
    +------ Zustand store (localStorage: settings)
    +------ IndexedDB (transcripts + audio blobs)
    +------ Web Worker (Whisper inference, off the UI thread)
```

- **Settings** (`src/store/sttStore.ts`) - Zustand with `persist`
  under `openstt-store-v1`.
- **Library** (`src/lib/storage.ts`) - IndexedDB store of transcripts
  (segments, model, language) with their source audio blobs.

## Transcription pipeline

```
file / recording blob
  -> decodeTo16kMono()        (Web Audio, 16 kHz mono Float32)
  -> chunkAudio()             (VAD energy windows, ~28 s speech chunks)
  -> worker transcribe        (Whisper Tiny/Base, chunk timestamps)
  -> offset segments          (segment times in file seconds)
  -> editable transcript      (seek-synced playback, speaker labels)
  -> exports                  (TXT / SRT / VTT / JSON / MD)
```

- **Engine** (`src/lib/stt/engine.ts`) - Transformers.js
  `automatic-speech-recognition` pipeline, lazy-imported and cached
  per model. Only Tiny and Base checkpoints are offered
  (`src/data/models.ts`); weights download once from Hugging Face.
- **Worker** (`src/lib/stt/worker.ts`) - the same engine functions run
  in a Web Worker with a small request/response protocol
  (`load` / `chunk` / `progress` / `chunk-done` / `error`). Chunk
  samples are transferred (copied first, since transfer detaches).
  If Worker construction or inference fails, the studio falls back to
  the same engine on the main thread.
- **VAD** (`src/lib/stt/audio.ts`) - 30 ms RMS
  windows with an adaptive threshold (peak-relative), gap bridging
  (~360 ms), 150 ms padding, and long-speech splitting at the quietest
  window near the limit. This keeps Whisper calls short and avoids
  silence hallucinations.
- **Live captions** - Chrome/Edge `SpeechRecognition` with interim
  results, kept separate from Whisper transcripts and labelled in the
  UI because Chrome processes that audio in the cloud.

## Speaker labels

Segments carry a `speaker` string (default `Speaker 1`). Users can
reassign per segment and bulk-rename via the editor dialog; exports
include labels (`<v Speaker>` in SRT/VTT). Automatic ML diarization is
intentionally not bundled in v1 - it needs additional heavy models
and is documented as future work in the README roadmap.

## Routing and deployment

Static export (`output: "export"`, `trailingSlash: true`) produces
four routes in `out/`: `/` (studio - intentionally no homepage),
`/models`, `/library`, `/settings`.

**Cloudflare Workers is the primary target**: `wrangler.jsonc` serves
`out/` as Workers Static Assets, and `public/_headers` sends
`Cross-Origin-Opener-Policy: same-origin` plus
`Cross-Origin-Embedder-Policy: credentialless`, enabling
multi-threaded WASM for Whisper where supported. GitHub Pages remains
a fallback (the workflow builds with `NEXT_PUBLIC_BASE_PATH=/openstt`).

## Privacy model

Audio is decoded and transcribed locally; transcripts and audio stay
in IndexedDB on the user's device. No analytics, no accounts, no
uploads - except the labelled, opt-in Chrome live-captions mode and
the one-time public model download. Report vulnerabilities via
[SECURITY.md](../SECURITY.md).
