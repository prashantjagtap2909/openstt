"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, HardDriveDownload } from "lucide-react";
import { AppHeader } from "@/components/layout/AppHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MODELS, type ModelInfo } from "@/data/models";
import { cn } from "@/lib/utils";
import { useSttStore } from "@/store/sttStore";
import type { ModelId } from "@/types";

async function detectDownloaded(): Promise<Record<string, boolean>> {
  const out: Record<string, boolean> = {};
  try {
    const cacheNames = await caches.keys();
    const keys: string[] = [];
    for (const name of cacheNames) {
      if (!/transformers|huggingface/i.test(name)) continue;
      const cache = await caches.open(name);
      const reqs = await cache.keys();
      for (const r of reqs) keys.push(r.url);
    }
    for (const m of MODELS) out[m.id] = keys.some((u) => u.includes(m.repoId));
  } catch { /* cache API unavailable */ }
  return out;
}

export function ModelsPage() {
  const router = useRouter();
  const settings = useSttStore((s) => s.settings);
  const updateSettings = useSttStore((s) => s.updateSettings);
  const [downloaded, setDownloaded] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    let alive = true;
    void detectDownloaded().then((d) => { if (alive) setDownloaded(d); });
    return () => { alive = false; };
  }, []);

  const applyModel = (m: ModelInfo) => {
    updateSettings({ modelId: m.id as ModelId });
    router.push("/");
  };

  return (
    <div className="min-h-dvh bg-background">
      <AppHeader active="models" />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-2xl font-bold tracking-tight">Models</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          OpenSTT intentionally offers only Tiny and Base Whisper models — the sweet spot for fast, private,
          in-browser transcription. Bigger models are slow and heavy in a browser and are out of scope.
          Models download once from Hugging Face and are cached locally.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {MODELS.map((m) => {
            const active = settings.modelId === m.id;
            const isDownloaded = Boolean(downloaded[m.id]);
            return (
              <article key={m.id} className={cn("flex flex-col rounded-xl border bg-card p-5 shadow-xs", active && "border-primary/60")}>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold leading-tight">{m.label}</h2>
                  {active ? <Badge>default</Badge> : null}
                </div>
                <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{m.description}</p>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-muted/60 px-2 py-2"><dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Download</dt><dd className="text-xs font-semibold">{m.sizeLabel}</dd></div>
                  <div className="rounded-lg bg-muted/60 px-2 py-2"><dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Speed</dt><dd className="text-xs font-semibold">{m.speedLabel}</dd></div>
                  <div className="rounded-lg bg-muted/60 px-2 py-2"><dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Accuracy</dt><dd className="text-xs font-semibold">{m.accuracyLabel}</dd></div>
                </dl>
                <p className="mt-3 font-mono text-[11px] text-muted-foreground">{m.repoId}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant="secondary">{m.languagesLabel}</Badge>
                  {m.multilingual ? <Badge variant="outline">translate to English</Badge> : null}
                  {isDownloaded ? (
                    <Badge variant="outline"><CheckCircle2 className="size-3 text-emerald-600" /> downloaded on this device</Badge>
                  ) : (
                    <Badge variant="outline"><HardDriveDownload className="size-3" /> downloads on first use</Badge>
                  )}
                </div>
                <Button className="mt-4" variant={active ? "secondary" : "default"} onClick={() => applyModel(m)} disabled={active}>
                  {active ? "Current default model" : <>Use in studio <ArrowRight className="size-4" /></>}
                </Button>
              </article>
            );
          })}
        </div>

        <div className="mt-8 rounded-xl border bg-card p-5">
          <h2 className="text-sm font-semibold">Which model should I pick?</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li><strong className="text-foreground">English audio:</strong> Base (English) for best results, Tiny (English) for speed and quick drafts.</li>
            <li><strong className="text-foreground">Other languages:</strong> Base (Multilingual), or Tiny (Multilingual) for fast rough transcripts.</li>
            <li><strong className="text-foreground">Translate speech to English text:</strong> use a multilingual model with the Translate task in the studio.</li>
            <li>Generation is local: after the one-time download, transcription works offline and your audio never leaves this device.</li>
          </ul>
        </div>
      </main>
    </div>
  );
}
