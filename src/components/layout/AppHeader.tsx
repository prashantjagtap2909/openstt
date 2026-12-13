"use client";

import Link from "next/link";
import { Captions, Library, Mic, Settings as SettingsIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function AppHeader({ active }: { active: "studio" | "models" | "library" | "settings" }) {
  const linkCls = (key: string) =>
    cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors", active === key ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground");
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="OpenSTT studio">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Mic className="size-5" /></span>
          <span className="leading-tight">
            <span className="block text-sm font-bold tracking-tight">OpenSTT</span>
            <span className="hidden text-[10px] text-muted-foreground sm:block">free · open source · no sign-up</span>
          </span>
        </Link>
        <nav className="ml-auto flex items-center gap-1" aria-label="Main">
          <Link href="/models" prefetch={false} className={linkCls("models")}><Captions className="size-4" /> <span className="hidden sm:inline">Models</span></Link>
          <Link href="/library" prefetch={false} className={linkCls("library")}><Library className="size-4" /> <span className="hidden sm:inline">Library</span></Link>
          <Link href="/settings" prefetch={false} className={linkCls("settings")}><SettingsIcon className="size-4" /> <span className="hidden sm:inline">Settings</span></Link>
        </nav>
      </div>
    </header>
  );
}
