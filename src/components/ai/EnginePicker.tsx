import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Check,
  CheckCircle2,
  Cpu,
  Loader2,
  Server,
  Sparkles,
  Cloud,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  DEFAULT_AI_SETTINGS,
  OLLAMA_DEFAULT_BASE_URL,
  OPENROUTER_DEFAULT_BASE_URL,
  engineReady,
  useAISettings,
  type EngineId,
} from "@/lib/ai/config";
import { testApiKey } from "@/lib/ai/openai";
import { describeOpenAIError } from "@/lib/ai/errors";
import { listCompatModels } from "@/lib/ai/engines/openaiCompat";
import { listOllamaModels } from "@/lib/ai/engines/ollama";
import { REMOVED_MODEL_IDS, WEBLLM_CATALOG } from "@/lib/ai/engines/webllmCatalog";
import {
  cancelInstall,
  startInstall,
  useWebLLMInstall,
} from "@/lib/ai/engines/webllmInstall";
import { toast as globalToast } from "@/hooks/use-toast";
import i18next from "i18next";

type Status = { kind: "ok" | "error" | "info"; text: string } | null;

function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  const Icon = status.kind === "ok" ? CheckCircle2 : status.kind === "error" ? XCircle : Loader2;
  return (
    <p
      role="status"
      className={cn(
        "text-xs flex items-start gap-1.5",
        status.kind === "ok" && "text-green-700 dark:text-green-400",
        status.kind === "error" && "text-destructive",
        status.kind === "info" && "text-muted-foreground"
      )}
    >
      <Icon className="w-3.5 h-3.5 mt-0.5 shrink-0" />
      <span>{status.text}</span>
    </p>
  );
}

/** The only control that makes an engine live. */
function UseButton({ id, canUse, onUse }: { id: EngineId; canUse: boolean; onUse?: () => void }) {
  const { t } = useTranslation();
  const settings = useAISettings();
  const active = settings.engine === id && engineReady(settings);
  return (
    <Button
      size="sm"
      disabled={active || !canUse}
      onClick={() => {
        onUse?.();
        settings.setEngine(id);
      }}
    >
      {active ? t("engine.inUse") : t("engine.useThis")}
    </Button>
  );
}

interface CardProps {
  id: EngineId;
  title: string;
  badge?: string;
  description: string;
  icon: React.ReactNode;
  /** Card is expanded (selecting a card only opens its settings). */
  selected: boolean;
  /** This engine is the live one and ready. */
  active: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}

