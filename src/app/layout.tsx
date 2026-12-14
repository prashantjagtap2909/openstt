import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/providers";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://openstt.prashantjagtap06532.workers.dev/"),
  title: { default: "OpenSTT - Free Open-Source Speech to Text", template: "%s · OpenSTT" },
  description:
    "OpenSTT is a free, open-source speech-to-text studio that runs entirely in your browser. Transcribe audio and recordings locally with Whisper - no account, no server, no uploads, unlimited minutes.",
  applicationName: "OpenSTT",
  authors: [{ name: "OpenSTT contributors" }],
  keywords: ["speech to text", "stt", "whisper", "open source", "transcription", "captions", "subtitle generator"],
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg", apple: "/favicon.svg" },
  manifest: "/site.webmanifest",
  openGraph: {
    title: "OpenSTT - Free Open-Source Speech to Text",
    description: "Transcribe speech locally in your browser with Whisper. Private, unlimited, and free - no uploads, no account.",
    type: "website",
    siteName: "OpenSTT",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen w-full bg-background font-sans text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
