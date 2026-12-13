"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle, Captions, Check, Copy, FileAudio, FileUp, Library, Loader2, Mic, Moon,
  Pause, Play, Search, Settings as SettingsIcon, Square, Sun, Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { LANGUAGES, modelById } from "@/data/models";
import { chunkAudio, computePeaks, decodeTo16kMono } from "@/lib/stt/audio";
import { renameSpeaker, replaceInSegments, segmentsToJson, segmentsToMarkdown, segmentsToSrt, segmentsToTxt, segmentsToVtt, uniqueSpeakers } from "@/lib/stt/export";
import { getTranscript, saveTranscript } from "@/lib/storage";
import { clamp, downloadBlob, formatDuration, formatTimestamp, generateId, slugify, cn } from "@/lib/utils";
import { useSttStore } from "@/store/sttStore";
import type { TranscriptSegment, WhisperChunkResult } from "@/types";

type Status = "idle" | "loading-audio" | "transcribing" | "ready" | "error";
type SourceMode = "file" | "record";

interface LoadedAudio {
  name: string;
  blob: Blob;
  url: string;
  durationSec: number;
  samples: Float32Array;
  peaks: number[];
}

interface WorkerReply {
  type: string;
  requestId: number;
  segments?: WhisperChunkResult[];
  message?: string;
  status?: string;
  file?: string;
  progress?: number;
}

function formatProgress(p: { status?: string; file?: string; progress?: number }): string {
  if (p.status === "ready") return "Model ready - transcribing...";
  if (p.status === "downloading" || p.status === "download") {
    const pct = typeof p.progress === "number" ? (p.progress <= 1 ? Math.round(p.progress * 100) : Math.round(p.progress)) : null;
    return `Downloading model ${p.file ?? ""} ${pct !== null ? `${pct}%` : ""}`.trim();
  }
  return p.status ? `Loading model (${p.status})...` : "Loading model...";
}

