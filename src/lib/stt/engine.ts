import type { WhisperChunkResult } from "@/types";
import { modelById } from "@/data/models";

export type EngineProgress = { status: string; file?: string; progress?: number; loaded?: number; total?: number };

export interface TranscribeOptions {
  language: string; // "auto" or a Whisper language code/name
  task: "transcribe" | "translate";
}

interface WhisperPipeline {
  (audio: Float32Array, options: Record<string, unknown>): Promise<{
    text: string;
    chunks?: { timestamp: [number, number | null]; text: string }[];
  }>;
}

let pipelinePromise: Promise<WhisperPipeline> | null = null;
let loadedModelId = "";

async function loadPipeline(modelKey: string, onProgress?: (p: EngineProgress) => void): Promise<WhisperPipeline> {
  const info = modelById(modelKey as never);
  if (pipelinePromise && loadedModelId === info.repoId) return pipelinePromise;
  loadedModelId = info.repoId;
  pipelinePromise = (async () => {
    const mod = (await import("@huggingface/transformers")) as unknown as {
      pipeline: (task: string, model: string, options: Record<string, unknown>) => Promise<WhisperPipeline>;
      env?: { allowLocalModels?: boolean };
    };
    if (mod.env) mod.env.allowLocalModels = false;
    return mod.pipeline("automatic-speech-recognition", info.repoId, {
      progress_callback: (p: EngineProgress) => onProgress?.(p),
    });
  })().catch((err) => {
    pipelinePromise = null;
    loadedModelId = "";
    throw err;
  });
  return pipelinePromise;
}

export async function initTranscriber(modelKey: string, onProgress?: (p: EngineProgress) => void): Promise<void> {
  await loadPipeline(modelKey, onProgress);
}

/** Transcribe one audio chunk (16 kHz mono samples). Timestamps are relative to the chunk. */
export async function transcribeChunk(
  modelKey: string,
  samples: Float32Array,
  options: TranscribeOptions,
  onProgress?: (p: EngineProgress) => void
): Promise<WhisperChunkResult[]> {
  const pipe = await loadPipeline(modelKey, onProgress);
  const info = modelById(modelKey as never);
  const callOptions: Record<string, unknown> = {
    return_full_text: false,
    chunk_length_s: 30,
    stride_length_s: 5,
  };
  // English-only checkpoints reject task/language generation options.
  if (!info.englishOnly) {
    callOptions.task = options.task;
    if (options.language && options.language !== "auto") callOptions.language = options.language;
  }
  const out = await pipe(samples, callOptions);
  const chunks = out.chunks ?? [];
  if (chunks.length > 0) {
    return chunks
      .map((c) => ({ start: c.timestamp[0] ?? 0, end: c.timestamp[1] ?? (c.timestamp[0] ?? 0), text: c.text.trim() }))
      .filter((c) => c.text.length > 0);
  }
  const text = out.text?.trim() ?? "";
  return text ? [{ start: 0, end: 0, text }] : [];
}
