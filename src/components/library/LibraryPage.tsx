"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Captions, FolderOpen, Trash2 } from "lucide-react";
import { AppHeader } from "@/components/layout/AppHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { modelById } from "@/data/models";
import { formatDate, formatDuration } from "@/lib/utils";
import { deleteTranscript, formatBytes, listTranscripts } from "@/lib/storage";
import type { TranscriptItem } from "@/types";

export function LibraryPage() {
  const router = useRouter();
  const [items, setItems] = React.useState<TranscriptItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [deleteTarget, setDeleteTarget] = React.useState<TranscriptItem | null>(null);

  React.useEffect(() => {
    let alive = true;
    listTranscripts()
      .then((list) => { if (alive) setItems(list); })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const openItem = (item: TranscriptItem) => {
    sessionStorage.setItem("openstt:openItemId", item.id);
    router.push("/");
  };

  return (
    <div className="min-h-dvh bg-background">
      <AppHeader active="library" />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-2xl font-bold tracking-tight">Library</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Transcripts and their audio, stored only in this browser (IndexedDB). Nothing is uploaded.
        </p>

        {loading ? (
          <p className="py-14 text-center text-sm text-muted-foreground">Loading library…</p>
        ) : items.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed p-10 text-center">
            <Captions className="mx-auto size-10 text-muted-foreground" />
            <p className="mt-3 font-medium">No transcripts yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Transcribe an audio file in the studio, press “Save to library”, and it will appear here with synced playback.</p>
            <Link href="/" className="mt-4 inline-block"><Button>Open the studio</Button></Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const words = item.segments.reduce((n, s) => n + s.text.trim().split(/\s+/).filter(Boolean).length, 0);
              return (
                <article key={item.id} className="flex flex-col rounded-xl border bg-card p-4 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="min-w-0 flex-1 truncate text-sm font-semibold" title={item.title}>{item.title}</h2>
                    <Badge variant="secondary">{formatDuration(item.durationSec)}</Badge>
                  </div>
                  <p className="mt-1 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {item.segments.slice(0, 3).map((s) => s.text.trim()).join(" ") || "No transcript text."}
                  </p>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {formatDate(item.updatedAt)} · {item.segments.length} segments · {words.toLocaleString()} words · {modelById(item.modelId).label}
                    {item.audioBlob ? ` · ${formatBytes(item.audioBlob.size)}` : " · audio not stored"}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" className="flex-1" onClick={() => openItem(item)}><FolderOpen className="size-4" /> Open in studio</Button>
                    <Button variant="outline" size="icon-sm" title="Delete transcript" aria-label="Delete transcript" className="hover:text-destructive" onClick={() => setDeleteTarget(item)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete this transcript?" description={deleteTarget ? `"${deleteTarget.title}" and its stored audio will be permanently removed from this browser.` : undefined}>
        <DialogFooter>
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button variant="destructive" onClick={() => {
            if (deleteTarget) {
              void deleteTranscript(deleteTarget.id);
              setItems((prev) => prev.filter((i) => i.id !== deleteTarget.id));
            }
            setDeleteTarget(null);
          }}>Delete transcript</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
