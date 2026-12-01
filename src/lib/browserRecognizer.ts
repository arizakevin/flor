/**
 * Thin wrapper over the browser's (free) SpeechRecognition for the hands-free
 * loop. Returns null where it is missing (e.g. Firefox).
 */
export interface RecognizerHandlers {
  onResult: (text: string, isFinal: boolean) => void;
  onEnd: () => void;
  onError: (code: string) => void;
}

export interface BrowserRecognizer {
  start: () => void;
  abort: () => void;
  setLang: (lang: string) => void;
}

interface ResultLike {
  isFinal: boolean;
  [index: number]: { transcript?: string } | undefined;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  abort: () => void;
  onresult: ((e: { results: ArrayLike<ResultLike> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
}

export function isSpeechRecognitionAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
}

export function createBrowserRecognizer(
  lang: string,
  handlers: RecognizerHandlers
): BrowserRecognizer | null {
  if (!isSpeechRecognitionAvailable()) return null;
  const Ctor = (window.SpeechRecognition || window.webkitSpeechRecognition) as unknown as new () => SpeechRecognitionLike;
  const rec = new Ctor();
  // iOS Safari's continuous mode is unreliable: it ends after each turn and the
  // loop simply restarts it.
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  rec.continuous = !isIOS;
  rec.interimResults = true;
  rec.lang = lang;

  rec.onresult = (event) => {
    const results = Array.from(event.results);
    const text = results.map((r) => r[0]?.transcript ?? "").join(" ").trim();
    const last = results[results.length - 1];
    handlers.onResult(text, !!last?.isFinal);
  };
  // After abort() the old session still fires "error"/"end"; swallow those and
  // start any queued session once it has really ended.
  let aborting = false;
  let pendingStart = false;
  rec.onend = () => {
    if (aborting) {
      aborting = false;
      if (pendingStart) {
        pendingStart = false;
        tryStart(true);
      }
      return;
    }
    handlers.onEnd();
  };
  rec.onerror = (e) => {
    if (aborting) return;
    handlers.onError(String(e?.error ?? "unknown"));
  };

  const tryStart = (retry: boolean) => {
    try {
      rec.start();
    } catch (err) {
      // "already started" right after an abort: try once more shortly
      if (retry) setTimeout(() => tryStart(false), 250);
      else handlers.onError("start-failed");
      void err;
    }
  };

  return {
    start: () => {
      if (aborting) pendingStart = true;
      else tryStart(true);
    },
    abort: () => {
      aborting = true;
      pendingStart = false;
      try {
        rec.abort();
      } catch {
        aborting = false;
      }
    },
    setLang: (l) => {
      rec.lang = l;
    },
  };
}
