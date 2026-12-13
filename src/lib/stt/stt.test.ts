import { describe, expect, it } from "vitest";
import { chunkAudio, computePeaks } from "./audio";
import { renameSpeaker, replaceInSegments, segmentsToJson, segmentsToSrt, segmentsToTxt, segmentsToVtt, uniqueSpeakers } from "./export";
import type { TranscriptSegment } from "@/types";

const SEGMENTS: TranscriptSegment[] = [
  { id: "1", start: 0, end: 2.5, text: "Hello world.", speaker: "Speaker 1" },
  { id: "2", start: 3, end: 5.25, text: "This is a test.", speaker: "Speaker 2" },
];

describe("exports", () => {
  it("formats SRT cues", () => {
    const srt = segmentsToSrt(SEGMENTS);
    expect(srt).toContain("1\n00:00:00,000 --> 00:00:02,500");
    expect(srt).toContain("2\n00:00:03,000 --> 00:00:05,250");
    expect(srt).toContain("<v Speaker 2>This is a test.</v>");
  });

  it("formats VTT", () => {
    const vtt = segmentsToVtt(SEGMENTS);
    expect(vtt.startsWith("WEBVTT")).toBe(true);
    expect(vtt).toContain("00:00:03.000 --> 00:00:05.250");
  });

  it("formats TXT with timestamps and speakers", () => {
    const txt = segmentsToTxt(SEGMENTS, true, true);
    expect(txt).toContain("[00:00] Speaker 1: Hello world.");
    expect(txt).toContain("[00:03] Speaker 2: This is a test.");
  });

  it("formats JSON", () => {
    const parsed = JSON.parse(segmentsToJson(SEGMENTS)) as { start: number; text: string }[];
    expect(parsed[0]).toMatchObject({ start: 0, end: 2.5, text: "Hello world." });
    expect(parsed.length).toBe(2);
  });
});

describe("segment editing helpers", () => {
  it("renames a speaker everywhere", () => {
    const renamed = renameSpeaker(SEGMENTS, "Speaker 2", "Alice");
    expect(uniqueSpeakers(renamed)).toEqual(["Speaker 1", "Alice"]);
  });

  it("replaces text and counts occurrences", () => {
    const { segments, count } = replaceInSegments(SEGMENTS, "test", "demo");
    expect(count).toBe(1);
    expect(segments[1].text).toBe("This is a demo.");
  });
});

function synth(sr: number, parts: { at: number; dur: number }[], totalSec: number): Float32Array {
  const samples = new Float32Array(Math.floor(sr * totalSec));
  for (const p of parts) {
    const start = Math.floor(p.at * sr);
    const len = Math.floor(p.dur * sr);
    for (let i = 0; i < len; i++) {
      samples[start + i] = 0.6 * Math.sin(2 * Math.PI * 220 * (i / sr));
    }
  }
  return samples;
}

describe("chunkAudio VAD", () => {
  it("returns no chunks for silence", () => {
    expect(chunkAudio(new Float32Array(16000 * 2), 16000, true)).toEqual([]);
  });

  it("finds speech bursts and skips the silence between them", () => {
    const samples = synth(16000, [{ at: 1, dur: 1 }, { at: 2.5, dur: 1 }], 4);
    const chunks = chunkAudio(samples, 16000, true);
    expect(chunks.length).toBeGreaterThanOrEqual(1);
    // No chunk should lie entirely inside the 2.05s-2.45s silence gap
    // (150 ms padding into the gap edges is expected and fine).
    for (const c of chunks) {
      expect(c.startSec >= 2.05 && c.endSec <= 2.45).toBe(false);
    }
    expect(chunks[0].startSec).toBeLessThan(1.2);
    // Nearby bursts merge into one chunk for better Whisper context.
    expect(chunks.length).toBe(1);
    expect(chunks[0].endSec).toBeGreaterThan(3.4);
  });

  it("without VAD, windows the whole file", () => {
    const samples = synth(16000, [{ at: 0, dur: 3 }], 3);
    const chunks = chunkAudio(samples, 16000, false, 1);
    expect(chunks.length).toBe(3);
  });
});

describe("computePeaks", () => {
  it("returns one peak per bucket within 0..1", () => {
    const samples = synth(16000, [{ at: 0, dur: 1 }], 1);
    const peaks = computePeaks(samples, 100);
    expect(peaks.length).toBe(100);
    expect(peaks.every((p) => p >= 0 && p <= 1)).toBe(true);
    expect(Math.max(...peaks)).toBeGreaterThan(0.5);
  });
});
