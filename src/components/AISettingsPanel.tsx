import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Download, Upload, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { usePreferences } from "@/lib/preferences";
import { EnginePicker } from "@/components/ai/EnginePicker";
import { SafetyNotes } from "@/components/SafetyNotes";
import {
  downloadExport,
  importFromFile,
  clearAllLocalData,
} from "@/lib/localData";

interface Props {
  readonly onClose?: () => void;
}

export function AISettingsPanel({ onClose }: Props) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const pinSet = usePreferences((s) => s.settingsPinEnabled && !!s.settingsPinHash);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      await importFromFile(file);
      toast({ title: t("data.importOk"), description: t("data.importOkDetail") });
    } catch (err) {
      toast({
        title: t("data.importFailed"),
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleClearAll = async () => {
    await clearAllLocalData();
    onClose?.();
    window.location.assign("/");
  };

  return (
    <div className="space-y-8 pt-4 px-2">
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">{t("engine.title")}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{t("engine.subtitle")}</p>
        <EnginePicker />
        {!pinSet && <p className="text-xs text-muted-foreground">{t("ai.pinTip")}</p>}
      </section>

      <SafetyNotes />

      <SafetyNotes />

      {/* Local data */}
      <section className="space-y-3 pt-6 border-t border-border/60">
        <h3 className="text-lg font-semibold">{t("data.title")}</h3>
        <p className="text-sm text-muted-foreground">{t("data.description")}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={downloadExport}>
            <Download className="w-4 h-4 mr-2" />
            {t("data.export")}
          </Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload className="w-4 h-4 mr-2" />
            {t("data.import")}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => handleImport(e.target.files?.[0])}
          />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                {t("data.clearAll")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("data.clearConfirmTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("data.clearConfirmDescription")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("data.cancel")}</AlertDialogCancel>
                <AlertDialogAction onClick={handleClearAll}>
                  {t("data.clearConfirmAction")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
        <p className="text-xs text-muted-foreground">{t("data.exportNote")}</p>
      </section>
    </div>
  );
}
