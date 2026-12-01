import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { EnginePicker } from "@/components/ai/EnginePicker";
import { SettingsPinGate } from "@/components/SettingsPinGate";
import { useEngineChooser } from "@/lib/ai/chooserStore";
import { NEED_ENGINE_EVENT } from "@/lib/ai/events";
import { engineReady, useAISettings } from "@/lib/ai/config";
import { usePreferences } from "@/lib/preferences";
import { isUnlocked } from "@/lib/settingsPin";
import { useEffect } from "react";

/**
 * "Choose how Flor thinks": closable, parent-facing dialog. Opens the first
 * time Flor needs the AI without an engine, or from the parent button. When a
 * parent PIN is set it is asked for first.
 */
export function EngineChooserDialog() {
  const { t } = useTranslation();
  const open = useEngineChooser((s) => s.open);
  const close = useEngineChooser((s) => s.closeChooser);
  const autoOpen = useEngineChooser((s) => s.autoOpen);
  const pinSet = usePreferences((s) => s.settingsPinEnabled && !!s.settingsPinHash);
  const ready = useAISettings((s) => engineReady(s));
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    const handler = () => autoOpen();
    window.addEventListener(NEED_ENGINE_EVENT, handler);
    return () => window.removeEventListener(NEED_ENGINE_EVENT, handler);
  }, [autoOpen]);

  useEffect(() => {
    if (open) setUnlocked(!pinSet || isUnlocked());
  }, [open, pinSet]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-[640px] max-h-[88vh] p-4 sm:p-6 overflow-hidden">
        {!unlocked ? (
          <SettingsPinGate mode="entry" onUnlocked={() => setUnlocked(true)} onCancel={close} />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t("engine.dialogTitle")}</DialogTitle>
              <DialogDescription>{t("engine.dialogDescription")}</DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[58vh] pr-3">
              <EnginePicker />
              {!pinSet && (
                <p className="text-xs text-muted-foreground mt-3">{t("ai.pinTip")}</p>
              )}
            </ScrollArea>
            <div className="flex justify-end gap-2">
              <Button variant={ready ? "default" : "outline"} onClick={close}>
                {ready ? t("engine.done") : t("engine.later")}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
