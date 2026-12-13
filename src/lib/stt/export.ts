import { formatTimestamp } from "@/lib/utils";
import type { TranscriptSegment } from "@/types";

function srtTime(sec: number): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.floor((safe - Math.floor(safe)) * 1000);
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(h)}:${p(m)}:${p(s)},${p(ms, 3)}`;
}

function vttTime(sec: number): string {
  return srtTime(sec).replace(",", ".");
}

export function segmentsToTxt(segments: TranscriptSegment[], withTimestamps = false, withSpeakers = false): string {
  return segments
    .map((s) => {
      const prefix = `${withTimestamps ? `[${formatTimestamp(s.start)}] ` : ""}${withSpeakers && s.speaker ? `${s.speaker}: ` : ""}`;
      return `${prefix}${s.text.trim()}`;
    })
    .join("\n");
}

export function segmentsToSrt(segments: TranscriptSegment[]): string {
  return segments
    .map((s, i) => `${i + 1}\n${srtTime(s.start)} --> ${srtTime(s.end)}\n${s.speaker ? `<v ${s.speaker}>${s.text.trim()}</v>` : s.text.trim()}`)
    .join("\n\n") + "\n";
}

export function segmentsToVtt(segments: TranscriptSegment[]): string {
  const cues = segments
    .map((s) => `${vttTime(s.start)} --> ${vttTime(s.end)}\n${s.speaker ? `<v ${s.speaker}>${s.text.trim()}</v>` : s.text.trim()}`)
    .join("\n\n");
  return `WEBVTT\n\n${cues}\n`;
}

export function segmentsToMarkdown(segments: TranscriptSegment[]): string {
  return segments
    .map((s) => `- **[${formatTimestamp(s.start)}]**${s.speaker ? ` ${s.speaker}:` : ""} ${s.text.trim()}`)
    .join("\n") + "\n";
}

export function segmentsToJson(segments: TranscriptSegment[]): string {
  return JSON.stringify(
    segments.map((s) => ({ start: round3(s.start), end: round3(s.end), text: s.text.trim(), speaker: s.speaker || undefined })),
    null,
    2
  );
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function renameSpeaker(segments: TranscriptSegment[], from: string, to: string): TranscriptSegment[] {
  const next = to.trim();
  if (!next) return segments;
  return segments.map((s) => (s.speaker === from ? { ...s, speaker: next } : s));
}

export function replaceInSegments(segments: TranscriptSegment[], find: string, replacement: string): { segments: TranscriptSegment[]; count: number } {
  if (!find) return { segments, count: 0 };
  let count = 0;
  const next = segments.map((s) => {
    const parts = s.text.split(find);
    count += parts.length - 1;
    return parts.length > 1 ? { ...s, text: parts.join(replacement) } : s;
  });
  return { segments: next, count };
}

export function uniqueSpeakers(segments: TranscriptSegment[]): string[] {
  return [...new Set(segments.map((s) => s.speaker).filter(Boolean))];
}
