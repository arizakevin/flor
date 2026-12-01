/**
 * Module-level download manager for on-device models. Downloads keep running
 * when the settings dialog closes; the UI just subscribes to this store.
 * Downloads run on their own worker (see webllm.ts), separate from chat.
 */
import { create } from "zustand";
import i18next from "i18next";
import { toast } from "@/hooks/use-toast";

interface InstallState {
  active: { modelId: string; progress: number; text: string } | null;
}

export const useWebLLMInstall = create<InstallState>(() => ({ active: null }));

let controller: AbortController | null = null;

export function isInstalling(): boolean {
  return useWebLLMInstall.getState().active !== null;
}

/** Start downloading a model (no-op if a download is already running). */
export async function startInstall(modelId: string): Promise<boolean> {
  if (isInstalling()) return false;
  const ctrl = new AbortController();
  controller = ctrl;
  useWebLLMInstall.setState({ active: { modelId, progress: 0, text: "" } });
  try {
    const w = await import("./webllm");
    await w.installModel(
      modelId,
      (p) =>
        useWebLLMInstall.setState({
          active: { modelId, progress: p.progress * 100, text: p.text },
        }),
      ctrl.signal
    );
    toast({ title: i18next.t("engine.webllm.installed") });
    return true;
  } catch (err) {
    if (!(err instanceof DOMException && err.name === "AbortError")) {
      toast({
        title: i18next.t("engine.webllm.downloadFailed"),
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    }
    return false;
  } finally {
    useWebLLMInstall.setState({ active: null });
    controller = null;
  }
}

/** Explicit cancel (the only way a download stops besides finishing). */
export function cancelInstall(): void {
  controller?.abort();
}
