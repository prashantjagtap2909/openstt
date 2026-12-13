"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background p-6 text-center">
      <p className="text-lg font-semibold">Something went wrong</p>
      <p className="max-w-md text-sm text-muted-foreground">Your transcripts and recordings are saved in this browser and should be intact. Try reloading the studio.</p>
      <button type="button" onClick={reset} className="mt-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground cursor-pointer">
        Try again
      </button>
    </main>
  );
}
