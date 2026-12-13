export type ThemeMode = "light" | "dark" | "system";
export type ModelId = "tiny.en" | "base.en" | "tiny" | "base";
export type TranscribeTask = "transcribe" | "translate";

export interface SttSettings {
  theme: ThemeMode;
  modelId: ModelId;
  /** "auto" or a Whisper language code (en, es, fr, ...). */
  language: string;
  task: TranscribeTask;
  vad: boolean;
  followScroll: boolean;
  playbackRate: number;
}

export interface TranscriptSegment {
  id: string;
  start: number; // seconds
  end: number; // seconds
  text: string;
  speaker: string;
}

export interface TranscriptItem {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  durationSec: number;
  modelId: ModelId;
  language: string;
  task: TranscribeTask;
  segments: TranscriptSegment[];
  audioName: string;
  audioBlob?: Blob;
}

export interface AudioChunk {
  startSec: number;
  endSec: number;
  samples: Float32Array;
}

export interface WhisperChunkResult {
  start: number;
  end: number;
  text: string;
}