function EngineCard({ id, title, badge, description, icon, selected, active, onSelect, children }: CardProps) {
  const { t } = useTranslation();
  return (
    <div
      data-engine={id}
      className={cn(
        "rounded-lg border p-4 space-y-3 transition-colors",
        selected ? "border-primary bg-primary/5" : "border-border"
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-expanded={selected}
        className="w-full text-left flex items-start gap-3"
      >
        <span
          className={cn(
            "mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center",
            selected ? "border-primary" : "border-muted-foreground/40"
          )}
        >
          {selected && <span className="w-2 h-2 rounded-full bg-primary" />}
        </span>
        <span className="flex-1 space-y-1">
          <span className="flex flex-wrap items-center gap-2 font-semibold text-sm">
            {icon}
            {title}
            {badge && (
              <span className="text-[10px] uppercase tracking-wide rounded-full bg-primary/10 text-primary px-2 py-0.5">
                {badge}
              </span>
            )}
            {active && (
              <span className="text-[10px] rounded-full bg-green-100 text-green-800 px-2 py-0.5 flex items-center gap-1">
                <Check className="w-3 h-3" />
                {t("engine.active")}
              </span>
            )}
          </span>
          <span className="block text-xs text-muted-foreground leading-relaxed">{description}</span>
        </span>
      </button>
      {selected && <div className="space-y-3 pl-7">{children}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------- On device */

function WebLLMPanel() {
  const { t } = useTranslation();
  const modelId = useAISettings((s) => s.webllm.modelId);
  const engine = useAISettings((s) => s.engine);
  const setWebLLM = useAISettings((s) => s.setWebLLM);
  const setEngine = useAISettings((s) => s.setEngine);
  const [gpu, setGpu] = useState<{ supported: boolean; adapter?: string } | null>(null);
  const [installed, setInstalled] = useState<Record<string, boolean>>({});
  const [leftovers, setLeftovers] = useState<string[]>([]);
  const [removing, setRemoving] = useState(false);
  // Downloads live at module level: progress survives closing this dialog
  const install = useWebLLMInstall((s) => s.active);

  const refresh = useCallback(async () => {
    // Lazy: the WebLLM chunk is only loaded when this panel is opened
    const w = await import("@/lib/ai/engines/webllm");
    setGpu(await w.checkWebGPU());
    const entries = await Promise.all(
      WEBLLM_CATALOG.map(async (m) => [m.id, await w.isModelInstalled(m.id)] as const)
    );
    setInstalled(Object.fromEntries(entries));
    // Cached files of models that are no longer offered
    const old = await Promise.all(
      REMOVED_MODEL_IDS.map(async (id) => ((await w.isModelInstalled(id)) ? id : null))
    );
    setLeftovers(old.filter((x): x is string => x !== null));
  }, []);

  // Refresh on open and whenever a download starts or finishes
  const installing = install?.modelId ?? null;
  useEffect(() => {
    refresh();
  }, [refresh, installing]);

  const remove = async (id: string) => {
    setRemoving(true);
    try {
      const w = await import("@/lib/ai/engines/webllm");
      await w.removeModel(id);
    } finally {
      setRemoving(false);
      refresh();
    }
  };

  return (
    <div className="space-y-3">
      {gpu === null ? (
        <StatusLine status={{ kind: "info", text: t("engine.webllm.checking") }} />
      ) : gpu.supported ? (
        <StatusLine
          status={{
            kind: "ok",
            text: `${t("engine.webllm.gpuOk")}${gpu.adapter ? ` (${gpu.adapter})` : ""}`,
          }}
        />
      ) : (
        <StatusLine status={{ kind: "error", text: t("engine.webllm.gpuMissing") }} />
      )}

      <ul className="space-y-2">
        {WEBLLM_CATALOG.map((m) => {
          const isInstalled = installed[m.id];
          const live = engine === "webllm" && modelId === m.id;
          const downloading = install?.modelId === m.id;
          return (
            <li key={m.id} data-model={m.id} className="rounded-md border p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">{m.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {t("engine.webllm.size", {
                      download: m.approxDownloadGb.toFixed(1),
                      vram: (m.vramRequiredMb / 1000).toFixed(1),
                    })}
                    {" · "}
                    {isInstalled ? t("engine.webllm.stateInstalled") : t("engine.webllm.stateNotInstalled")}
                  </p>
                </div>
                <div className="flex gap-2">
                  {downloading ? (
                    <Button size="sm" variant="outline" onClick={cancelInstall}>
                      {t("engine.webllm.cancel")}
                    </Button>
                  ) : isInstalled ? (
                    <>
                      <Button
                        size="sm"
                        disabled={live}
                        onClick={() => {
                          // "Use this model" is the explicit commit for this engine
                          setWebLLM({ modelId: m.id });
                          setEngine("webllm");
                        }}
                      >
                        {live ? t("engine.webllm.inUse") : t("engine.webllm.use")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => remove(m.id)}
                        disabled={live || removing || !!install}
                        title={live ? t("engine.webllm.removeActiveHint") : undefined}
                      >
                        {t("engine.webllm.remove")}
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => startInstall(m.id)}
                      disabled={!!install || gpu?.supported === false}
                    >
                      {t("engine.webllm.download")}
                    </Button>
                  )}
                </div>
              </div>
              {downloading && install && (
                <div className="space-y-1">
                  <Progress value={install.progress} className="h-2" />
                  <p className="text-[11px] text-muted-foreground truncate">
                    {Math.round(install.progress)}% {install.text}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {leftovers.length > 0 && (
        <div className="rounded-md border border-dashed p-3 space-y-2">
          <p className="text-xs text-muted-foreground">{t("engine.webllm.leftovers")}</p>
          {leftovers.map((id) => (
            <div key={id} className="flex items-center justify-between gap-2">
              <span className="text-xs">{id}</span>
              <Button size="sm" variant="outline" disabled={removing} onClick={() => remove(id)}>
                {t("engine.webllm.remove")}
              </Button>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">{t("engine.webllm.note")}</p>
    </div>
  );
}

/* ------------------------------------------------------------------- OpenAI */

function OpenAIPanel() {
  const { t } = useTranslation();
  const s = useAISettings();
  const [keyInput, setKeyInput] = useState("");
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  /** The key string that last passed a test. */
  const [testedKey, setTestedKey] = useState("");
  const hasKey = s.apiKey.length > 0;
  const typed = keyInput.trim();
  const canUse = testedKey !== "" && testedKey === (typed || s.apiKey);

  const test = async () => {
    const candidate = keyInput.trim() || s.apiKey;
    if (!candidate) {
      setStatus({ kind: "error", text: t("ai.errors.noKey") });
      return;
    }
    setTesting(true);
    setStatus(null);
    try {
      await testApiKey(candidate);
      setTestedKey(candidate);
      setStatus({ kind: "ok", text: t("ai.testOkDetail") });
    } catch (err) {
      setStatus({ kind: "error", text: describeOpenAIError(err, t) });
    } finally {
      setTesting(false);
    }
  };

  const modelField = (
    id: "chatModel" | "idleModel" | "realtimeModel" | "transcriptionModel",
    label: string
  ) => (
    <div className="space-y-1" key={id}>
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Input
        id={id}
        value={s[id]}
        placeholder={DEFAULT_AI_SETTINGS[id]}
        onChange={(e) => s.setModels({ [id]: e.target.value })}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
      />
    </div>
  );

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{t("ai.keyDescription")}</p>
      <p className="text-xs text-muted-foreground">
        {hasKey ? t("ai.keyStatusSet", { masked: `••••••••${s.apiKey.slice(-4)}` }) : t("ai.keyStatusNone")}
      </p>
      <Input
        type="password"
        value={keyInput}
        onChange={(e) => setKeyInput(e.target.value)}
        placeholder={t("ai.keyPlaceholder")}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={!keyInput.trim()}
          onClick={() => {
            s.setApiKey(keyInput);
            setKeyInput("");
            setStatus({ kind: "ok", text: t("ai.keySaved") });
          }}
        >
          {t("ai.saveKey")}
        </Button>
        <Button size="sm" variant="outline" onClick={test} disabled={testing || (!hasKey && !keyInput.trim())}>
          {testing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {t("ai.testKey")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-destructive hover:text-destructive"
          disabled={!hasKey}
          onClick={() => {
            s.forgetApiKey();
            setTestedKey("");
            setStatus({ kind: "info", text: t("ai.keyForgotten") });
          }}
        >
          {t("ai.forgetKey")}
        </Button>
      </div>
      <StatusLine status={status} />
      <div className="flex items-start justify-between gap-4 rounded-md border p-3">
        <div className="space-y-1">
          <Label htmlFor="liveVoice" className="text-sm">
            {t("engine.openai.liveVoice")}
          </Label>
          <p className="text-xs text-muted-foreground">{t("engine.openai.liveVoiceHint")}</p>
        </div>
        <Switch id="liveVoice" checked={s.liveVoice} onCheckedChange={s.setLiveVoice} />
      </div>
      <UseButton
        id="openai"
        canUse={canUse}
        onUse={() => {
          if (typed) {
            s.setApiKey(typed);
            setKeyInput("");
          }
        }}
      />
      <p className="text-xs text-muted-foreground">{t("engine.useHint")}</p>
      <p className="text-xs text-muted-foreground">{t("ai.keyPrivacy")}</p>

      <details className="rounded-md border p-3">
        <summary className="text-sm font-medium cursor-pointer">{t("ai.modelsTitle")}</summary>
        <div className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground">{t("ai.modelsDescription")}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {modelField("chatModel", t("ai.chatModel"))}
            {modelField("idleModel", t("ai.idleModel"))}
            {modelField("realtimeModel", t("ai.realtimeModel"))}
            {modelField("transcriptionModel", t("ai.transcriptionModel"))}
          </div>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label className="text-sm">{t("ai.sendTemperature")}</Label>
              <p className="text-xs text-muted-foreground">{t("ai.sendTemperatureHelp")}</p>
            </div>
            <Switch checked={s.sendTemperature} onCheckedChange={s.setSendTemperature} />
          </div>
          <Button variant="outline" size="sm" onClick={s.resetModels}>
            {t("ai.resetModels")}
          </Button>
        </div>
      </details>
    </div>
  );
}

/* --------------------------------------------------------------- OpenRouter */

function OpenRouterPanel() {
  const { t } = useTranslation();
  const or = useAISettings((s) => s.openrouter);
  const setOpenRouter = useAISettings((s) => s.setOpenRouter);
  const [status, setStatus] = useState<Status>(null);
  const [models, setModels] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  /** base|key that last passed a test; editing either invalidates it. */
  const [tested, setTested] = useState("");
  const signature = `${or.baseUrl}|${or.apiKey}`;
  const canUse = tested === signature && or.model.trim().length > 0;

  const load = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const list = await listCompatModels(or.baseUrl || OPENROUTER_DEFAULT_BASE_URL, or.apiKey);
      setTested(signature);
      setModels(list);
      setStatus({ kind: "ok", text: t("engine.openrouter.loaded", { count: list.length }) });
    } catch (err) {
      setStatus({ kind: "error", text: describeOpenAIError(err, t) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="or-base" className="text-xs">{t("engine.openrouter.baseUrl")}</Label>
        <Input
          id="or-base"
          value={or.baseUrl}
          placeholder={OPENROUTER_DEFAULT_BASE_URL}
          onChange={(e) => setOpenRouter({ baseUrl: e.target.value })}
          autoCapitalize="off"
          spellCheck={false}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="or-key" className="text-xs">{t("engine.openrouter.key")}</Label>
        <Input
          id="or-key"
          type="password"
          value={or.apiKey}
          onChange={(e) => setOpenRouter({ apiKey: e.target.value.trim() })}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="or-model" className="text-xs">{t("engine.openrouter.model")}</Label>
        <Input
          id="or-model"
          list="or-models"
          value={or.model}
          placeholder="openai/gpt-4o-mini"
          onChange={(e) => setOpenRouter({ model: e.target.value })}
          autoCapitalize="off"
          spellCheck={false}
        />
        <datalist id="or-models">
          {models.slice(0, 300).map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </div>
      <Button size="sm" variant="outline" onClick={load} disabled={busy || !or.apiKey}>
        {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        {t("engine.openrouter.test")}
      </Button>
      <StatusLine status={status} />
      <UseButton id="openrouter" canUse={canUse} />
      <p className="text-xs text-muted-foreground">{t("engine.useHint")}</p>
      <p className="text-xs text-muted-foreground">{t("engine.openrouter.note")}</p>
    </div>
  );
}

/* ------------------------------------------------------------------- Ollama */

function OllamaPanel() {
  const { t } = useTranslation();
  const ol = useAISettings((s) => s.ollama);
  const setOllama = useAISettings((s) => s.setOllama);
  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  /** Address that last answered; editing it invalidates the check. */
  const [reachable, setReachable] = useState("");
  const canUse = reachable === ol.baseUrl && ol.model.trim().length > 0;

  const find = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const list = await listOllamaModels(ol.baseUrl);
      setReachable(ol.baseUrl);
      setModels(list);
      if (list.length === 0) {
        setStatus({ kind: "error", text: t("engine.ollama.noModels") });
      } else {
        setStatus({ kind: "ok", text: t("engine.ollama.found", { count: list.length }) });
        if (!ol.model) setOllama({ model: list[0] });
      }
    } catch (err) {
      setStatus({ kind: "error", text: describeOpenAIError(err, t) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="ol-base" className="text-xs">{t("engine.ollama.baseUrl")}</Label>
        <Input
          id="ol-base"
          value={ol.baseUrl}
          placeholder={OLLAMA_DEFAULT_BASE_URL}
          onChange={(e) => setOllama({ baseUrl: e.target.value })}
          autoCapitalize="off"
          spellCheck={false}
        />
      </div>
      <Button size="sm" variant="outline" onClick={find} disabled={busy}>
        {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        {t("engine.ollama.find")}
      </Button>
      {models.length > 0 ? (
        <select
          aria-label={t("engine.ollama.model")}
          value={ol.model}
          onChange={(e) => setOllama({ model: e.target.value })}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          {models.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      ) : (
        <Input
          aria-label={t("engine.ollama.model")}
          value={ol.model}
          placeholder="llama3.2"
          onChange={(e) => setOllama({ model: e.target.value })}
          autoCapitalize="off"
          spellCheck={false}
        />
      )}
      <StatusLine status={status} />
      <UseButton id="ollama" canUse={canUse} />
      <p className="text-xs text-muted-foreground">{t("engine.useHint")}</p>
      <div className="rounded-md bg-muted/50 p-3 text-xs space-y-1">
        <p>{t("engine.ollama.corsHint")}</p>
        <code className="block break-all">OLLAMA_ORIGINS="{typeof window !== "undefined" ? window.location.origin : "*"}" ollama serve</code>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- Picker */

export function EnginePicker() {
  const { t } = useTranslation();
  const settings = useAISettings();
  const ready = engineReady(settings);
  // Selecting a card only opens its settings; the live engine changes via "Use this"
  const [openId, setOpenId] = useState<EngineId | null>(
    settings.engine !== "none" ? settings.engine : null
  );
  const toggle = (e: EngineId) => setOpenId((cur) => (cur === e ? null : e));
  const isActive = (e: EngineId) => settings.engine === e && ready;

  // Closing the picker mid-download leaves the download running
  useEffect(
    () => () => {
      if (useWebLLMInstall.getState().active) {
        globalToast({ title: i18next.t("engine.webllm.background") });
      }
    },
    []
  );

  return (
    <div className="space-y-3">
      <EngineCard
        id="webllm"
        title={t("engine.webllm.title")}
        badge={t("engine.webllm.badge")}
        description={t("engine.webllm.description")}
        icon={<Cpu className="w-4 h-4" />}
        selected={openId === "webllm"}
        active={isActive("webllm")}
        onSelect={() => toggle("webllm")}
      >
        <WebLLMPanel />
      </EngineCard>
      <EngineCard
        id="openai"
        title={t("engine.openai.title")}
        badge={t("engine.openai.badge")}
        description={t("engine.openai.description")}
        icon={<Sparkles className="w-4 h-4" />}
        selected={openId === "openai"}
        active={isActive("openai")}
        onSelect={() => toggle("openai")}
      >
        <OpenAIPanel />
      </EngineCard>
      <EngineCard
        id="openrouter"
        title={t("engine.openrouter.title")}
        description={t("engine.openrouter.description")}
        icon={<Cloud className="w-4 h-4" />}
        selected={openId === "openrouter"}
        active={isActive("openrouter")}
        onSelect={() => toggle("openrouter")}
      >
        <OpenRouterPanel />
      </EngineCard>
      <EngineCard
        id="ollama"
        title={t("engine.ollama.title")}
        description={t("engine.ollama.description")}
        icon={<Server className="w-4 h-4" />}
        selected={openId === "ollama"}
        active={isActive("ollama")}
        onSelect={() => toggle("ollama")}
      >
        <OllamaPanel />
      </EngineCard>
      {!ready && settings.engine !== "none" && (
        <p className="text-xs text-muted-foreground">{t("engine.notReady")}</p>
      )}
    </div>
  );
}
