/// <reference lib="webworker" />
import { initTranscriber, transcribeChunk } from "./engine";

type InMessage =
  | { type: "load"; requestId: number; modelId: string }
  | { type: "chunk"; requestId: number; modelId: string; samples: ArrayBuffer; language: string; task: "transcribe" | "translate" };

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (event: MessageEvent<InMessage>) => {
  const msg = event.data;
  const progress = (p: { status: string; file?: string; progress?: number }) => {
    ctx.postMessage({ type: "progress", requestId: msg.requestId, ...p });
  };
  try {
    if (msg.type === "load") {
      await initTranscriber(msg.modelId, progress);
      ctx.postMessage({ type: "ready", requestId: msg.requestId });
    } else if (msg.type === "chunk") {
      const samples = new Float32Array(msg.samples);
      const segments = await transcribeChunk(msg.modelId, samples, { language: msg.language, task: msg.task }, progress);
      ctx.postMessage({ type: "chunk-done", requestId: msg.requestId, segments });
    }
  } catch (err) {
    ctx.postMessage({
      type: "error",
      requestId: msg.requestId,
      message: err instanceof Error ? err.message : "Speech recognition failed in worker.",
    });
  }
};
