import React, { useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
} from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { useAISettings } from "@/lib/ai/config";
import { scrollToTop } from "@/lib/scrollUtils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { debugLog } from "@/lib/debugLog";
import { RefreshCw, Loader2, Info } from "lucide-react";
import { usePreferences } from "@/lib/preferences";
import { Language } from "@/hooks/use-preferences";
import { ThemeColor, themeColors } from "@/lib/ThemeContext";
import { cn } from "@/lib/utils";
import { useMemoryStore } from "@/lib/memoryService";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AISettingsPanel } from "@/components/AISettingsPanel";
import { useNavigate } from "react-router-dom";
import {
  ExternalLink,
  X,
} from "lucide-react";
import { SettingsTab } from "./SettingsMenu";
import { SettingsPinGate } from "./SettingsPinGate";
import { isUnlocked, clearUnlocked } from "@/lib/settingsPin";

interface SettingsDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initialTab?: string;
  readonly onTabChange?: (tab: SettingsTab) => void;
}



// Custom DialogContent that positions at top instead of center
const TopPositionedDialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed left-[50%] top-[5%] sm:top-[10%] z-50 grid w-full max-w-4xl translate-x-[-50%] gap-4 border bg-background p-4 sm:p-8 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[8%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[8%] sm:rounded-lg",
        className
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
));
TopPositionedDialogContent.displayName = "TopPositionedDialogContent";

