import { useCallback, useEffect, useRef, useState } from "react";
import {
  ConversationLoop,
  type LoopEndReason,
  type LoopState,
} from "@/lib/conversationLoop";
import {
  createBrowserRecognizer,
  isSpeechRecognitionAvailable,
  type BrowserRecognizer,
} from "@/lib/browserRecognizer";

interface Options {
  /** BCP 47 language for recognition (es-ES / en-US). */
  lang: string;
  onTurn: (text: string) => void;
  onEnd: (reason: LoopEndReason) => void;
}

/** React wrapper that wires the pure ConversationLoop to the browser recognizer. */
export function useConversationLoop({ lang, onTurn, onEnd }: Options) {
  const [state, setState] = useState<LoopState>("off");
  const [interim, setInterim] = useState("");
  const loopRef = useRef<ConversationLoop | null>(null);
  const recRef = useRef<BrowserRecognizer | null>(null);
  const cb = useRef({ onTurn, onEnd });
  cb.current = { onTurn, onEnd };
  const supported = isSpeechRecognitionAvailable();

  if (!loopRef.current) {
    loopRef.current = new ConversationLoop({
      startRecognition: () => recRef.current?.start(),
      stopRecognition: () => recRef.current?.abort(),
      onTurn: (t) => cb.current.onTurn(t),
      onEnd: (r) => cb.current.onEnd(r),
      onState: setState,
      onInterim: setInterim,
    });
  }
  const loop = loopRef.current;

  // One recognizer for the page; re-created when the language changes
  useEffect(() => {
    const rec = createBrowserRecognizer(lang, {
      onResult: (text, isFinal) => loop.handleResult(text, isFinal),
      onEnd: () => loop.handleRecognizerEnd(),
      onError: (code) => loop.handleRecognizerError(code),
    });
    recRef.current = rec;
    return () => {
      rec?.abort();
      recRef.current = null;
    };
  }, [lang, loop]);

  // Leaving the page ends the conversation without a callback loop
  useEffect(() => () => loop.end("user"), [loop]);

  const start = useCallback((opts?: { listen?: boolean }) => loop.start(opts), [loop]);
  const end = useCallback((r: LoopEndReason = "user") => loop.end(r), [loop]);
  const replyShown = useCallback(
    (o: { willSpeak: boolean; textLength: number }) => loop.replyShown(o),
    [loop]
  );
  const replyFailed = useCallback(() => loop.replyFailed(), [loop]);
  const speakingChanged = useCallback((s: boolean) => loop.speakingChanged(s), [loop]);

  return {
    supported,
    state,
    active: state !== "off",
    interim,
    loop,
    start,
    end,
    replyShown,
    replyFailed,
    speakingChanged,
  };
}
