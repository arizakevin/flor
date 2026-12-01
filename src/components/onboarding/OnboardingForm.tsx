import React, { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { scrollToTop } from "@/lib/scrollUtils";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Loader2,
  X,
  Settings,
} from "lucide-react";
import { motion } from "framer-motion";
import { usePreferences } from "@/lib/preferences";

type OnboardingStep = "name" | "age" | "pronouns" | "topics" | "parentalControls";

const STEPS: OnboardingStep[] = [
  "name",
  "age",
  "pronouns",
  "topics",
  "parentalControls",
];

export const OnboardingForm: React.FC = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const preferences = usePreferences();

  // Step management with URL synchronization
  const getStepFromURL = (): OnboardingStep => {
    const stepParam = searchParams.get("step");
    return STEPS.includes(stepParam as OnboardingStep)
      ? (stepParam as OnboardingStep)
      : "name";
  };

  const [step, setStep] = useState<OnboardingStep>(getStepFromURL());
  const [isLoading] = useState(false);

  // Step navigation with URL synchronization
  const goToStep = (newStep: OnboardingStep) => {
    setStep(newStep);
    setSearchParams({ step: newStep });
    // Scroll to top when changing steps
    scrollToTop();
  };

  const goToNextStep = () => {
    // Validate current step before proceeding
    if (!validateCurrentStep()) {
      return;
    }

    const currentIndex = STEPS.indexOf(step);
    if (currentIndex < STEPS.length - 1) {
      goToStep(STEPS[currentIndex + 1]);
    }
  };

  const validateCurrentStep = (): boolean => {
    switch (step) {
      case "name":
        if (!skipName && kidName.trim() === "") {
          toast({
            title: t("auth.validationError"),
            description: t("auth.nameRequired"),
            variant: "destructive",
          });
          return false;
        }
        return true;

      case "age":
        if (!skipAge && !dateOfBirth) {
          toast({
            title: t("auth.validationError"),
            description: t("auth.ageRequired"),
            variant: "destructive",
          });
          return false;
        }
        return true;

      case "pronouns":
        // Pronouns are optional, no validation needed
        return true;

      case "topics":
        if (!skipTopics && favoriteTopics.length === 0) {
          toast({
            title: t("auth.validationError"),
            description: t("auth.topicsRequired"),
            variant: "destructive",
          });
          return false;
        }
        return true;

      case "parentalControls":
        // Parental controls are optional, no validation needed
        return true;

      default:
        return true;
    }
  };

  const goToPreviousStep = () => {
    const currentIndex = STEPS.indexOf(step);
    if (currentIndex > 0) {
      goToStep(STEPS[currentIndex - 1]);
    }
  };

  // Sync step with URL changes (browser back/forward)
  React.useEffect(() => {
    const newStep = getStepFromURL();
    if (newStep !== step) {
      setStep(newStep);
      // Scroll to top when step changes via URL
      scrollToTop();
    }
  }, [searchParams]);

  // Ensure URL always has a step parameter
  React.useEffect(() => {
    if (!searchParams.get("step")) {
      setSearchParams({ step: "name" }, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  const redirectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Profile form state with localStorage persistence
  const [kidName, setKidName] = useState(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).kidName || "" : "";
  });
  const [dateOfBirth, setDateOfBirth] = useState(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).dateOfBirth || "" : "";
  });
  const [skipName, setSkipName] = useState(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).skipName || false : false;
  });
  const [skipAge, setSkipAge] = useState(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).skipAge || false : false;
  });
  const [pronouns, setPronouns] = useState<"she" | "he" | "they" | null>(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).pronouns || null : null;
  });
  const [skipPronouns, setSkipPronouns] = useState(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).skipPronouns || false : false;
  });
  const [favoriteTopics, setFavoriteTopics] = useState<string[]>(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).favoriteTopics || [] : [];
  });
  const [skipTopics, setSkipTopics] = useState(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).skipTopics || false : false;
  });
  // Parental Controls state
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).quietHoursEnabled !== false : true; // Default to true
  });
  const [quietHoursStart, setQuietHoursStart] = useState(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).quietHoursStart || 21 : 21; // Default to 9 PM
  });
  const [quietHoursEnd, setQuietHoursEnd] = useState(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).quietHoursEnd || 7 : 7; // Default to 7 AM
  });
  const [maxInteractionsPerDay, setMaxInteractionsPerDay] = useState<
    number | null
  >(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).maxInteractionsPerDay || null : null; // Default to null (no limit)
  });
  const [maxInteractionsPerHour, setMaxInteractionsPerHour] = useState<
    number | null
  >(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).maxInteractionsPerHour || null : null; // Default to null (no limit)
  });
  const [enableHealthReminders, setEnableHealthReminders] = useState(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).enableHealthReminders !== false : true; // Default to true
  });
  const [healthReminderInterval, setHealthReminderInterval] = useState(() => {
    const saved = localStorage.getItem("registerProfileData");
    return saved ? JSON.parse(saved).healthReminderInterval || 30 : 30; // Default to 30 minutes
  });

  // Save profile data to localStorage whenever it changes
  React.useEffect(() => {
    const profileData = {
      kidName,
      dateOfBirth,
      skipName,
      skipAge,
      pronouns,
      skipPronouns,
      favoriteTopics,
      skipTopics,
      quietHoursEnabled,
      quietHoursStart,
      quietHoursEnd,
      maxInteractionsPerDay,
      maxInteractionsPerHour,
      enableHealthReminders,
      healthReminderInterval,
    };
    localStorage.setItem("registerProfileData", JSON.stringify(profileData));
  }, [
    kidName,
    dateOfBirth,
    skipName,
    skipAge,
    pronouns,
    skipPronouns,
    favoriteTopics,
    skipTopics,
    quietHoursEnabled,
    quietHoursStart,
    quietHoursEnd,
    maxInteractionsPerDay,
    maxInteractionsPerHour,
    enableHealthReminders,
    healthReminderInterval,
  ]);

  // Cleanup timeouts on unmount
  React.useEffect(() => {
    return () => {
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
        redirectTimeoutRef.current = null;
      }
    };
  }, []);

  const handleAddTopic = (e: React.MouseEvent<HTMLButtonElement>) => {
    const input = e.currentTarget.previousElementSibling as HTMLInputElement;
    if (input.value.trim()) {
      if (favoriteTopics.length >= 10) {
        toast({
          title: t("auth.topicsLimitTitle"),
          description: t("auth.topicsLimitMessage"),
          variant: "destructive",
        });
        return;
      }
      const newTopic = input.value.trim().toLowerCase();
      if (!favoriteTopics.includes(newTopic)) {
        setFavoriteTopics([...favoriteTopics, newTopic]);
        input.value = "";
      } else {
        toast({
          title: t("auth.topicAlreadyAdded"),
          description: t("auth.topicAlreadyAddedMessage"),
          variant: "destructive",
        });
      }
    }
  };

  const handleRemoveTopic = (index: number) => {
    setFavoriteTopics(favoriteTopics.filter((_, i) => i !== index));
  };

  // Progress bar component
  const ProgressBar = () => {
    const steps = STEPS;

    const currentIndex = steps.indexOf(step);

    return (
      <div className="flex items-center justify-center space-x-2 mb-6">
        {steps.map((stepName, index) => (
          <div
            key={stepName}
            className={`w-2 h-2 rounded-full transition-all duration-300 ${
              index <= currentIndex
                ? "bg-primary scale-125"
                : "bg-muted-foreground/30"
            }`}
          />
        ))}
      </div>
    );
  };

  /** Save the child profile to the local preferences store and open the app. */
  const handleFinish = () => {
    if (!validateCurrentStep()) return;

    preferences.setState((state) => ({
      ...state,
      kidName: skipName ? "" : kidName.trim(),
      dateOfBirth: skipAge ? null : dateOfBirth || null,
      pronouns: skipPronouns ? null : pronouns,
      skipNameRequirement: skipName,
      skipAgeRequirement: skipAge,
      favoriteTopics: skipTopics ? [] : favoriteTopics,
      favoriteColor: "", // Empty by default - only set when user explicitly chooses
      // Parental Controls
      quietHoursEnabled: quietHoursEnabled,
      quietHoursStart: quietHoursStart,
      quietHoursEnd: quietHoursEnd,
      maxInteractionsPerDay: maxInteractionsPerDay,
      maxInteractionsPerHour: maxInteractionsPerHour,
      enableHealthReminders: enableHealthReminders,
      healthReminderInterval: healthReminderInterval,
    }));

    // Registration is complete, drop the draft
    localStorage.removeItem("registerProfileData");

    toast({
      title: t("auth.success"),
      description: t("auth.registrationSuccess"),
      variant: "default",
    });

    redirectTimeoutRef.current = setTimeout(() => {
      navigate("/", { replace: true });
    }, 300);
  };

  const renderStepContent = () => {
    if (step === "name") {
      return (
        <div className="space-y-6">
          {/* Name Section */}
          <div className="space-y-4 p-6 bg-gradient-to-r from-primary/5 to-secondary/5 border border-primary/10 rounded-xl">
            {!skipName && (
              <Input
                value={kidName}
                onChange={(e) => setKidName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    goToNextStep();
                  }
                }}
                placeholder={t("auth.childNamePlaceholder")}
                className="h-12 text-base border-primary/20 focus:border-primary/40 bg-background"
                autoFocus
              />
            )}

            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-1">
                <Label htmlFor="skipName" className="text-sm font-medium">
                  {t("auth.skipName")}
                </Label>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t("auth.skipNameDescription")}
                </p>
              </div>
              <Switch
                id="skipName"
                checked={skipName}
                onCheckedChange={setSkipName}
              />
            </div>
          </div>

          {/* Settings Note */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start gap-2">
              <div className="p-1 bg-blue-100 rounded-full mt-0.5">
                <Settings className="w-3 h-3 text-blue-600" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-medium text-blue-900 mb-1">
                  {t("auth.settingsNoteTitle")}
                </p>
                <p className="text-xs text-blue-700">
                  {t("auth.settingsNote")}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => navigate("/home")}
              className="flex-1 h-12 text-base"
            >
              {t("auth.back")}
            </Button>
            <Button
              onClick={goToNextStep}
              disabled={isLoading}
              className="flex-1 h-12 text-base font-semibold"
              size="lg"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                t("auth.continue")
              )}
            </Button>
          </div>
        </div>
      );
    }

    if (step === "age") {
      return (
        <div className="space-y-6">
          {/* Age Section */}
          <div className="space-y-4 p-6 bg-gradient-to-r from-primary/5 to-secondary/5 border border-primary/10 rounded-xl">
            {!skipAge && (
              <Input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    goToNextStep();
                  }
                }}
                className="h-12 text-base border-primary/20 focus:border-primary/40 bg-background"
                max={new Date().toISOString().split("T")[0]}
                autoFocus
              />
            )}

            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-1">
                <Label htmlFor="skipAge" className="text-sm font-medium">
                  {t("auth.skipAge")}
                </Label>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t("auth.skipAgeDescription")}
                </p>
              </div>
              <Switch
                id="skipAge"
                checked={skipAge}
                onCheckedChange={setSkipAge}
              />
            </div>
          </div>

          {/* Settings Note */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start gap-2">
              <div className="p-1 bg-blue-100 rounded-full mt-0.5">
                <Settings className="w-3 h-3 text-blue-600" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-medium text-blue-900 mb-1">
                  {t("auth.settingsNoteTitle")}
                </p>
                <p className="text-xs text-blue-700">
                  {t("auth.settingsNote")}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={goToPreviousStep}
              className="flex-1 h-12 text-base"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t("auth.back")}
            </Button>
            <Button
              onClick={goToNextStep}
              disabled={isLoading}
              className="flex-1 h-12 text-base font-semibold"
              size="lg"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                t("auth.continue")
              )}
            </Button>
          </div>
        </div>
      );
    }

    if (step === "pronouns") {
      return (
        <div className="space-y-6">
          {/* Pronouns Section */}
          <div className="space-y-4 p-6 bg-gradient-to-r from-primary/5 to-secondary/5 border border-primary/10 rounded-xl">
            {!skipPronouns && (
              <div className="space-y-3">
                <div className="grid gap-3">
                  <label className="flex items-center space-x-3 p-3 border border-primary/20 rounded-lg cursor-pointer hover:bg-primary/5 transition-colors">
                    <input
                      type="radio"
                      name="pronouns"
                      value="she"
                      checked={pronouns === "she"}
                      onChange={(e) => setPronouns(e.target.value as "she")}
                      className="w-4 h-4 text-primary"
                    />
                    <span className="text-sm font-medium">
                      {t("auth.pronounsShe")}
                    </span>
                  </label>

                  <label className="flex items-center space-x-3 p-3 border border-primary/20 rounded-lg cursor-pointer hover:bg-primary/5 transition-colors">
                    <input
                      type="radio"
                      name="pronouns"
                      value="he"
                      checked={pronouns === "he"}
                      onChange={(e) => setPronouns(e.target.value as "he")}
                      className="w-4 h-4 text-primary"
                    />
                    <span className="text-sm font-medium">
                      {t("auth.pronounsHe")}
                    </span>
                  </label>

                  <label className="flex items-center space-x-3 p-3 border border-primary/20 rounded-lg cursor-pointer hover:bg-primary/5 transition-colors">
                    <input
                      type="radio"
                      name="pronouns"
                      value="they"
                      checked={pronouns === "they"}
                      onChange={(e) => setPronouns(e.target.value as "they")}
                      className="w-4 h-4 text-primary"
                    />
                    <span className="text-sm font-medium">
                      {t("auth.pronounsThey")}
                    </span>
                  </label>
                </div>
              </div>
            )}

            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-1">
                <Label htmlFor="skipPronouns" className="text-sm font-medium">
                  {t("auth.skipPronouns")}
                </Label>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t("auth.skipPronounsDescription")}
                </p>
              </div>
              <Switch
                id="skipPronouns"
                checked={skipPronouns}
                onCheckedChange={setSkipPronouns}
              />
            </div>
          </div>

          {/* Settings Note */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start gap-2">
              <div className="p-1 bg-blue-100 rounded-full mt-0.5">
                <Settings className="w-3 h-3 text-blue-600" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-medium text-blue-900 mb-1">
                  {t("auth.settingsNoteTitle")}
                </p>
                <p className="text-xs text-blue-700">
                  {t("auth.settingsNote")}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={goToPreviousStep}
              className="flex-1 h-12 text-base"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t("auth.back")}
            </Button>
            <Button
              onClick={goToNextStep}
              disabled={isLoading}
              className="flex-1 h-12 text-base font-semibold"
              size="lg"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                t("auth.continue")
              )}
            </Button>
          </div>
        </div>
      );
    }

    if (step === "topics") {
      return (
        <div className="space-y-6">
          {/* Topics Section */}
          <div className="space-y-4 p-6 bg-gradient-to-r from-primary/5 to-secondary/5 border border-primary/10 rounded-xl">
            {!skipTopics && (
              <div className="space-y-3">
                <div className="flex gap-2 items-stretch">
                  <Input
                    placeholder={t("auth.addTopicPlaceholder")}
                    disabled={favoriteTopics.length >= 10}
                    className="flex-1 h-12 text-base"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const inputValue = e.currentTarget.value.trim();
                        if (inputValue) {
                          // Add topic if there's input
                          if (favoriteTopics.length >= 10) {
                            toast({
                              title: t("auth.topicsLimitTitle"),
                              description: t("auth.topicsLimitMessage"),
                              variant: "destructive",
                            });
                            return;
                          }
                          const newTopic = inputValue.toLowerCase();
                          if (!favoriteTopics.includes(newTopic)) {
                            setFavoriteTopics([...favoriteTopics, newTopic]);
                            e.currentTarget.value = "";
                          } else {
                            toast({
                              title: t("auth.topicAlreadyAdded"),
                              description: t("auth.topicAlreadyAddedMessage"),
                              variant: "destructive",
                            });
                          }
                        } else {
                          // If no input, try to continue to next step
                          goToNextStep();
                        }
                      }
                    }}
                    autoFocus
                  />
                  <Button
                    variant="outline"
                    disabled={favoriteTopics.length >= 10}
                    className="h-12 px-4 shrink-0"
                    onClick={handleAddTopic}
                  >
                    {t("auth.add")}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {favoriteTopics.map((topic, index) => (
                    <Badge
                      key={topic}
                      variant="secondary"
                      className="flex items-center gap-1 px-2 py-1"
                    >
                      {topic}
                      <X
                        className="w-3 h-3 cursor-pointer hover:text-destructive"
                        onClick={() => handleRemoveTopic(index)}
                      />
                    </Badge>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("auth.topicsHelp")}
                  {favoriteTopics.length >= 10 && (
                    <> • {t("auth.topicsLimit")}</>
                  )}
                </p>
              </div>
            )}

            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-1">
                <Label htmlFor="skipTopics" className="text-sm font-medium">
                  {t("auth.skipTopics")}
                </Label>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t("auth.skipTopicsDescription")}
                </p>
              </div>
              <Switch
                id="skipTopics"
                checked={skipTopics}
                onCheckedChange={setSkipTopics}
              />
            </div>
          </div>

          {/* Settings Note */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start gap-2">
              <div className="p-1 bg-blue-100 rounded-full mt-0.5">
                <Settings className="w-3 h-3 text-blue-600" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-medium text-blue-900 mb-1">
                  {t("auth.settingsNoteTitle")}
                </p>
                <p className="text-xs text-blue-700">
                  {t("auth.settingsNote")}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={goToPreviousStep}
              className="flex-1 h-12 text-base"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t("auth.back")}
            </Button>
            <Button
              onClick={goToNextStep}
              disabled={isLoading}
              className="flex-1 h-12 text-base font-semibold"
              size="lg"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                t("auth.continue")
              )}
            </Button>
          </div>
        </div>
      );
    }

    if (step === "parentalControls") {
      return (
        <div className="space-y-6 max-w-4xl mx-auto">
          {/* Parental Controls Section */}
          <div className="space-y-6 p-6 bg-gradient-to-r from-primary/5 to-secondary/5 border border-primary/10 rounded-xl">
            {/* Quiet Hours Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <div className="space-y-1">
                  <Label
                    htmlFor="quietHoursEnabled"
                    className="text-sm font-medium"
                  >
                    {t("onboarding.parentalControls.quietHours")}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {t("onboarding.parentalControls.quietHoursDescription")}
                  </p>
                </div>
                <Switch
                  id="quietHoursEnabled"
                  checked={quietHoursEnabled}
                  onCheckedChange={setQuietHoursEnabled}
                />
              </div>

              {quietHoursEnabled && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label
                      htmlFor="quietHoursStart"
                      className="text-sm font-medium"
                    >
                      {t("onboarding.parentalControls.quietHoursStart")}
                    </Label>
                    <Select
                      value={quietHoursStart.toString()}
                      onValueChange={(value) =>
                        setQuietHoursStart(parseInt(value))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select start time" />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 24 }, (_, i) => {
                          const hour = i;
                          const period = hour >= 12 ? "PM" : "AM";
                          const displayHour =
                            hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
                          return (
                            <SelectItem key={hour} value={hour.toString()}>
                              {displayHour}:00 {period}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="quietHoursEnd"
                      className="text-sm font-medium"
                    >
                      {t("onboarding.parentalControls.quietHoursEnd")}
                    </Label>
                    <Select
                      value={quietHoursEnd.toString()}
                      onValueChange={(value) =>
                        setQuietHoursEnd(parseInt(value))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select end time" />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 24 }, (_, i) => {
                          const hour = i;
                          const period = hour >= 12 ? "PM" : "AM";
                          const displayHour =
                            hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
                          return (
                            <SelectItem key={hour} value={hour.toString()}>
                              {displayHour}:00 {period}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>

            {/* Interaction Limits Section */}
            <div className="space-y-4">
              <div className="space-y-2 mb-4">
                <h4 className="text-sm font-medium text-foreground">
                  {t("onboarding.parentalControls.interactionLimits")}
                </h4>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "onboarding.parentalControls.interactionLimitsDescription"
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Daily Interaction Limit */}
                <div className="space-y-2">
                  <Label
                    htmlFor="maxInteractionsPerDay"
                    className="text-sm font-medium"
                  >
                    {t("onboarding.parentalControls.maxInteractionsPerDay")}
                  </Label>
                  <Input
                    id="maxInteractionsPerDay"
                    type="number"
                    min="0"
                    max="1000"
                    value={maxInteractionsPerDay || ""}
                    onChange={(e) => {
                      const value = e.target.value;
                      setMaxInteractionsPerDay(
                        value !== "" ? parseInt(value) : null
                      );
                    }}
                    placeholder={t(
                      "onboarding.parentalControls.maxInteractionsPerDayPlaceholder"
                    )}
                    className="h-10"
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("onboarding.parentalControls.maxInteractionsPerDayHelp")}
                  </p>
                </div>

                {/* Hourly Interaction Limit */}
                <div className="space-y-2">
                  <Label
                    htmlFor="maxInteractionsPerHour"
                    className="text-sm font-medium"
                  >
                    {t("onboarding.parentalControls.maxInteractionsPerHour")}
                  </Label>
                  <Input
                    id="maxInteractionsPerHour"
                    type="number"
                    min="0"
                    max="100"
                    value={maxInteractionsPerHour || ""}
                    onChange={(e) => {
                      const hourlyValue =
                        e.target.value !== "" ? parseInt(e.target.value) : null;

                      // Validate that hourly limit doesn't exceed daily limit
                      if (
                        hourlyValue &&
                        maxInteractionsPerDay &&
                        hourlyValue > maxInteractionsPerDay
                      ) {
                        // Show validation error but don't prevent input
                        console.warn("Hourly limit cannot exceed daily limit");
                      }

                      setMaxInteractionsPerHour(hourlyValue);
                    }}
                    placeholder={t(
                      "onboarding.parentalControls.maxInteractionsPerHourPlaceholder"
                    )}
                    className="h-10"
                  />
                  <p className="text-xs text-muted-foreground">
                    {t(
                      "onboarding.parentalControls.maxInteractionsPerHourHelp"
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Health Reminders Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <div className="space-y-1">
                  <Label
                    htmlFor="enableHealthReminders"
                    className="text-sm font-medium"
                  >
                    {t("onboarding.parentalControls.healthReminders")}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {t(
                      "onboarding.parentalControls.healthRemindersDescription"
                    )}
                  </p>
                </div>
                <Switch
                  id="enableHealthReminders"
                  checked={enableHealthReminders}
                  onCheckedChange={setEnableHealthReminders}
                />
              </div>

              {enableHealthReminders && (
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="healthReminderInterval"
                    className="text-sm font-medium"
                  >
                    {t("onboarding.parentalControls.healthReminderInterval")}
                  </Label>
                  <Input
                    id="healthReminderInterval"
                    type="number"
                    min="5"
                    max="120"
                    value={healthReminderInterval}
                    onChange={(e) =>
                      setHealthReminderInterval(parseInt(e.target.value) || 30)
                    }
                    placeholder={t(
                      "onboarding.parentalControls.healthReminderIntervalPlaceholder"
                    )}
                    className="h-10 w-20"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Settings Note */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start gap-2">
              <div className="p-1 bg-blue-100 rounded-full mt-0.5">
                <Settings className="w-3 h-3 text-blue-600" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-medium text-blue-900 mb-1">
                  {t("auth.settingsNoteTitle")}
                </p>
                <p className="text-xs text-blue-700">
                  {t("auth.settingsNote")}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={goToPreviousStep}
              className="flex-1 h-12 text-base"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t("auth.back")}
            </Button>
            <Button
              onClick={handleFinish}
              disabled={isLoading}
              className="flex-1 h-12 text-base font-semibold"
              size="lg"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                t("onboarding.finish")
              )}
            </Button>
          </div>
        </div>
      );
    }
  };

  const getStepTitle = () => {
    switch (step) {
      case "name":
        return t("auth.nameStep");
      case "age":
        return t("auth.ageStep");
      case "pronouns":
        return t("auth.pronounsStep");
      case "topics":
        return t("auth.topicsStep");
      case "parentalControls":
        return t("onboarding.parentalControls.title");
      default:
        return t("auth.basicInfoHelp");
    }
  };

  const getStepDescription = () => {
    switch (step) {
      case "name":
        return t("auth.nameStepHelp");
      case "age":
        return t("auth.ageStepHelp");
      case "pronouns":
        return t("auth.pronounsStepHelp");
      case "topics":
        return t("auth.topicsStepHelp");
      case "parentalControls":
        return t("onboarding.parentalControls.description");
      default:
        return t("auth.basicInfoHelp");
    }
  };

  return (
    <div className="flex items-start justify-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-lg lg:max-w-4xl"
      >
        <Card className="w-full shadow-xl border-0 bg-card/95 backdrop-blur-sm">
          <CardHeader className="text-center pb-6 pt-8">
            {/* Progress Bar - Inside the form card */}
            <ProgressBar />

            <CardTitle className="text-2xl font-bold text-primary mb-2">
              {getStepTitle()}
            </CardTitle>
            <CardDescription className="text-base text-muted-foreground leading-relaxed">
              {getStepDescription()}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-8 pb-8">{renderStepContent()}</CardContent>
        </Card>
      </motion.div>
    </div>
  );
};
