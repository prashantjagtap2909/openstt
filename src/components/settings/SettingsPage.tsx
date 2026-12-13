"use client";

import * as React from "react";
import { AlertTriangle, HardDrive, Trash2 } from "lucide-react";
import { AppHeader } from "@/components/layout/AppHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { LANGUAGES, MODELS } from "@/data/models";
import { clearTranscripts, estimateStorageBytes, formatBytes, listTranscripts } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { useSttStore } from "@/store/sttStore";
import type { ModelId, TranscribeTask } from "@/types";

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer", checked ? "bg-primary" : "bg-input")}>
      <span className={cn("absolute top-0.5 size-5 rounded-full bg-background shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        {hint ? <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card px-5 py-2 shadow-xs">
      <h2 className="border-b py-3 text-sm font-semibold">{title}</h2>
      <div className="divide-y">{children}</div>
    </section>
  );
}

const selectCls = "h-9 cursor-pointer rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]";

export function SettingsPage() {
  const settings = useSttStore((s) => s.settings);
  const updateSettings = useSttStore((s) => s.updateSettings);
  const resetAll = useSttStore((s) => s.resetAll);
  const [confirmReset, setConfirmReset] = React.useState(false);
  const [storage, setStorage] = React.useState<{ usage: number; quota: number; items: number }>({ usage: 0, quota: 0, items: 0 });
  const [cacheMsg, setCacheMsg] = React.useState("");

  const refreshStorage = React.useCallback(() => {
    void Promise.all([estimateStorageBytes(), listTranscripts().catch(() => [])]).then(([est, items]) =>
      setStorage({ usage: est.usage, quota: est.quota, items: items.length }));
  }, []);

  React.useEffect(() => { refreshStorage(); }, [refreshStorage]);

  const clearModelCache = async () => {
    try {
      const keys = await caches.keys();
      const ours = keys.filter((k) => /transformers|huggingface|whisper/i.test(k));
      await Promise.all(ours.map((k) => caches.delete(k)));
      setCacheMsg(ours.length ? `Cleared ${ours.length} model cache(s). Models will download again on next transcription.` : "No model cache found in this browser yet.");
      refreshStorage();
    } catch {
      setCacheMsg("Could not access the browser cache storage.");
    }
  };

  const isDark = settings.theme === "dark";

  return (
    <div className="min-h-dvh bg-background">
      <AppHeader active="settings" />
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">Applied instantly and saved in this browser.</p>
        </div>

        <Section title="Transcription">
          <Row title="Default model" hint="Only Tiny and Base models are offered - the right size for fast, private in-browser transcription.">
            <select value={settings.modelId} onChange={(e) => updateSettings({ modelId: e.target.value as ModelId })} className={selectCls} aria-label="Default model">
              {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label} ({m.sizeLabel})</option>)}
            </select>
          </Row>
          <Row title="Language" hint="Auto-detect works with multilingual models. English-only models always transcribe English.">
            <select value={settings.language} onChange={(e) => updateSettings({ language: e.target.value })} className={selectCls} aria-label="Language">
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </Row>
          <Row title="Task" hint="Translate converts speech in other languages directly to English text (multilingual models only).">
            <select value={settings.task} onChange={(e) => updateSettings({ task: e.target.value as TranscribeTask })} className={selectCls} aria-label="Task">
              <option value="transcribe">Transcribe</option>
              <option value="translate">Translate to English</option>
            </select>
          </Row>
          <Row title="Voice activity detection" hint="Skip silence and chunk audio by speech - faster and avoids hallucinations on quiet parts.">
            <Toggle checked={settings.vad} onChange={(v) => updateSettings({ vad: v })} label="Voice activity detection" />
          </Row>
          <Row title="Follow playback" hint="Auto-scroll the transcript to the currently spoken segment.">
            <Toggle checked={settings.followScroll} onChange={(v) => updateSettings({ followScroll: v })} label="Follow playback" />
          </Row>
        </Section>

        <Section title="Appearance">
          <Row title="Theme" hint="System follows your operating-system light/dark preference.">
            <div className="flex rounded-lg border bg-muted/50 p-0.5" role="group" aria-label="Theme">
              {(["light", "dark", "system"] as const).map((m) => (
                <button key={m} type="button"
                  onClick={() => updateSettings({ theme: m })}
                  className={cn("rounded-md px-3 py-1.5 text-xs font-medium capitalize cursor-pointer", settings.theme === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}>
                  {m}
                </button>
              ))}
            </div>
          </Row>
          <p className="py-2 text-xs text-muted-foreground">Current theme mode: <span className="font-medium text-foreground">{isDark ? "dark" : "light"}</span> default is dark.</p>
        </Section>

        <Section title="Your data">
          <Row title="Stored locally" hint={`${storage.items} transcript(s) · about ${formatBytes(storage.usage)}${storage.quota ? ` of ${formatBytes(storage.quota)}` : ""} used by this origin. Nothing is uploaded, ever.`}>
            <Badge variant="secondary"><HardDrive className="size-3.5" /> This browser only</Badge>
          </Row>
          <Row title="Clear model cache" hint="Removes downloaded Whisper models from this browser. They will download again on next transcription.">
            <Button variant="outline" size="sm" onClick={() => void clearModelCache()}><Trash2 className="size-4" /> Clear cache</Button>
          </Row>
          {cacheMsg ? <p className="py-2 text-xs font-medium text-primary" role="status">{cacheMsg}</p> : null}
          <Row title="Reset everything" hint="Delete all transcripts and recordings on this device and restore default settings.">
            <Button variant="destructive" size="sm" onClick={() => setConfirmReset(true)}><AlertTriangle className="size-4" /> Reset data</Button>
          </Row>
        </Section>
      </main>

      <Dialog open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset all OpenSTT data?" description="All transcripts and recordings on this device will be deleted and settings restored. The downloaded model cache remains (clear it separately above). This cannot be undone.">
        <DialogFooter>
          <Button variant="outline" onClick={() => setConfirmReset(false)}>Cancel</Button>
          <Button variant="destructive" onClick={() => { resetAll(); void clearTranscripts().then(refreshStorage); setConfirmReset(false); }}>Yes, reset everything</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
