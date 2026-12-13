import type { AudioChunk } from "@/types";

export const TARGET_SAMPLE_RATE = 16000;

/** Decode any browser-playable audio/video file to mono 16 kHz Float32 samples. */
export async function decodeTo16kMono(source: Blob): Promise<{ samples: Float32Array; sampleRate: number; durationSec: number }> {
  const arrayBuffer = await source.arrayBuffer();
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx({ sampleRate: TARGET_SAMPLE_RATE });
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const mono = mixToMono(decoded);
    return { samples: mono, sampleRate: TARGET_SAMPLE_RATE, durationSec: decoded.duration };
  } finally {
    void ctx.close().catch(() => {});
  }
}

export function mixToMono(buffer: AudioBuffer): Float32Array {
  const channels = buffer.numberOfChannels;
  const len = buffer.length;
  if (channels === 1) return new Float32Array(buffer.getChannelData(0));
  const out = new Float32Array(len);
  const parts: Float32Array[] = [];
  for (let c = 0; c < channels; c++) parts.push(buffer.getChannelData(c));
  for (let i = 0; i < len; i++) {
    let sum = 0;
    for (const p of parts) sum += p[i];
    out[i] = sum / channels;
  }
  return out;
}

/** Peak amplitude per bucket, for drawing a waveform. */
export function computePeaks(samples: Float32Array, buckets = 240): number[] {
  if (!samples.length || buckets <= 0) return [];
  const per = Math.max(1, Math.floor(samples.length / buckets));
  const peaks: number[] = [];
  for (let b = 0; b < buckets; b++) {
    let max = 0;
    const start = b * per;
    const end = Math.min(samples.length, start + per);
    for (let i = start; i < end; i++) {
      const v = Math.abs(samples[i]);
      if (v > max) max = v;
    }
    peaks.push(max);
  }
  return peaks;
}

function windowRms(samples: Float32Array, start: number, end: number): number {
  let sum = 0;
  const n = Math.max(1, end - start);
  for (let i = start; i < end; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / n);
}

/**
 * Split audio into speech chunks (max ~28 s each) using energy-based
 * voice activity detection: short RMS windows, adaptive threshold from
 * loud windows, silence gaps trimmed, long speech split at the quietest
 * point near the limit. Falls back to fixed windows when VAD is off.
 */
export function chunkAudio(samples: Float32Array, sampleRate: number, useVad: boolean, maxChunkSec = 28): AudioChunk[] {
  const duration = samples.length / sampleRate;
  if (!useVad) {
    const chunks: AudioChunk[] = [];
    const win = Math.floor(sampleRate * maxChunkSec);
    for (let start = 0; start < samples.length; start += win) {
      const slice = samples.slice(start, start + win);
      if (slice.length > sampleRate * 0.2) {
        chunks.push({ startSec: start / sampleRate, endSec: (start + slice.length) / sampleRate, samples: slice });
      }
    }
    return chunks;
  }

  const winSec = 0.03;
  const win = Math.max(1, Math.floor(sampleRate * winSec));
  const windows = Math.floor(samples.length / win);
  if (windows === 0) return [];
  const rms: number[] = new Array(windows);
  let peak = 0;
  for (let w = 0; w < windows; w++) {
    rms[w] = windowRms(samples, w * win, (w + 1) * win);
    if (rms[w] > peak) peak = rms[w];
  }
  if (peak <= 0.0001) return [];
  const threshold = Math.max(0.008, peak * 0.12);

  // Speech regions in window indices, bridging gaps shorter than 350 ms.
  const regions: { start: number; end: number }[] = [];
  let current: { start: number; end: number } | null = null;
  for (let w = 0; w < windows; w++) {
    const speech = rms[w] >= threshold;
    if (speech) {
      if (!current) current = { start: w, end: w + 1 };
      else current.end = w + 1;
    } else if (current) {
      const gapWindows = 12; // ~360 ms
      let bridged = false;
      for (let k = w + 1; k <= Math.min(windows - 1, w + gapWindows); k++) {
        if (rms[k] >= threshold) { bridged = true; break; }
      }
      if (!bridged) { regions.push(current); current = null; }
    }
  }
  if (current) regions.push(current);

  // Merge neighbouring regions (gap <= 1.5s, total span <= 20s) so Whisper
  // gets longer context per call instead of many tiny fragments.
  const merged: { start: number; end: number }[] = [];
  for (const r of regions) {
    const last = merged[merged.length - 1];
    if (last && (r.start - last.end) * winSec <= 1.5 && (r.end - last.start) * winSec <= 20) {
      last.end = r.end;
    } else {
      merged.push({ ...r });
    }
  }
  regions.length = 0;
  regions.push(...merged);

  const padSec = 0.15;
  const chunks: AudioChunk[] = [];
  for (const region of regions) {
    let startWin = region.start;
    const endWin = region.end;
    while (startWin < endWin) {
      const remainingSec = (endWin - startWin) * winSec;
      let endAt = endWin;
      if (remainingSec > maxChunkSec) {
        // Split at the quietest window near the max length (search last 40%).
        let splitWin = startWin + Math.floor(maxChunkSec / winSec);
        let quietest = Infinity;
        const searchFrom = Math.floor((startWin + splitWin) / 2);
        for (let w = searchFrom; w < splitWin; w++) {
          if (rms[w] < quietest) { quietest = rms[w]; splitWin = w; }
        }
        endAt = splitWin;
      }
      const startSample = Math.max(0, Math.floor((startWin * winSec - padSec) * sampleRate));
      const endSample = Math.min(samples.length, Math.ceil((endAt * winSec + padSec) * sampleRate));
      const slice = samples.slice(startSample, endSample);
      if (slice.length > sampleRate * 0.15) {
        chunks.push({ startSec: startSample / sampleRate, endSec: endSample / sampleRate, samples: slice });
      }
      startWin = endAt;
    }
  }
  void duration;
  return chunks;
}
