# Security policy

OpenSTT is frontend-only: audio, transcripts and settings never leave
the user's browser (settings in localStorage, transcripts and audio
in IndexedDB). There are no accounts and no server-side processing of
user content. Whisper model weights download once from Hugging Face;
inference is local afterwards.

Exceptions to be aware of:
- The optional **Live captions** mode uses the browser Web Speech API,
  which in Chrome/Edge sends audio to the browser vendor for
  recognition. It is off by default, labelled in the UI, and never
  used for file transcription.
- Transcription of media whose content you do not have rights to
  process is your responsibility.

## Reporting a vulnerability

Please report privately via GitHub's *Report a vulnerability* button
(Security -> Advisories), or email the maintainers. Do not open a
public issue for security problems, and never attach private
recordings to reports.

Areas of particular interest: cross-site scripting through imported
media or transcripts, anything that could make audio leave the
browser without an explicit action, and unsafe model loading.

We aim to acknowledge reports within a few days and ship fixes promptly.
