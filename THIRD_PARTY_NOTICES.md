# Third-party notices

OpenSTT is MIT-licensed (see LICENSE). It is built on the following
open-source libraries and models, each under its own license. This
file is a summary; the authoritative license text ships with each
package in `node_modules/<package>/LICENSE`.

## Runtime dependencies

| Package | Purpose | License |
| --- | --- | --- |
| next | React framework / static export | MIT |
| react, react-dom | UI runtime | MIT |
| tailwindcss, @tailwindcss/postcss, tw-animate-css | Styling | MIT |
| zustand | State management | MIT |
| lucide-react | Icons | ISC |
| class-variance-authority | Variant styling helpers | Apache-2.0 |
| clsx, tailwind-merge | Class-name utilities | MIT |
| @huggingface/transformers | Whisper inference runtime (ONNX/WASM/WebGPU) | Apache-2.0 |

## Models (downloaded at runtime from Hugging Face, cached in browser)

| Model | Purpose | License |
| --- | --- | --- |
| onnx-community/whisper-tiny.en | English transcription (offline) | MIT (Whisper) / Apache-2.0 (weights conversion) |
| onnx-community/whisper-base.en | English transcription, recommended | MIT / Apache-2.0 |
| onnx-community/whisper-tiny | Multilingual transcription/translation | MIT / Apache-2.0 |
| onnx-community/whisper-base | Multilingual transcription/translation | MIT / Apache-2.0 |

## Browser APIs

- Live captions mode uses the browser Web Speech API
  (`SpeechRecognition`, Chrome/Edge). In Chrome that processing is
  performed by the browser vendor, which is why the UI labels it.
- File transcription never uploads audio anywhere.

## Development dependencies

| Package | Purpose | License |
| --- | --- | --- |
| typescript | Type checking | Apache-2.0 |
| eslint, eslint-config-next | Linting | MIT |
| vitest | Unit tests | MIT |
| wrangler | Cloudflare Workers deployment CLI | MIT |
| @types/* | Type declarations | MIT |
