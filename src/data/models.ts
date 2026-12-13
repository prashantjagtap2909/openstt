import type { ModelId } from "@/types";

export interface ModelInfo {
  id: ModelId;
  /** Hugging Face model id (Transformers.js ONNX weights). */
  repoId: string;
  label: string;
  sizeLabel: string;
  languagesLabel: string;
  speedLabel: string;
  accuracyLabel: string;
  description: string;
  multilingual: boolean;
  englishOnly: boolean;
}

/**
 * Only Tiny and Base checkpoints are offered, in English-only and
 * multilingual flavours. Bigger models (small and up) are intentionally
 * out of scope: they are slow and heavy in the browser.
 */
export const MODELS: ModelInfo[] = [
  {
    id: "base.en",
    repoId: "onnx-community/whisper-base.en",
    label: "Base (English) - Recommended",
    sizeLabel: "~150 MB",
    languagesLabel: "English",
    speedLabel: "Balanced",
    accuracyLabel: "Good",
    description: "Best balance of speed and accuracy for English lectures, meetings and interviews.",
    multilingual: false,
    englishOnly: true,
  },
  {
    id: "base",
    repoId: "onnx-community/whisper-base",
    label: "Base (Multilingual)",
    sizeLabel: "~150 MB",
    languagesLabel: "99 languages",
    speedLabel: "Balanced",
    accuracyLabel: "Good",
    description: "Same size as Base, but transcribes or translates 99 languages to English text.",
    multilingual: true,
    englishOnly: false,
  },
  {
    id: "tiny.en",
    repoId: "onnx-community/whisper-tiny.en",
    label: "Tiny (English)",
    sizeLabel: "~80 MB",
    languagesLabel: "English",
    speedLabel: "Fastest",
    accuracyLabel: "Draft quality",
    description: "Fastest download and inference. Good for quick captions and draft transcripts.",
    multilingual: false,
    englishOnly: true,
  },
  {
    id: "tiny",
    repoId: "onnx-community/whisper-tiny",
    label: "Tiny (Multilingual)",
    sizeLabel: "~80 MB",
    languagesLabel: "99 languages",
    speedLabel: "Fastest",
    accuracyLabel: "Draft quality",
    description: "Lightweight multilingual model for fast rough transcripts in many languages.",
    multilingual: true,
    englishOnly: false,
  },
];

export const DEFAULT_MODEL: ModelId = "base.en";

export function modelById(id: ModelId): ModelInfo {
  return MODELS.find((m) => m.id === id) ?? MODELS[0];
}

export const LANGUAGES: { code: string; label: string }[] = [
  { code: "auto", label: "Auto-detect" },
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pt", label: "Portuguese" },
  { code: "hi", label: "Hindi" },
  { code: "ja", label: "Japanese" },
  { code: "zh", label: "Chinese" },
  { code: "ko", label: "Korean" },
  { code: "ar", label: "Arabic" },
  { code: "ru", label: "Russian" },
  { code: "nl", label: "Dutch" },
  { code: "pl", label: "Polish" },
  { code: "tr", label: "Turkish" },
  { code: "sv", label: "Swedish" },
  { code: "id", label: "Indonesian" },
];