export function SettingsDialog({
  open,
  onOpenChange,
  initialTab = "general",
  onTabChange,
}: SettingsDialogProps) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const navigate = useNavigate();
  const preferences = usePreferences();
  const liveVoiceOn = useAISettings((s) => s.engine === "openai" && s.liveVoice);
  const { clearConversationHistory, context } = useMemoryStore();
  const recentMessages = context.recentMessages;

  const [isSaving, setIsSaving] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<ThemeColor>("blue");
  const [unlocked, setUnlockedState] = useState(false);
  const [showPinSetupForToggle, setShowPinSetupForToggle] = useState(false);

  // Helper function to format time
  const formatTime = (h: number) => {
    if (h === 0) return "12:00 AM (Midnight)";
    if (h < 12) return `${h}:00 AM`;
    if (h === 12) return "12:00 PM (Noon)";
    return `${h - 12}:00 PM`;
  };

  // Initialize robot color from preferences
  useEffect(() => {
    const robotColor = preferences.favoriteColor as ThemeColor;
    if (robotColor && themeColors[robotColor]) {
      setCurrentTheme(robotColor);
    }
  }, [preferences.favoriteColor]);

  // When dialog opens, check if we need PIN (and if already unlocked this session)
  useEffect(() => {
    if (open) {
      if (preferences.settingsPinEnabled && preferences.settingsPinHash) {
        setUnlockedState(isUnlocked());
      } else {
        setUnlockedState(true); // No PIN protection
      }
    }
  }, [open, preferences.settingsPinEnabled, preferences.settingsPinHash]);

  const handleOpenChange = useCallback(
    (newOpen: boolean) => {
      if (!newOpen) clearUnlocked();
      onOpenChange(newOpen);
    },
    [onOpenChange]
  );

  // Guard clause to ensure preferences is loaded (after all hooks)
  if (!preferences) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogPortal>
          <DialogOverlay className="fixed inset-0 bg-black/50" />
          <TopPositionedDialogContent className="fixed left-1/2 top-4 w-full max-w-4xl -translate-x-1/2 transform">
            <DialogHeader>
              <DialogTitle>Loading Settings</DialogTitle>
            </DialogHeader>
            <div className="flex items-center justify-center p-8">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading settings...</p>
              </div>
            </div>
          </TopPositionedDialogContent>
        </DialogPortal>
      </Dialog>
    );
  }

  // Available robot colors in rainbow hierarchy (ROYGBIV + additional colors)
  const colorOptions: ThemeColor[] = [
    "red",
    "orange",
    "yellow",
    "green",
    "blue",
    "indigo",
    "purple",
    "pink", // Default accent
    "teal",
    "cyan",
  ];

  // Apply robot color to preferences (not global theme)
  const applyRobotColor = (color: ThemeColor) => {
    preferences.setState({ favoriteColor: color });
    setCurrentTheme(color);
  };

  // Handle navigation to home page
  const handleVisitHomePage = () => {
    onOpenChange(false); // Close the modal first
    navigate("/home");
    // Scroll to top after navigation
    scrollToTop({ delay: 100 });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      toast({
        title: t("settings.saveSuccess"),
        description: t("settings.saveSuccessDetail"),
        variant: "default",
        duration: 3000, // 3 seconds for success messages
      });
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving preferences:", error);
      toast({
        title: t("settings.saveError"),
        description: t("settings.saveErrorDetail"),
        variant: "destructive",
        duration: 5000, // 5 seconds for errors
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleClearConversationHistory = () => {
    // Clear local conversation history
    clearConversationHistory();

    toast({
      title: t("settings.conversationHistoryCleared"),
      description: t("toast.conversationHistoryClearedDescription"),
      variant: "default",
      duration: 4000, // 4 seconds for info messages
    });
  };

  const removeTopic = (topicToRemove: string) => {
    preferences.setState((state) => ({
      ...state,
      favoriteTopics: state.favoriteTopics.filter(
        (topic) => topic !== topicToRemove
      ),
    }));
  };

  // Show PIN gate: (a) when protection is on and not unlocked, or (b) when setting up PIN from toggle
  const showPinGate =
    (preferences.settingsPinEnabled &&
      preferences.settingsPinHash &&
      !unlocked) ||
    showPinSetupForToggle;

  const handlePinUnlocked = useCallback(() => {
    setUnlockedState(true);
    setShowPinSetupForToggle(false);
  }, []);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <TopPositionedDialogContent className="sm:max-w-[700px] max-h-[80vh] overflow-hidden">
        {showPinGate ? (
          <SettingsPinGate
            mode={showPinSetupForToggle ? "setup" : "entry"}
            onUnlocked={handlePinUnlocked}
            onCancel={() => {
              if (showPinSetupForToggle) {
                setShowPinSetupForToggle(false);
              } else {
                handleOpenChange(false);
              }
            }}
          />
        ) : (
        <>
        <DialogHeader>
          <DialogTitle>{t("settings.title")}</DialogTitle>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] pr-4">
          <Tabs
            value={initialTab}
            onValueChange={(value) => onTabChange?.(value as SettingsTab)}
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-5 gap-1">
              <TabsTrigger
                value="general"
                className="text-xs sm:text-sm px-1 sm:px-3 py-1 sm:py-1.5"
              >
                {t("settings.general")}
              </TabsTrigger>
              <TabsTrigger
                value="preferences"
                className="text-xs sm:text-sm px-1 sm:px-3 py-1 sm:py-1.5"
              >
                <span className="hidden sm:inline">
                  {t("settings.preferences")}
                </span>
                <span className="sm:hidden">
                  {t("settings.preferencesShort")}
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="ai"
                className="text-xs sm:text-sm px-1 sm:px-3 py-1 sm:py-1.5"
              >
                <span className="hidden sm:inline">{t("settings.aiTab")}</span>
                <span className="sm:hidden">{t("settings.aiTabShort")}</span>
              </TabsTrigger>
              <TabsTrigger
                value="time"
                className="text-xs sm:text-sm px-1 sm:px-3 py-1 sm:py-1.5"
              >
                <span className="hidden sm:inline">
                  {t("settings.usageAndTime") || "Usage & Time"}
                </span>
                <span className="sm:hidden">{t("settings.usageShort")}</span>
              </TabsTrigger>
              <TabsTrigger
                value="conversations"
                className="text-xs sm:text-sm px-1 sm:px-3 py-1 sm:py-1.5"
              >
                {t("settings.conversationsShort") || "Chat"}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="space-y-4">
              <div className="space-y-4 pt-4 px-2">
                <div className="space-y-2">
                  <Label htmlFor="name">{t("settings.name")}</Label>
                  <Input
                    id="name"
                    value={preferences.kidName}
                    onChange={(e) =>
                      preferences.setState((state) => ({
                        ...state,
                        kidName: e.target.value,
                      }))
                    }
                    placeholder={t("settings.namePlaceholder")}
                  />

                  {/* Name Privacy Toggle */}
                  <div className="flex items-center justify-between pt-2">
                    <div className="space-y-1">
                      <Label htmlFor="skipNameRequirement" className="text-sm">
                        {t("settings.privacy.skipNameRequirement")}
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        {t("settings.privacy.skipNameRequirementDescription")}
                      </p>
                    </div>
                    <Switch
                      id="skipNameRequirement"
                      checked={preferences.skipNameRequirement}
                      onCheckedChange={(checked) =>
                        preferences.setState((state) => ({
                          ...state,
                          skipNameRequirement: checked,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dateOfBirth">
                    {t("settings.dateOfBirth")}
                  </Label>
                  <div className="relative">
                    <Input
                      id="dateOfBirth"
                      type="date"
                      value={preferences.dateOfBirth || ""}
                      onChange={(e) =>
                        preferences.setState((state) => ({
                          ...state,
                          dateOfBirth: e.target.value || null,
                        }))
                      }
                      placeholder={t("settings.dateOfBirthPlaceholder")}
                      max={new Date().toISOString().split("T")[0]} // Today's date
                      className="pr-20" // Add padding to make room for age display
                    />
                    {preferences.dateOfBirth && (
                      <div className="absolute right-2 top-1/2 transform -translate-y-1/2 text-sm text-primary font-medium bg-primary/10 px-2 py-1 rounded">
                        {preferences.getCalculatedAge() || 0}{" "}
                        {t("settings.yearsOld")}
                      </div>
                    )}
                  </div>
                  <p className="text-child-sm text-muted-foreground">
                    {t("settings.dateOfBirthHelp")}
                  </p>

                  {/* Age Privacy Toggle */}
                  <div className="flex items-center justify-between pt-2">
                    <div className="space-y-1">
                      <Label htmlFor="skipAgeRequirement" className="text-sm">
                        {t("settings.privacy.skipAgeRequirement")}
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        {t("settings.privacy.skipAgeRequirementDescription")}
                      </p>
                    </div>
                    <Switch
                      id="skipAgeRequirement"
                      checked={preferences.skipAgeRequirement}
                      onCheckedChange={(checked) =>
                        preferences.setState((state) => ({
                          ...state,
                          skipAgeRequirement: checked,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>{t("settings.pronouns")}</Label>
                  <p className="text-sm text-muted-foreground">
                    {t("settings.pronounsDescription")}
                  </p>
                  <div className="grid gap-2">
                    <label className="flex items-center space-x-3 p-3 border border-primary/20 rounded-lg cursor-pointer hover:bg-primary/5 transition-colors">
                      <input
                        type="radio"
                        name="pronouns"
                        value="she"
                        checked={preferences.pronouns === "she"}
                        onChange={(e) =>
                          preferences.setState((state) => ({
                            ...state,
                            pronouns: e.target.value as "she",
                          }))
                        }
                        className="w-4 h-4 text-primary"
                      />
                      <span className="text-sm font-medium">
                        {t("settings.pronounsShe")}
                      </span>
                    </label>

                    <label className="flex items-center space-x-3 p-3 border border-primary/20 rounded-lg cursor-pointer hover:bg-primary/5 transition-colors">
                      <input
                        type="radio"
                        name="pronouns"
                        value="he"
                        checked={preferences.pronouns === "he"}
                        onChange={(e) =>
                          preferences.setState((state) => ({
                            ...state,
                            pronouns: e.target.value as "he",
                          }))
                        }
                        className="w-4 h-4 text-primary"
                      />
                      <span className="text-sm font-medium">
                        {t("settings.pronounsHe")}
                      </span>
                    </label>

                    <label className="flex items-center space-x-3 p-3 border border-primary/20 rounded-lg cursor-pointer hover:bg-primary/5 transition-colors">
                      <input
                        type="radio"
                        name="pronouns"
                        value="they"
                        checked={preferences.pronouns === "they"}
                        onChange={(e) =>
                          preferences.setState((state) => ({
                            ...state,
                            pronouns: e.target.value as "they",
                          }))
                        }
                        className="w-4 h-4 text-primary"
                      />
                      <span className="text-sm font-medium">
                        {t("settings.pronounsThey")}
                      </span>
                    </label>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("settings.pronounsHelp")}
                  </p>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-1">
                    <Label
                      htmlFor="skipPronouns"
                      className="text-sm font-medium"
                    >
                      {t("settings.skipPronouns")}
                    </Label>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {t("settings.skipPronounsDescription")}
                    </p>
                  </div>
                  <Switch
                    id="skipPronouns"
                    checked={preferences.pronouns === null}
                    onCheckedChange={(checked) =>
                      preferences.setState((state) => ({
                        ...state,
                        pronouns: checked ? null : "she", // Default to "she" when unchecking
                      }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label>{t("settings.language")}</Label>
                  <div className="flex space-x-2">
                    <Button
                      variant={
                        preferences.language === "en" ? "default" : "outline"
                      }
                      onClick={async () => {
                        preferences.setState((state) => ({
                          ...state,
                          language: "en" as Language,
                        }));
                        await i18n.changeLanguage("en");
                      }}
                      className="flex-1"
                    >
                      English
                    </Button>
                    <Button
                      variant={
                        preferences.language === "es" ? "default" : "outline"
                      }
                      onClick={async () => {
                        preferences.setState((state) => ({
                          ...state,
                          language: "es" as Language,
                        }));
                        await i18n.changeLanguage("es");
                      }}
                      className="flex-1"
                    >
                      Español
                    </Button>
                  </div>
                </div>

                {/* Sound Effects Setting */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="enableSoundEffects">
                        {t("settings.soundEffects")}
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {t("settings.soundEffectsDescription")}
                      </p>
                    </div>
                    <Switch
                      id="enableSoundEffects"
                      checked={preferences.enableSoundEffects}
                      onCheckedChange={(checked) =>
                        preferences.setState((state) => ({
                          ...state,
                          enableSoundEffects: checked,
                        }))
                      }
                    />
                  </div>
                </div>

                {liveVoiceOn ? (
                  <>

                <div className="space-y-2">
                  <div className="space-y-1">
                    <Label htmlFor="preferredRealtimeVoice">
                      {t("settings.florsVoice", "Flor's Voice")}
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      {t("settings.florsVoiceDescription", "Voice used when speaking with Flor in live mode.")}
                    </p>
                  </div>
                  <Select
                    value={preferences.preferredRealtimeVoice}
                    onValueChange={(value) =>
                      preferences.setState((state) => ({
                        ...state,
                        preferredRealtimeVoice: value,
                      }))
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="coral">Coral</SelectItem>
                      <SelectItem value="verse">Verse</SelectItem>
                      <SelectItem value="echo">Echo</SelectItem>
                      <SelectItem value="nova">Nova</SelectItem>
                      <SelectItem value="shimmer">Shimmer</SelectItem>
                      <SelectItem value="alloy">Alloy</SelectItem>
                      <SelectItem value="ash">Ash</SelectItem>
                      <SelectItem value="fable">Fable</SelectItem>
                      <SelectItem value="onyx">Onyx</SelectItem>
                      <SelectItem value="sage">Sage</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Flor's voice style: robot-girl effect (OpenAI live voice only) */}
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="florVoiceStyle">
                      {t("settings.voiceStyle", "Flor's voice")}
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      {t("settings.voiceStyleDescription", "A more robotic, child-like sound for live voice with OpenAI.")}
                    </p>
                  </div>
                  <Select
                    value={preferences.florVoiceStyle}
                    onValueChange={(value) =>
                      preferences.setState((state) => ({
                        ...state,
                        florVoiceStyle: value === "natural" ? "natural" : "robot",
                      }))
                    }
                  >
                    <SelectTrigger id="florVoiceStyle" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="robot">{t("settings.voiceStyleRobot", "Robot girl (default)")}</SelectItem>
                      <SelectItem value="natural">{t("settings.voiceStyleNatural", "Natural")}</SelectItem>
                    </SelectContent>
                  </Select>
                  {preferences.florVoiceStyle === "robot" && (
                    <div className="space-y-4 pt-1">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label>{t("settings.voicePitch", "Pitch")}</Label>
                          <span className="text-sm text-muted-foreground">
                            +{preferences.florVoicePitch} {t("settings.voicePitchUnit", "semitones")}
                          </span>
                        </div>
                        <Slider
                          min={0}
                          max={8}
                          step={1}
                          value={[preferences.florVoicePitch]}
                          onValueChange={([v]) =>
                            preferences.setState((state) => ({ ...state, florVoicePitch: v }))
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label>{t("settings.voiceRobotAmount", "Robot effect")}</Label>
                          <span className="text-sm text-muted-foreground">{preferences.florVoiceRobot}%</span>
                        </div>
                        <Slider
                          min={0}
                          max={100}
                          step={5}
                          value={[preferences.florVoiceRobot]}
                          onValueChange={([v]) =>
                            preferences.setState((state) => ({ ...state, florVoiceRobot: v }))
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t("settings.voiceLiveOnlyNote", "Voice style settings apply to live voice only (OpenAI engine with live voice turned on in AI & Data).")}
                  </p>
                )}

                {/* Reduce echo when Flor speaks (mute mic during AI speech) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="muteMicWhileAISpeaks">
                        {t("settings.muteMicWhileAISpeaks", "Reduce echo when Flor speaks")}
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {t("settings.muteMicWhileAISpeaksDescription", "Mute your mic while Flor speaks to reduce echo. Disable to interrupt Flor anytime.")}
                      </p>
                    </div>
                    <Switch
                      id="muteMicWhileAISpeaks"
                      checked={preferences.muteMicWhileAISpeaks}
                      onCheckedChange={(checked) =>
                        preferences.setState((state) => ({
                          ...state,
                          muteMicWhileAISpeaks: checked,
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Show preset buttons (Animals, Science, Math, Stories) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="showPresetButtons">
                        {t("settings.showPresetButtons", "Show preset buttons")}
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {t("settings.showPresetButtonsDescription", "Show Animals, Science, Math, and Stories buttons on the main screen.")}
                      </p>
                    </div>
                    <Switch
                      id="showPresetButtons"
                      checked={preferences.showPresetButtons}
                      onCheckedChange={(checked) =>
                        preferences.setState((state) => ({
                          ...state,
                          showPresetButtons: checked,
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Require PIN for settings (parent protection) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="settingsPinEnabled">
                        {t("settings.requirePin", "Require PIN for settings")}
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {t("settings.requirePinDescription", "Protect settings with a 4-digit PIN. You'll need it each time you open settings.")}
                      </p>
                    </div>
                    <Switch
                      id="settingsPinEnabled"
                      checked={preferences.settingsPinEnabled}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          if (!preferences.settingsPinHash) {
                            setShowPinSetupForToggle(true);
                          } else {
                            preferences.setState((state) => ({
                              ...state,
                              settingsPinEnabled: true,
                            }));
                          }
                        } else {
                          preferences.setState((state) => ({
                            ...state,
                            settingsPinEnabled: false,
                            settingsPinHash: null,
                          }));
                        }
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>{t("settings.conversationHistory")}</Label>
                  <Button
                    variant="outline"
                    onClick={handleClearConversationHistory}
                    className="w-full"
                  >
                    {t("settings.clearConversationHistory")}
                  </Button>
                  <p className="text-base text-muted-foreground">
                    {t("settings.clearConversationHistoryDescription")}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="space-y-0.5">
                    <Label>{t("settings.preferredComplexity")}</Label>
                    <p className="text-base text-muted-foreground">
                      {t("settings.preferredComplexityDescription")}
                    </p>
                    <div className="flex items-center space-x-2">
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.1"
                        value={preferences.preferredComplexityLevel}
                        onChange={(e) => {
                          preferences.setState({
                            preferredComplexityLevel: parseFloat(
                              e.target.value
                            ),
                          });
                        }}
                        className="flex-1"
                      />
                      <span className="text-base text-muted-foreground w-12">
                        {Math.round(preferences.preferredComplexityLevel * 100)}
                        %
                      </span>
                    </div>
                  </div>
                </div>

                {/* Visit Home Page Option */}
                <div className="space-y-3 pt-6 mt-6 border-t border-border/60">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <Label className="text-sm font-semibold text-foreground">
                        {t("settings.visitHomePage")}
                      </Label>
                      <p className="text-xs text-muted-foreground leading-relaxed max-w-[280px]">
                        {t("settings.visitHomePageDescription")}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleVisitHomePage}
                      className="flex items-center gap-2 px-4 py-2 h-auto min-w-[90px] hover:bg-primary/5 hover:border-primary/30 transition-all"
                    >
                      <ExternalLink className="w-4 h-4" />
                      {t("settings.visit")}
                    </Button>
                  </div>
                </div>

              </div>
            </TabsContent>

            <TabsContent value="preferences" className="space-y-4">
              <div className="space-y-4 pt-4 px-2">
                <div className="space-y-2">
                  <Label>{t("settings.favoriteTopics")}</Label>
                  <div className="flex gap-2 mb-2 items-stretch">
                    <Input
                      placeholder={t("settings.addTopicPlaceholder")}
                      disabled={preferences.favoriteTopics?.length >= 10}
                      className="flex-1 h-10"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && e.currentTarget.value.trim()) {
                          if (preferences.favoriteTopics?.length >= 10) {
                            toast({
                              title: t("settings.topicsLimitTitle"),
                              description: t("settings.topicsLimitMessage"),
                            });
                            return;
                          }
                          preferences.setState((state) => ({
                            ...state,
                            favoriteTopics: Array.from(
                              new Set([
                                ...state.favoriteTopics,
                                e.currentTarget.value.trim(),
                              ])
                            ),
                          }));
                          e.currentTarget.value = "";
                        }
                      }}
                    />
                    <Button
                      variant="outline"
                      disabled={preferences.favoriteTopics?.length >= 10}
                      className="h-10 px-4 shrink-0"
                      onClick={(e) => {
                        const input = e.currentTarget
                          .previousElementSibling as HTMLInputElement;
                        if (input.value.trim()) {
                          if (preferences.favoriteTopics?.length >= 10) {
                            toast({
                              title: t("settings.topicsLimitTitle"),
                              description: t("settings.topicsLimitMessage"),
                            });
                            return;
                          }
                          preferences.setState((state) => ({
                            ...state,
                            favoriteTopics: Array.from(
                              new Set([
                                ...state.favoriteTopics,
                                input.value.trim(),
                              ])
                            ),
                          }));
                          input.value = "";
                        }
                      }}
                    >
                      {t("settings.addTopic")}
                    </Button>
                  </div>
                  <ScrollArea className="h-[100px] w-full rounded-md border p-2">
                    <div className="space-x-2 space-y-2">
                      {preferences.favoriteTopics?.map((topic, index) => (
                        <Badge
                          key={topic}
                          variant="secondary"
                          className="preference-tag cursor-pointer"
                          onClick={() => removeTopic(topic)}
                        >
                          {topic} <span className="remove-icon ml-1">✕</span>
                        </Badge>
                      ))}
                    </div>
                  </ScrollArea>
                  <p className="text-base text-muted-foreground">
                    {t("settings.topicsHelp")}
                    {preferences.favoriteTopics?.length >= 10 && (
                      <> • {t("settings.topicsLimit")}</>
                    )}
                  </p>
                </div>

                {/* Robot Color Setting */}
                <div className="space-y-3">
                  <Label>{t("colorPalette.title")}</Label>

                  {/* Default pink accent */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => applyRobotColor("pink")}
                        className={cn(
                          "w-10 h-10 rounded-full border-2 transition-all hover:scale-105 flex-shrink-0",
                          currentTheme === "pink"
                            ? "border-foreground scale-105 shadow-lg"
                            : "border-transparent hover:border-gray-300"
                        )}
                        style={{ backgroundColor: themeColors.pink }}
                        title={t("colorPalette.defaultColor.title")}
                      />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-foreground">
                          {t("colorPalette.defaultColor.title")}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t("colorPalette.defaultColor.description")}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Other Color Options */}
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      {t("colorPalette.chooseOther")}
                    </p>
                    <div className="flex flex-wrap gap-2 p-2 justify-start">
                      {colorOptions
                        .filter((color) => color !== "pink")
                        .map((color) => (
                          <button
                            key={color}
                            onClick={() => applyRobotColor(color)}
                            className={cn(
                              "w-8 h-8 rounded-full border-2 transition-all hover:scale-105 flex-shrink-0",
                              currentTheme === color
                                ? "border-foreground scale-105 shadow-lg"
                                : "border-transparent hover:border-gray-300"
                            )}
                            style={{ backgroundColor: themeColors[color] }}
                            title={t(`colorPalette.${color}`)}
                          />
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="ai" className="space-y-4">
              <AISettingsPanel onClose={() => onOpenChange(false)} />
            </TabsContent>

            <TabsContent value="time" className="space-y-4">
              <div className="space-y-4 pt-4 px-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="quietHoursEnabled">
                      {t("settings.quietHours") || "Quiet Hours"}
                    </Label>
                    <Switch
                      id="quietHoursEnabled"
                      checked={preferences.quietHoursEnabled}
                      onCheckedChange={(checked) => {
                        preferences.setState((state) => ({
                          ...state,
                          quietHoursEnabled: checked,
                        }));

                        // If user manually disables quiet time during grace period, end grace period
                        if (!checked && preferences.isGracePeriodActive()) {
                          preferences.endGracePeriod();
                        }
                      }}
                    />
                  </div>
                  <p className="text-base text-muted-foreground">
                    {t("settings.quietHoursHelp") ||
                      "During quiet hours, the AI will remind the child to rest if appropriate"}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="quietHoursStart">
                    {t("settings.quietHoursStart") || "Start Time"}
                  </Label>
                  <Select
                    value={preferences.quietHoursStart.toString()}
                    onValueChange={(value) =>
                      preferences.setState((state) => ({
                        ...state,
                        quietHoursStart: parseInt(value),
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select start time" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }).map((_, hour) => (
                        <SelectItem
                          key={`start-${hour}-${formatTime(hour)}`}
                          value={hour.toString()}
                        >
                          {formatTime(hour)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="quietHoursEnd">
                    {t("settings.quietHoursEnd") || "End Time"}
                  </Label>
                  <Select
                    value={preferences.quietHoursEnd.toString()}
                    onValueChange={(value) =>
                      preferences.setState((state) => ({
                        ...state,
                        quietHoursEnd: parseInt(value),
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select end time" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }).map((_, hour) => (
                        <SelectItem
                          key={`end-${hour}-${formatTime(hour)}`}
                          value={hour.toString()}
                        >
                          {formatTime(hour)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="rounded-md border p-4 space-y-2">
                  <div className="text-sm text-muted-foreground">
                    {t("settings.currentTimeStatus") || "Current Status"}:
                    {preferences.isQuietTime() ? (
                      <Badge variant="outline" className="ml-2 bg-red-100">
                        {t("settings.quietTime") || "Quiet Time"}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="ml-2 bg-green-100">
                        {t("settings.activeTime") || "Active Time"}
                      </Badge>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {t("settings.timeOfDay") || "Time of Day"}:
                    <Badge variant="outline" className="ml-2">
                      {preferences.getTimeOfDay() === "morning" &&
                        (t("settings.morning") || "Morning")}
                      {preferences.getTimeOfDay() === "afternoon" &&
                        (t("settings.afternoon") || "Afternoon")}
                      {preferences.getTimeOfDay() === "evening" &&
                        (t("settings.evening") || "Evening")}
                      {preferences.getTimeOfDay() === "night" &&
                        (t("settings.night") || "Night")}
                    </Badge>
                  </div>
                </div>

                {/* Parental Controls Section */}
                <div className="space-y-4">
                  <div className="border-t pt-4">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-1 h-5 bg-primary rounded-full"></div>
                      <h3 className="text-base font-semibold">
                        {t("settings.parentalControls") || "Parental Controls"}
                      </h3>
                    </div>

                    {/* Usage Limits Section */}
                    <div className="space-y-6">
                      <div className="space-y-4">
                        <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                          {t("settings.usageLimits") || "Usage Limits"}
                        </h4>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                          {/* Daily Interaction Limit */}
                          <div className="space-y-4 p-4 rounded-lg border bg-card/50">
                            <Label
                              htmlFor="maxInteractionsPerDay"
                              className="text-sm font-semibold text-foreground"
                            >
                              {t("settings.maxInteractionsPerDay") ||
                                "Max Interactions Per Day"}
                            </Label>
                            <div className="flex items-center gap-3">
                              <div className="relative w-20">
                                <Input
                                  id="maxInteractionsPerDay"
                                  type="number"
                                  min="0"
                                  max="1000"
                                  value={preferences.maxInteractionsPerDay ?? ""}
                                  onChange={(e) => {
                                    preferences.setState((state) => ({
                                      ...state,
                                      maxInteractionsPerDay:
                                        e.target.value !== ""
                                          ? parseInt(e.target.value)
                                          : null,
                                    }));
                                  }}
                                  placeholder={
                                    t(
                                      "settings.maxInteractionsPerDayPlaceholder"
                                    ) || "No limit"
                                  }
                                  className="h-11 text-base font-medium text-center pr-8"
                                />
                              </div>
                              <div className="flex-1">
                                <p className="text-sm text-muted-foreground leading-relaxed">
                                  {t("settings.maxInteractionsPerDayHelp") ||
                                    "Leave empty for no daily limit"}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Hourly Interaction Limit */}
                          <div className="space-y-4 p-4 rounded-lg border bg-card/50">
                            <Label
                              htmlFor="maxInteractionsPerHour"
                              className="text-sm font-semibold text-foreground"
                            >
                              {t("settings.maxInteractionsPerHour") ||
                                "Max Interactions Per Hour"}
                            </Label>

                            <div className="flex items-center gap-3">
                              <div className="relative w-20">
                                <Input
                                  id="maxInteractionsPerHour"
                                  type="number"
                                  min="0"
                                  max={100}
                                  value={
                                    preferences.maxInteractionsPerHour ?? ""
                                  }
                                  onChange={(e) => {
                                    const hourlyValue =
                                      e.target.value !== ""
                                        ? parseInt(e.target.value)
                                        : null;
                                    const dailyValue =
                                      preferences.maxInteractionsPerDay;

                                    // Validate that hourly limit doesn't exceed daily limit
                                    if (
                                      hourlyValue &&
                                      dailyValue &&
                                      hourlyValue > dailyValue
                                    ) {
                                      toast({
                                        title: t(
                                          "settings.validationError",
                                          "Invalid Input"
                                        ),
                                        description: t(
                                          "settings.hourlyExceedsDaily",
                                          "Hourly limit cannot exceed daily limit"
                                        ),
                                        variant: "destructive",
                                      });
                                      return;
                                    }

                                    preferences.setState((state) => ({
                                      ...state,
                                      maxInteractionsPerHour: hourlyValue,
                                    }));
                                  }}
                                  placeholder={
                                    t(
                                      "settings.maxInteractionsPerHourPlaceholder"
                                    ) || "No limit"
                                  }
                                  className="h-11 text-base font-medium text-center"
                                />
                              </div>
                              <div className="flex-1">
                                <p className="text-sm text-muted-foreground leading-relaxed">
                                  {t("settings.maxInteractionsPerHourHelp") ||
                                    "Leave empty for no hourly limit"}
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Health Reminders Section */}
                      <div className="space-y-4">
                        <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                          {t("settings.healthAndWellness") ||
                            "Health & Wellness"}
                        </h4>

                        <div className="space-y-4">
                          {/* Health Reminders Toggle */}
                          <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                            <div className="space-y-1">
                              <Label
                                htmlFor="enableHealthReminders"
                                className="text-sm font-medium"
                              >
                                {t("settings.enableHealthReminders") ||
                                  "Health Reminders"}
                              </Label>
                              <p className="text-xs text-muted-foreground">
                                {t("settings.healthRemindersHelp") ||
                                  "Remind child to take breaks, drink water, and move around"}
                              </p>
                            </div>
                            <Switch
                              id="enableHealthReminders"
                              checked={preferences.enableHealthReminders}
                              onCheckedChange={(checked) =>
                                preferences.setState((state) => ({
                                  ...state,
                                  enableHealthReminders: checked,
                                }))
                              }
                            />
                          </div>

                          {/* Health Reminder Interval */}
                          {preferences.enableHealthReminders && (
                            <div className="space-y-3 pl-4 border-l-2 border-primary/20">
                              <Label
                                htmlFor="healthReminderInterval"
                                className="text-sm font-medium"
                              >
                                {t("settings.healthReminderInterval") ||
                                  "Reminder Interval"}
                              </Label>
                              <Select
                                value={preferences.healthReminderInterval.toString()}
                                onValueChange={(value) =>
                                  preferences.setState((state) => ({
                                    ...state,
                                    healthReminderInterval: parseInt(value),
                                  }))
                                }
                              >
                                <SelectTrigger className="h-10">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="15">15 minutes</SelectItem>
                                  <SelectItem value="30">30 minutes</SelectItem>
                                  <SelectItem value="45">45 minutes</SelectItem>
                                  <SelectItem value="60">1 hour</SelectItem>
                                  <SelectItem value="90">1.5 hours</SelectItem>
                                  <SelectItem value="120">2 hours</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Usage Statistics */}
                      <div className="space-y-4">
                        <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                          {t("settings.usageStats") || "Usage Statistics"}
                        </h4>

                        {/* Overall Stats */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                          <div className="rounded-lg border p-3 bg-muted/20">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-medium text-muted-foreground">
                                {t("settings.totalInteractions") ||
                                  "Total Interactions"}
                              </span>
                              <div className="text-xl font-bold text-primary">
                                {preferences.interactionCount}
                              </div>
                            </div>
                          </div>

                          <div className="rounded-lg border p-3 bg-muted/20">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-medium text-muted-foreground">
                                {t("settings.lastInteraction") ||
                                  "Last Interaction"}
                              </span>
                              <div className="text-sm font-bold text-primary">
                                {preferences.lastInteractionTime
                                  ? new Date(
                                      preferences.lastInteractionTime
                                    ).toLocaleDateString(preferences.language)
                                  : "-"}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Current Usage Stats */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="rounded-lg border p-3 bg-muted/20">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-medium text-muted-foreground">
                                {t("settings.todayInteractions") || "Today"}
                              </span>
                              <div className="text-xl font-bold text-primary">
                                {preferences.dailyInteractionCount}
                                {preferences.maxInteractionsPerDay && (
                                  <span className="text-sm font-normal text-muted-foreground ml-1">
                                    /{preferences.maxInteractionsPerDay}
                                  </span>
                                )}
                              </div>
                            </div>
                            {preferences.maxInteractionsPerDay && (
                              <div className="w-full bg-muted rounded-full h-2">
                                <div
                                  className="bg-primary h-2 rounded-full transition-all duration-300"
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      (preferences.dailyInteractionCount /
                                        preferences.maxInteractionsPerDay) *
                                        100
                                    )}%`,
                                  }}
                                ></div>
                              </div>
                            )}
                          </div>

                          <div className="rounded-lg border p-3 bg-muted/20">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-medium text-muted-foreground">
                                {t("settings.thisHourInteractions") ||
                                  "This Hour"}
                              </span>
                              <div className="text-xl font-bold text-primary">
                                {preferences.hourlyInteractionCount}
                                {preferences.maxInteractionsPerHour && (
                                  <span className="text-sm font-normal text-muted-foreground ml-1">
                                    /{preferences.maxInteractionsPerHour}
                                  </span>
                                )}
                              </div>
                            </div>
                            {preferences.maxInteractionsPerHour && (
                              <div className="w-full bg-muted rounded-full h-2">
                                <div
                                  className="bg-primary h-2 rounded-full transition-all duration-300"
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      (preferences.hourlyInteractionCount /
                                        preferences.maxInteractionsPerHour) *
                                        100
                                    )}%`,
                                  }}
                                ></div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="conversations" className="space-y-4">
              <div className="space-y-4 pt-4 px-2">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">
                      {t("settings.conversationsContent.title") ||
                        "Conversation History"}
                    </h3>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleClearConversationHistory}
                      className="text-destructive hover:text-destructive"
                    >
                      {t("settings.conversationsContent.clearHistory") ||
                        "Clear History"}
                    </Button>
                  </div>

                  <div className="text-sm text-muted-foreground">
                    {t("settings.conversationsContent.description") ||
                      "View your recent conversations with Flor. This data is synced across your devices when cloud sync is enabled."}
                  </div>

                  {/* Conversation History Display */}
                  <div className="space-y-2">
                    {recentMessages.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <p>
                          {t("settings.conversationsContent.noMessages") ||
                            "No conversations yet"}
                        </p>
                        <p className="text-xs mt-1">
                          {t("settings.conversationsContent.startChatting") ||
                            "Start chatting with Flor to see your conversation history here!"}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-96 overflow-y-auto">
                        {recentMessages.map((message, index) => {
                          return (
                            <div
                              key={index}
                              className={`flex ${
                                message.role === "user"
                                  ? "justify-end"
                                  : "justify-start"
                              }`}
                            >
                              <div
                                className={`max-w-[80%] rounded-lg px-3 py-2 ${
                                  message.role === "user"
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-muted"
                                }`}
                              >
                                <div className="text-xs text-muted-foreground mb-1">
                                  {message.role === "user"
                                    ? preferences.kidName ||
                                      t("settings.conversationsContent.you") ||
                                      "You"
                                    : "Flor"}
                                </div>
                                <div className="text-sm whitespace-pre-wrap">
                                  {message.content}
                                </div>
                                <div className="text-xs text-muted-foreground mt-1">
                                  {new Date(message.timestamp).toLocaleString(
                                    preferences.language
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </ScrollArea>

        <div className="flex justify-end gap-2 mt-4 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isSaving}
          >
            {t("settings.cancel")}
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? t("settings.saving") : t("settings.save")}
          </Button>
        </div>
        </>
        )}
      </TopPositionedDialogContent>
    </Dialog>
  );
}
