import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSafetyLog } from "@/lib/ai/safety";

/**
 * Parent-only list of what Flor's on-device safety filter caught. Lives behind
 * the parent PIN (it is inside Settings) and never leaves this device.
 */
export function SafetyNotes() {
  const { t, i18n } = useTranslation();
  const entries = useSafetyLog((s) => s.entries);
  const clear = useSafetyLog((s) => s.clear);
  const markSeen = useSafetyLog((s) => s.markSeen);

  // Opening the notes clears the badge on the Settings icon
  useEffect(() => {
    markSeen();
  }, [markSeen]);

  return (
    <section className="space-y-3 pt-6 border-t border-border/60">
      <h3 className="text-lg font-semibold flex items-center gap-2">
        <ShieldAlert className="w-5 h-5" />
        {t("safety.title")}
      </h3>
      <p className="text-sm text-muted-foreground leading-relaxed">{t("safety.description")}</p>
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("safety.empty")}</p>
      ) : (
        <>
          <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {entries.map((e) => (
              <li key={e.id} className="rounded-md border p-3 text-sm space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {e.kind === "input"
                      ? t(`safety.categories.${e.category}`)
                      : t("safety.replaced", { reason: t(`safety.issues.${e.category}`) })}
                  </span>
                  {e.source && e.source !== "rules" && (
                    <span className="rounded-full bg-muted px-2 py-0.5">{t(`safety.sources.${e.source}`)}</span>
                  )}
                  <time dateTime={new Date(e.ts).toISOString()}>
                    {new Date(e.ts).toLocaleString(i18n.language)}
                  </time>
                </div>
                {e.text && <p className="whitespace-pre-wrap break-words">“{e.text}”</p>}
              </li>
            ))}
          </ul>
          <Button variant="outline" size="sm" onClick={clear}>
            {t("safety.clear")}
          </Button>
        </>
      )}
      <p className="text-xs text-muted-foreground">{t("safety.disclaimer")}</p>
    </section>
  );
}