export function Studio() {
  const hydrated = useSttStore((s) => s.hydrated);
  const settings = useSttStore((s) => s.settings);
  const updateSettings = useSttStore((s) => s.updateSettings);

  const [mode, setMode] = React.useState<SourceMode>("file");
  const [audio, setAudio] = React.useState<LoadedAudio | null>(null);
  const [title, setTitle] = React.useState("Untitled transcript");
  const [segments, setSegments] = React.useState<TranscriptSegment[]>([]);
  const [status, setStatus] = React.useState<Status>("idle");
  const [progressLabel, setProgressLabel] = React.useState("");
  const [chunkProgress, setChunkProgress] = React.useState({ done: 0, total: 0 });
  const [errorMsg, setErrorMsg] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [currentTime, setCurrentTime] = React.useState(0);
  const [dragOver, setDragOver] = React.useState(false);
  const [findText, setFindText] = React.useState("");
  const [replaceText, setReplaceText] = React.useState("");
  const [renameOpen, setRenameOpen] = React.useState(false);
  const [speakerNames, setSpeakerNames] = React.useState<Record<string, string>>({});
  const [recording, setRecording] = React.useState(false);
  const [recPaused, setRecPaused] = React.useState(false);
  const [recSeconds, setRecSeconds] = React.useState(0);
  const [liveOn, setLiveOn] = React.useState(false);
  const [liveInterim, setLiveInterim] = React.useState("");
  const [liveFinal, setLiveFinal] = React.useState("");

  const audioElRef = React.useRef<HTMLAudioElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const workerRef = React.useRef<Worker | null>(null);
  const useWorkerRef = React.useRef(true);
  const pendingRef = React.useRef(new Map<number, { resolve: (r: WorkerReply) => void; reject: (e: Error) => void }>());
  const requestIdRef = React.useRef(0);
  const progressCbRef = React.useRef<(p: { status?: string; file?: string; progress?: number }) => void>(() => {});
  const cancelRef = React.useRef(false);
  const mediaRef = React.useRef<MediaRecorder | null>(null);
  const mediaChunksRef = React.useRef<Blob[]>([]);
  const streamRef = React.useRef<MediaStream | null>(null);
  const recTimerRef = React.useRef<number | null>(null);
  const recognitionRef = React.useRef<unknown>(null);
  const segmentRefs = React.useRef(new Map<string, HTMLLIElement | null>());
  const noticeTimer = React.useRef<number | null>(null);

  const model = modelById(settings.modelId);
  const effectiveTask = model.englishOnly ? "transcribe" : settings.task;
  const isDark = settings.theme === "dark";
  const busy = status === "transcribing" || status === "loading-audio";

  const showNotice = React.useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 4000);
  }, []);

  /* ---------- audio loading ---------- */

  const loadAudioBlob = React.useCallback(async (blob: Blob, name: string) => {
    setStatus("loading-audio");
    setErrorMsg("");
    try {
      const decoded = await decodeTo16kMono(blob);
      setAudio((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { name, blob, url: URL.createObjectURL(blob), durationSec: decoded.durationSec, samples: decoded.samples, peaks: computePeaks(decoded.samples, 280) };
      });
      setTitle(name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "Untitled transcript");
      setSegments([]);
      setCurrentTime(0);
      setStatus("idle");
    } catch {
      setStatus("error");
      setErrorMsg("Could not decode that file. Try an MP3, WAV, M4A, WebM or MP4 file your browser can play.");
    }
  }, []);

  const handleFile = React.useCallback((list: FileList | null) => {
    const file = list?.[0];
    if (file) void loadAudioBlob(file, file.name);
  }, [loadAudioBlob]);

  /* Open a library item passed via sessionStorage (from /library). */
  React.useEffect(() => {
    if (!hydrated) return;
    const id = sessionStorage.getItem("openstt:openItemId");
    if (!id) return;
    sessionStorage.removeItem("openstt:openItemId");
    void getTranscript(id).then(async (item) => {
      if (!item) return;
      updateSettings({ modelId: item.modelId, language: item.language, task: item.task });
      setSegments(item.segments);
      setTitle(item.title);
      if (item.audioBlob) await loadAudioBlob(item.audioBlob, item.audioName);
      else setSegments(item.segments);
    }).catch(() => {});
  }, [hydrated, loadAudioBlob, updateSettings]);

  /* ---------- waveform ---------- */

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !audio) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = 72 * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const color = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() || "#6366f1";
    const playedRatio = audio.durationSec > 0 ? currentTime / audio.durationSec : 0;
    const barW = canvas.width / audio.peaks.length;
    audio.peaks.forEach((peak, i) => {
      const h = Math.max(2 * dpr, peak * canvas.height * 0.92);
      const x = i * barW;
      const y = (canvas.height - h) / 2;
      ctx.fillStyle = color;
      ctx.globalAlpha = i / audio.peaks.length <= playedRatio ? 1 : 0.35;
      ctx.fillRect(x, y, Math.max(1, barW - 1), h);
    });
    ctx.globalAlpha = 1;
  }, [audio, currentTime, settings.theme]);

  /* ---------- playback sync ---------- */

  const activeSegment = React.useMemo(() => {
    if (!segments.length) return null;
    let current: TranscriptSegment | null = null;
    for (const s of segments) {
      if (s.start <= currentTime + 0.05) current = s;
      else break;
    }
    return current;
  }, [segments, currentTime]);

  React.useEffect(() => {
    if (!activeSegment || !settings.followScroll) return;
    segmentRefs.current.get(activeSegment.id)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeSegment, settings.followScroll]);

  React.useEffect(() => {
    if (audioElRef.current) audioElRef.current.playbackRate = settings.playbackRate;
  }, [settings.playbackRate, audio]);

  const seekTo = (sec: number) => {
    const el = audioElRef.current;
    if (!el) return;
    el.currentTime = clamp(sec, 0, Math.max(0, audio?.durationSec ?? sec));
    setCurrentTime(el.currentTime);
  };

  /* ---------- worker plumbing ---------- */

  const handleWorkerReply = React.useCallback((data: WorkerReply) => {
    if (data.type === "progress") { progressCbRef.current(data); return; }
    const pending = pendingRef.current.get(data.requestId);
    if (!pending) return;
    pendingRef.current.delete(data.requestId);
    if (data.type === "error") pending.reject(new Error(data.message || "Worker error"));
    else pending.resolve(data);
  }, []);

  const ensureWorker = React.useCallback((): Worker | null => {
    if (!useWorkerRef.current) return null;
    if (workerRef.current) return workerRef.current;
    try {
      const w = new Worker(new URL("../../lib/stt/worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e) => handleWorkerReply(e.data as WorkerReply);
      w.onerror = () => {
        useWorkerRef.current = false;
        pendingRef.current.forEach((p) => p.reject(new Error("Worker failed; retrying on the main thread.")));
        pendingRef.current.clear();
      };
      workerRef.current = w;
      return w;
    } catch {
      useWorkerRef.current = false;
      return null;
    }
  }, [handleWorkerReply]);

  const callWorker = React.useCallback((msg: Record<string, unknown>, withSamples?: Float32Array): Promise<WorkerReply> => {
    const worker = ensureWorker();
    if (!worker) return Promise.reject(new Error("Worker unavailable"));
    const requestId = ++requestIdRef.current;
    return new Promise<WorkerReply>((resolve, reject) => {
      pendingRef.current.set(requestId, { resolve, reject });
      if (withSamples) {
        const copy = withSamples.slice();
        worker.postMessage({ ...msg, requestId, samples: copy.buffer }, [copy.buffer]);
      } else {
        worker.postMessage({ ...msg, requestId });
      }
    });
  }, [ensureWorker]);

  /* ---------- transcription ---------- */

  const transcribe = React.useCallback(async () => {
    if (!audio) return;
    cancelRef.current = false;
    setErrorMsg("");
    setStatus("transcribing");
    setSegments([]);
    setProgressLabel("Preparing audio...");
    progressCbRef.current = (p) => setProgressLabel(formatProgress(p));
    const chunks = chunkAudio(audio.samples, 16000, settings.vad);
    if (chunks.length === 0) {
      setStatus("error");
      setErrorMsg("No speech detected in this audio (only silence or noise). Try another file or turn off Voice activity detection in Settings.");
      return;
    }
    setChunkProgress({ done: 0, total: chunks.length });
    const collected: TranscriptSegment[] = [];
    let workerReady = false;
    try {
      const worker = ensureWorker();
      if (worker) {
        setProgressLabel(`Loading ${model.label}...`);
        await callWorker({ type: "load", modelId: settings.modelId });
        workerReady = true;
      } else {
        const engine = await import("@/lib/stt/engine");
        await engine.initTranscriber(settings.modelId, (p) => setProgressLabel(formatProgress(p)));
      }
      for (let i = 0; i < chunks.length; i++) {
        if (cancelRef.current) break;
        const chunk = chunks[i];
        setProgressLabel(`Transcribing sentence group ${i + 1} of ${chunks.length}...`);
        let parts: WhisperChunkResult[];
        if (workerReady) {
          try {
            const reply = await callWorker({ type: "chunk", modelId: settings.modelId, language: settings.language, task: effectiveTask }, chunk.samples);
            parts = reply.segments ?? [];
          } catch {
            workerReady = false;
            useWorkerRef.current = false;
            workerRef.current?.terminate();
            workerRef.current = null;
            const engine = await import("@/lib/stt/engine");
            parts = await engine.transcribeChunk(settings.modelId, chunk.samples.slice(), { language: settings.language, task: effectiveTask }, (p) => setProgressLabel(formatProgress(p)));
          }
        } else {
          const engine = await import("@/lib/stt/engine");
          parts = await engine.transcribeChunk(settings.modelId, chunk.samples.slice(), { language: settings.language, task: effectiveTask }, (p) => setProgressLabel(formatProgress(p)));
        }
        for (const part of parts) {
          const start = chunk.startSec + part.start;
          const end = part.end > part.start ? chunk.startSec + part.end : chunk.endSec;
          collected.push({ id: generateId(), start, end: Math.max(end, start + 0.3), text: part.text, speaker: "Speaker 1" });
        }
        setSegments([...collected]);
        setChunkProgress({ done: i + 1, total: chunks.length });
      }
      if (cancelRef.current) {
        setStatus("ready");
        setProgressLabel("");
        showNotice(`Stopped after ${collected.length} segments.`);
        return;
      }
      if (collected.length === 0) {
        setStatus("error");
        setErrorMsg("No speech was recognized. Try the Base model, a clearer recording, or a different language setting.");
        return;
      }
      setStatus("ready");
      setProgressLabel("");
      setTitle((prev) => (prev === "Untitled transcript" ? audio.name.replace(/\.[^.]+$/, "") : prev));
      showNotice(`Transcription complete: ${collected.length} segments.`);
    } catch (err) {
      if (!cancelRef.current) {
        setStatus("error");
        setErrorMsg(err instanceof Error ? err.message : "Transcription failed. Check your connection for the one-time model download, then try again.");
        setProgressLabel("");
      }
    }
  }, [audio, settings.modelId, settings.language, settings.vad, effectiveTask, ensureWorker, callWorker, showNotice, model.label]);

  const cancelTranscribe = () => {
    cancelRef.current = true;
    workerRef.current?.terminate();
    workerRef.current = null;
    useWorkerRef.current = true;
    pendingRef.current.forEach((p) => p.reject(new Error("Cancelled")));
    pendingRef.current.clear();
    setStatus(segments.length ? "ready" : "idle");
    setProgressLabel("");
  };

  /* ---------- recording ---------- */

  const startRecording = async () => {
    setErrorMsg("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      mediaRef.current = rec;
      mediaChunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data.size) mediaChunksRef.current.push(e.data); };
      rec.onstop = () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        if (recTimerRef.current) window.clearInterval(recTimerRef.current);
        setRecording(false);
        setRecPaused(false);
        setRecSeconds(0);
        const type = rec.mimeType || "audio/webm";
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        const blob = new Blob(mediaChunksRef.current, { type });
        if (blob.size > 0) void loadAudioBlob(blob, `recording-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${ext}`);
      };
      rec.start(500);
      setRecording(true);
      setRecPaused(false);
      setRecSeconds(0);
      recTimerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      setErrorMsg("Microphone access was denied or unavailable. Allow microphone permission, or import an audio file instead.");
    }
  };

  const toggleRecPause = () => {
    const rec = mediaRef.current;
    if (!rec) return;
    if (recPaused) { rec.resume(); setRecPaused(false); if (!recTimerRef.current) recTimerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000); }
    else { rec.pause(); setRecPaused(true); if (recTimerRef.current) { window.clearInterval(recTimerRef.current); recTimerRef.current = null; } }
  };

  const stopRecording = () => { mediaRef.current?.stop(); };

  /* ---------- live captions (Chrome/Edge Web Speech) ---------- */

  const startLive = () => {
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    const Ctor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => Record<string, unknown>) | undefined;
    if (!Ctor) { setErrorMsg("Live captions need Chrome or Edge (Web Speech API). File transcription works in any modern browser."); return; }
    const rec = new Ctor() as unknown as {
      continuous: boolean; interimResults: boolean; lang: string;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>>; resultIndex: number }) => void) | null;
      onerror: ((e: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void; stop: () => void;
    };
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = settings.language === "auto" ? "en-US" : settings.language;
    rec.onresult = (e) => {
      let interim = "";
      let finals = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const text = r[0]?.transcript ?? "";
        const isFinal = (r as unknown as { isFinal?: boolean }).isFinal;
        if (isFinal) finals += text + " ";
        else interim += text;
      }
      if (finals) setLiveFinal((prev) => prev + finals);
      setLiveInterim(interim);
    };
    rec.onerror = (e) => { if (e.error === "not-allowed") setErrorMsg("Microphone permission was denied for live captions."); };
    rec.onend = () => setLiveOn(false);
    recognitionRef.current = rec;
    try { rec.start(); setLiveOn(true); setErrorMsg(""); } catch { setErrorMsg("Could not start live captions."); }
  };

  const stopLive = () => {
    const rec = recognitionRef.current as { stop?: () => void } | null;
    try { rec?.stop?.(); } catch { /* noop */ }
    setLiveOn(false);
    setLiveInterim("");
  };

  React.useEffect(() => () => {
    cancelRef.current = true;
    workerRef.current?.terminate();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    stopLive();
    if (recTimerRef.current) window.clearInterval(recTimerRef.current);
  }, []);

  /* ---------- edits & exports ---------- */

  const updateSegment = (id: string, patch: Partial<TranscriptSegment>) =>
    setSegments((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const words = React.useMemo(() => segments.reduce((n, s) => n + s.text.trim().split(/\s+/).filter(Boolean).length, 0), [segments]);

  const doReplace = () => {
    const { segments: next, count } = replaceInSegments(segments, findText, replaceText);
    setSegments(next);
    showNotice(count ? `Replaced ${count} occurrence${count === 1 ? "" : "s"}.` : "Nothing to replace.");
  };

  const applyRenames = () => {
    let next = segments;
    for (const [from, to] of Object.entries(speakerNames)) {
      if (to.trim() && to.trim() !== from) next = renameSpeaker(next, from, to.trim());
    }
    setSegments(next);
    setRenameOpen(false);
    showNotice("Speaker names updated.");
  };

  const saveToLibrary = async () => {
    if (!audio) return;
    try {
      await saveTranscript({
        id: generateId(),
        title: title.trim() || "Untitled transcript",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        durationSec: audio.durationSec,
        modelId: settings.modelId,
        language: settings.language,
        task: effectiveTask,
        segments,
        audioName: audio.name,
        audioBlob: audio.blob,
      });
      showNotice("Saved to Library.");
    } catch {
      setErrorMsg("Could not save to the Library (browser storage may be full). You can still export the transcript.");
    }
  };

  const exportDownload = (kind: "txt" | "srt" | "vtt" | "json" | "md") => {
    const base = slugify(title);
    if (kind === "txt") downloadBlob(segmentsToTxt(segments, true, true), `${base}.txt`);
    if (kind === "srt") downloadBlob(segmentsToSrt(segments), `${base}.srt`, "text/plain;charset=utf-8");
    if (kind === "vtt") downloadBlob(segmentsToVtt(segments), `${base}.vtt`, "text/vtt;charset=utf-8");
    if (kind === "json") downloadBlob(segmentsToJson(segments), `${base}.json`, "application/json");
    if (kind === "md") downloadBlob(segmentsToMarkdown(segments), `${base}.md`, "text/markdown;charset=utf-8");
  };

  const copyTranscript = async () => {
    try {
      await navigator.clipboard.writeText(segmentsToTxt(segments, false, true));
      showNotice("Transcript copied to clipboard.");
    } catch {
      showNotice("Clipboard unavailable in this browser - use an export instead.");
    }
  };

  if (!hydrated) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><Mic className="size-6" /></span>
          <p className="text-sm">Loading OpenSTT…</p>
        </div>
      </div>
    );
  }

  const progressPct = chunkProgress.total ? Math.round((chunkProgress.done / chunkProgress.total) * 100) : 0;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3 sm:px-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0" title="OpenSTT studio">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Mic className="size-5" /></span>
          <span className="hidden leading-tight min-[900px]:block">
            <span className="block text-sm font-bold tracking-tight">OpenSTT</span>
            <span className="block text-[10px] text-muted-foreground">free · open source · no sign-up</span>
          </span>
        </Link>
        <span className="mx-1 hidden h-6 w-px bg-border sm:block" />
        <span className="hidden items-center gap-1 text-[11px] text-muted-foreground lg:flex"><Check className="size-3.5 text-emerald-600" /> 100% in your browser</span>
        <div className="ml-auto flex items-center gap-1.5">
          <Link href="/models" prefetch={false} className="hidden sm:inline-flex"><Button variant="ghost" size="sm"><Captions className="size-4" /><span className="hidden xl:inline">Models</span></Button></Link>
          <Link href="/library" prefetch={false}><Button variant="ghost" size="sm" title="Library" aria-label="Library"><Library className="size-4" /><span className="hidden xl:inline">Library</span></Button></Link>
          <Link href="/settings" prefetch={false}><Button variant="ghost" size="icon" title="Settings" aria-label="Settings"><SettingsIcon className="size-4" /></Button></Link>
          <Button variant="ghost" size="icon" title={isDark ? "Switch to light theme" : "Switch to dark theme"} aria-label="Toggle theme" onClick={() => updateSettings({ theme: isDark ? "light" : "dark" })}>
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
          <Button size="sm" className="ml-1 min-w-[104px]" disabled={!audio || busy} onClick={() => void transcribe()}>
            {status === "transcribing" ? <Loader2 className="size-4 animate-spin" /> : <Captions className="size-4" />}
            {status === "transcribing" ? "Transcribing" : "Transcribe"}
          </Button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="rounded-xl border bg-card shadow-xs">
            <div className="flex flex-wrap items-center gap-1.5 border-b px-3 py-2">
              <div className="flex rounded-lg border bg-muted/50 p-0.5" role="group" aria-label="Audio source">
                <button type="button" onClick={() => setMode("file")} className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer", mode === "file" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}>
                  <FileAudio className="size-3.5" /> File
                </button>
                <button type="button" onClick={() => setMode("record")} className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer", mode === "record" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}>
                  <Mic className="size-3.5" /> Record
                </button>
              </div>
              <span className="ml-auto flex items-center gap-1.5">
                {audio ? (
                  <>
                    <span className="max-w-44 truncate text-xs text-muted-foreground" title={audio.name}>{audio.name}</span>
                    <Badge variant="secondary">{formatDuration(audio.durationSec)}</Badge>
                  </>
                ) : (
                  <span className="text-xs text-muted-foreground">No audio loaded</span>
                )}
              </span>
            </div>

            {mode === "file" ? (
              <div
                className={cn("m-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors", dragOver && "border-primary bg-accent/50")}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files); }}
              >
                <FileUp className="mx-auto size-8 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">Drop an audio or video file here</p>
                <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                  MP3, WAV, M4A, WebM, MP4 and more. The file is transcribed locally with Whisper - it is never uploaded anywhere.
                </p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => fileInputRef.current?.click()}>
                  <FileAudio className="size-4" /> Browse files
                </Button>
                <input ref={fileInputRef} type="file" accept="audio/*,video/*,.mp3,.wav,.m4a,.webm,.mp4,.ogg,.flac" className="hidden" aria-label="Import audio file"
                  onChange={(e) => { handleFile(e.target.files); e.target.value = ""; }} />
              </div>
            ) : (
              <div className="m-3 rounded-xl border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  {!recording ? (
                    <Button size="sm" onClick={() => void startRecording()}><Mic className="size-4" /> Start recording</Button>
                  ) : (
                    <>
                      <Button size="sm" variant="outline" onClick={toggleRecPause}>{recPaused ? <Play className="size-4" /> : <Pause className="size-4" />}{recPaused ? "Resume" : "Pause"}</Button>
                      <Button size="sm" variant="destructive" onClick={stopRecording}><Square className="size-4" /> Stop</Button>
                      <Badge variant={recPaused ? "secondary" : "destructive"} className="tabular-nums">{formatDuration(recSeconds)}{recPaused ? " · paused" : ""}</Badge>
                    </>
                  )}
                  <span className="ml-auto">
                    {liveOn ? (
                      <Button size="sm" variant="destructive" onClick={stopLive}><Square className="size-4" /> Stop live captions</Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={startLive} title="Real-time captions via Chrome/Edge Web Speech (audio is processed by your browser vendor)"><Captions className="size-4" /> Live captions</Button>
                    )}
                  </span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                  Recorded audio stays in this tab until you transcribe it. Live captions use Chrome/Edge’s built-in speech recognition.
                </p>
                {(liveOn || liveFinal || liveInterim) ? (
                  <div className="mt-3 rounded-lg bg-muted/60 p-3 text-sm leading-relaxed" aria-live="polite">
                    <span className="font-medium">{liveFinal}</span>
                    <span className="text-muted-foreground">{liveInterim}</span>
                  </div>
                ) : null}
              </div>
            )}

            {audio ? (
              <div className="px-4 pb-4">
                <canvas
                  ref={canvasRef}
                  className="h-[72px] w-full cursor-pointer rounded-lg bg-muted/40"
                  role="img"
                  aria-label="Audio waveform - click to seek"
                  onClick={(e) => {
                    const rect = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
                    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
                    seekTo(ratio * audio.durationSec);
                  }}
                />
                <audio
                  ref={audioElRef}
                  src={audio.url}
                  controls
                  preload="metadata"
                  className="mt-2 w-full"
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  aria-label="Audio playback"
                >
                  <track kind="captions" />
                </audio>
              </div>
            ) : null}
          </section>

          {errorMsg ? (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <section className="flex flex-col rounded-xl border bg-card shadow-xs">
            <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
              <Captions className="size-4 text-muted-foreground" />
              <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Transcript title"
                className="min-w-28 flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-muted-foreground" placeholder="Transcript title" />
              <Badge variant="secondary">{segments.length} segments</Badge>
              {notice ? <span className="text-xs font-medium text-primary">{notice}</span> : null}
            </div>

            {segments.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Captions className="mx-auto size-9 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">No transcript yet</p>
                <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                  {audio ? "Press Transcribe (top right) and the Whisper model will write the words here, in your browser." : "Load or record audio above, then press Transcribe."}
                </p>
                {status === "loading-audio" ? <p className="mt-3 flex items-center justify-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Decoding audio…</p> : null}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-1.5 border-b px-3 py-2">
                  <div className="relative min-w-36 flex-1 sm:max-w-44">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input value={findText} onChange={(e) => setFindText(e.target.value)} placeholder="Find in transcript" aria-label="Find in transcript"
                      className="h-8 w-full rounded-md border bg-transparent pl-8 pr-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]" />
                  </div>
                  <input value={replaceText} onChange={(e) => setReplaceText(e.target.value)} placeholder="Replace with" aria-label="Replace with"
                    className="h-8 w-32 rounded-md border bg-transparent px-2.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]" />
                  <Button variant="outline" size="sm" disabled={!findText} onClick={doReplace}>Replace all</Button>
                  <Button variant="ghost" size="sm" onClick={() => { setSpeakerNames(Object.fromEntries(uniqueSpeakers(segments).map((s) => [s, s]))); setRenameOpen(true); }}>Rename speakers</Button>
                  <span className="ml-auto flex flex-wrap items-center gap-1.5">
                    <Button variant="outline" size="sm" disabled={status === "transcribing"} onClick={saveToLibrary}>Save to library</Button>
                    <Button variant="ghost" size="sm" onClick={copyTranscript}><Copy className="size-3.5" /> Copy</Button>
                    <Button variant="ghost" size="sm" onClick={() => exportDownload("txt")}>TXT</Button>
                    <Button variant="ghost" size="sm" onClick={() => exportDownload("srt")}>SRT</Button>
                    <Button variant="ghost" size="sm" onClick={() => exportDownload("vtt")}>VTT</Button>
                    <Button variant="ghost" size="sm" onClick={() => exportDownload("json")}>JSON</Button>
                    <Button variant="ghost" size="sm" onClick={() => exportDownload("md")}>MD</Button>
                  </span>
                </div>
                <ol className="max-h-[480px] overflow-y-auto p-2">
                  {segments.map((seg) => {
                    const active = activeSegment?.id === seg.id;
                    return (
                      <li
                        key={seg.id}
                        ref={(el) => { if (el) segmentRefs.current.set(seg.id, el); else segmentRefs.current.delete(seg.id); }}
                        className={cn("flex items-start gap-2 rounded-lg px-2 py-1.5", active ? "bg-accent" : "hover:bg-accent/50")}
                      >
                        <button
                          type="button"
                          onClick={() => { seekTo(seg.start); void audioElRef.current?.play().catch(() => {}); }}
                          className="mt-1 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-primary hover:bg-primary/10 cursor-pointer"
                          title="Play from here"
                        >
                          {formatTimestamp(seg.start)}
                        </button>
                        <select
                          value={seg.speaker}
                          onChange={(e) => updateSegment(seg.id, { speaker: e.target.value })}
                          aria-label="Speaker label"
                          className="mt-0.5 h-6 shrink-0 cursor-pointer rounded-md border bg-background px-1 text-[11px] font-medium outline-none"
                        >
                          {[...new Set([...uniqueSpeakers(segments), "Speaker 1", "Speaker 2", "Speaker 3"])].map((name) => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                        <textarea
                          value={seg.text}
                          rows={2}
                          onChange={(e) => updateSegment(seg.id, { text: e.target.value })}
                          aria-label={`Transcript segment at ${formatTimestamp(seg.start)}`}
                          className="min-w-0 flex-1 resize-none bg-transparent px-1 py-0.5 text-sm leading-relaxed outline-none"
                        />
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-4 py-2 text-[11px] text-muted-foreground">
              <span>{words.toLocaleString()} words</span>
              <span>{model.label}</span>
              <span>{settings.language === "auto" ? "Auto language" : settings.language}</span>
              <span>{effectiveTask === "translate" ? "Translate to English" : "Transcribe"}</span>
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-4">
          <section className="rounded-xl border bg-card p-4 shadow-xs lg:sticky lg:top-20">
            <h2 className="text-sm font-semibold">Transcription settings</h2>
            <div className="mt-3 space-y-3">
              <div>
                <label htmlFor="stt-model" className="mb-1.5 block text-xs font-medium text-muted-foreground">Model (Tiny / Base only)</label>
                <select id="stt-model" value={settings.modelId} disabled={busy}
                  onChange={(e) => updateSettings({ modelId: e.target.value as typeof settings.modelId })}
                  className="h-10 w-full cursor-pointer rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]">
                  {["tiny.en", "base.en", "tiny", "base"].map((id) => {
                    const m = modelById(id as typeof settings.modelId);
                    return <option key={id} value={id}>{m.label} - {m.sizeLabel}</option>;
                  })}
                </select>
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{model.description}</p>
              </div>
              <div>
                <label htmlFor="stt-language" className="mb-1.5 block text-xs font-medium text-muted-foreground">Language</label>
                <select id="stt-language" value={settings.language} disabled={busy || model.englishOnly}
                  onChange={(e) => updateSettings({ language: e.target.value })}
                  className="h-10 w-full cursor-pointer rounded-md border bg-background px-2.5 text-sm outline-none disabled:opacity-50 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]">
                  {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
                {model.englishOnly ? <p className="mt-1.5 text-[11px] text-muted-foreground">English-only model selected.</p> : null}
              </div>
              <div>
                <label htmlFor="stt-task" className="mb-1.5 block text-xs font-medium text-muted-foreground">Task</label>
                <select id="stt-task" value={effectiveTask} disabled={busy || model.englishOnly}
                  onChange={(e) => updateSettings({ task: e.target.value as typeof settings.task })}
                  className="h-10 w-full cursor-pointer rounded-md border bg-background px-2.5 text-sm outline-none disabled:opacity-50 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]">
                  <option value="transcribe">Transcribe (same language)</option>
                  <option value="translate">Translate to English</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
                <span className="text-xs font-medium">Voice activity detection<span className="block text-[11px] font-normal text-muted-foreground">Skip silence, chunk by speech</span></span>
                <Switch checked={settings.vad} onCheckedChange={(v) => updateSettings({ vad: v })} aria-label="Voice activity detection" />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
                <span className="text-xs font-medium">Follow playback<span className="block text-[11px] font-normal text-muted-foreground">Auto-scroll to the spoken segment</span></span>
                <Switch checked={settings.followScroll} onCheckedChange={(v) => updateSettings({ followScroll: v })} aria-label="Follow playback" />
              </div>
              <div>
                <label htmlFor="stt-speed" className="mb-1.5 block text-xs font-medium text-muted-foreground">Playback speed</label>
                <select id="stt-speed" value={settings.playbackRate}
                  onChange={(e) => updateSettings({ playbackRate: Number(e.target.value) })}
                  className="h-9 w-full cursor-pointer rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]">
                  {[0.75, 1, 1.25, 1.5, 2].map((r) => <option key={r} value={r}>{r}x</option>)}
                </select>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t pt-4">
              <Button className="w-full" disabled={!audio || busy} onClick={() => void transcribe()}>
                {status === "transcribing" ? <Loader2 className="size-4 animate-spin" /> : <Captions className="size-4" />}
                {status === "transcribing" ? "Transcribing..." : "Transcribe audio"}
              </Button>
              {status === "transcribing" ? (
                <Button variant="destructive" className="w-full" onClick={cancelTranscribe}><Square className="size-4" /> Cancel</Button>
              ) : null}
              <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${status === "transcribing" ? progressPct : segments.length ? 100 : 0}%` }} />
              </div>
              <p className="text-center text-[11px] leading-relaxed text-muted-foreground" aria-live="polite">
                {progressLabel || (status === "transcribing" ? `Chunk ${chunkProgress.done} of ${chunkProgress.total}` : audio ? `${formatDuration(audio.durationSec)} loaded - ready to transcribe` : "Load or record audio to begin")}
              </p>
              <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                The Whisper model downloads once from Hugging Face and is cached in your browser. Transcription itself is fully offline.
              </p>
            </div>
          </section>

          <p className="px-1 text-center text-[11px] leading-relaxed text-muted-foreground">
            100% in your browser · nothing is uploaded · <Link href="/models" prefetch={false} className="underline underline-offset-2">Compare models</Link>
          </p>
        </div>
      </main>

      <Dialog open={renameOpen} onClose={() => setRenameOpen(false)} title="Rename speakers" description="Renames apply to every segment with that label. Exported subtitles include speaker labels.">
        <div className="space-y-3">
          {uniqueSpeakers(segments).map((name) => (
            <div key={name} className="flex items-center gap-2">
              <span className="w-28 shrink-0 truncate text-sm text-muted-foreground" title={name}>{name}</span>
              <Input value={speakerNames[name] ?? name} onChange={(e) => setSpeakerNames((prev) => ({ ...prev, [name]: e.target.value }))} aria-label={`New name for ${name}`} />
            </div>
          ))}
          {uniqueSpeakers(segments).length === 0 ? <p className="text-sm text-muted-foreground">No speaker labels yet. Transcribe audio first.</p> : null}
        </div>
        <DialogFooter>
          <span className="mr-auto flex items-center gap-1 text-[11px] text-muted-foreground"><Trash2 className="size-3.5" /> Tip: select a label on any segment to reassign it.</span>
          <Button variant="outline" onClick={() => setRenameOpen(false)}>Cancel</Button>
          <Button onClick={applyRenames}>Apply names</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
