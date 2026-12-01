import React, { useState, useCallback } from "react";
import { Lock, HelpCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { clearAllLocalData } from "@/lib/localData";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  hashPin,
  verifyPin,
  setUnlocked,
} from "@/lib/settingsPin";
import { usePreferences } from "@/lib/preferences";
import {
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 2 * 60 * 1000; // 2 minutes

type PinGateStep =
  | "entry"
  | "setup"
  | "setup-confirm"
  | "forgot"
  | "forgot-confirm";

interface SettingsPinGateProps {
  readonly mode: "entry" | "setup";
  readonly onUnlocked: () => void;
  readonly onCancel: () => void;
}

export function SettingsPinGate({
  mode,
  onUnlocked,
  onCancel,
}: SettingsPinGateProps) {
  const { t } = useTranslation();
  const preferences = usePreferences();

  const [step, setStep] = useState<PinGateStep>(
    mode === "setup" ? "setup" : "entry"
  );
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);

  const storedHash = preferences.settingsPinHash;
  const isLockedOut =
    lockoutUntil !== null && Date.now() < lockoutUntil;
  const remainingLockoutSec =
    lockoutUntil != null
      ? Math.ceil((lockoutUntil - Date.now()) / 1000)
      : 0;

  const handleVerifyEntry = useCallback(async () => {
    if (!storedHash || pin.length !== 4) return;
    setIsLoading(true);
    setError("");
    try {
      const valid = await verifyPin(pin, storedHash);
      if (valid) {
        setUnlocked();
        onUnlocked();
      } else {
        setPin("");
        const next = failedAttempts + 1;
        setFailedAttempts(next);
        if (next >= MAX_ATTEMPTS) {
          setLockoutUntil(Date.now() + LOCKOUT_MS);
          setError(t("settings.pinLockedOut", "Too many attempts. Try again in 2 minutes."));
        } else {
          setError(t("settings.pinIncorrect", "Incorrect PIN. Try again."));
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [pin, storedHash, failedAttempts, onUnlocked, t]);

  const handleSetupConfirm = useCallback(
    async (confirmValue?: string) => {
      const cv = confirmValue ?? confirmPin;
      if (pin.length !== 4 || cv.length !== 4) return;
      if (pin !== cv) {
        setError(t("settings.pinMismatch", "PINs don't match. Try again."));
        setConfirmPin("");
        return;
      }
      setIsLoading(true);
      setError("");
      try {
        const h = await hashPin(pin);
        preferences.setState((s) => ({
          ...s,
          settingsPinEnabled: true,
          settingsPinHash: h,
        }));
        setUnlocked();
        onUnlocked();
      } finally {
        setIsLoading(false);
      }
    },
    [pin, confirmPin, preferences, onUnlocked, t]
  );

  // There is no account to recover a PIN from, so the only way back in is
  // to erase everything stored on this device.
  const [eraseWord, setEraseWord] = useState("");
  const expectedWord = t("settings.pinEraseWord", "ERASE");
  const handleForgotReset = async () => {
    if (eraseWord.trim().toUpperCase() !== expectedWord.toUpperCase()) return;
    await clearAllLocalData();
    window.location.assign("/");
  };

  const showForgot = () => {
    setStep("forgot");
    setPin("");
    setConfirmPin("");
    setError("");
  };

  if (step === "forgot") {
    return (
      <>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            {t("settings.pinForgotTitle", "Forgot PIN?")}
          </DialogTitle>
          <DialogDescription>
            {t(
              "settings.pinForgotLocal",
              "Flor has no accounts, so a forgotten PIN can't be recovered. You can erase all Flor data on this device (profile, memory, API key and PIN) and start over."
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 py-4">
          <Button variant="destructive" onClick={() => { setEraseWord(""); setStep("forgot-confirm"); }}>
            {t("settings.pinForgotErase", "Erase all data and start over")}
          </Button>
          <Button variant="outline" onClick={() => setStep("entry")}>
            {t("settings.pinBack", "Back")}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            {t("settings.cancel", "Cancel")}
          </Button>
        </div>
      </>
    );
  }

  if (step === "forgot-confirm") {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{t("settings.pinEraseConfirmTitle", "Are you sure?")}</DialogTitle>
          <DialogDescription>
            {t("settings.pinEraseConfirmDescription", "This permanently deletes the child profile, memory, conversations, API key and PIN on this device. To confirm, type {{word}} below.", { word: expectedWord })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 py-4">
          <input
            value={eraseWord}
            onChange={(e) => setEraseWord(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <Button
            variant="destructive"
            onClick={handleForgotReset}
            disabled={eraseWord.trim().toUpperCase() !== expectedWord.toUpperCase()}
          >
            {t("settings.pinForgotErase", "Erase all data and start over")}
          </Button>
          <Button variant="outline" onClick={() => setStep("forgot")}>
            {t("settings.pinBack", "Back")}
          </Button>
        </div>
      </>
    );
  }

  if (step === "setup" || step === "setup-confirm") {
    const isConfirm = step === "setup-confirm";
    return (
      <>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            {isConfirm
              ? t("settings.pinConfirmTitle", "Confirm PIN")
              : t("settings.pinCreateTitle", "Create PIN")}
          </DialogTitle>
          <DialogDescription>
            {isConfirm
              ? t("settings.pinConfirmDescription", "Enter your 4-digit PIN again to confirm.")
              : t("settings.pinCreateDescription", "Create a 4-digit PIN to protect settings. You'll need it each time you open settings.")}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 py-4">
          <div className="flex justify-center">
            <InputOTP
              maxLength={4}
              value={isConfirm ? confirmPin : pin}
              onChange={(v) => {
                if (isConfirm) setConfirmPin(v);
                else setPin(v);
                setError("");
              }}
              onComplete={(v) => {
                if (isConfirm) {
                  setConfirmPin(v);
                  if (v.length === 4) handleSetupConfirm(v);
                } else {
                  setPin(v);
                  if (v.length === 4) setStep("setup-confirm");
                }
              }}
            >
              <InputOTPGroup>
                {[0, 1, 2, 3].map((i) => (
                  <InputOTPSlot key={i} index={i} />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>
          {error && <p className="text-sm text-destructive text-center">{error}</p>}
          <div className="flex gap-2 justify-center">
            {isConfirm && (
              <Button variant="outline" onClick={() => setStep("setup")}>
                {t("settings.pinBack", "Back")}
              </Button>
            )}
            <Button variant="ghost" onClick={onCancel}>
              {t("settings.cancel", "Cancel")}
            </Button>
          </div>
        </div>
      </>
    );
  }

  // Entry mode
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Lock className="h-5 w-5" />
          {t("settings.pinEnterTitle", "Enter PIN")}
        </DialogTitle>
        <DialogDescription>
          {t("settings.pinEnterDescription", "Enter your 4-digit PIN to open settings.")}
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-4 py-4">
        {isLockedOut ? (
          <p className="text-center text-muted-foreground">
            {t("settings.pinTryAgainIn", "Try again in {{sec}} seconds.", {
              sec: remainingLockoutSec,
            })}
          </p>
        ) : (
          <>
            <div className="flex justify-center">
              <InputOTP
                maxLength={4}
                value={pin}
                onChange={(v) => {
                  setPin(v);
                  setError("");
                }}
                onComplete={(v) => {
                  setPin(v);
                  if (v.length === 4) handleVerifyEntry();
                }}
              >
                <InputOTPGroup>
                  {[0, 1, 2, 3].map((i) => (
                    <InputOTPSlot key={i} index={i} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
            {error && <p className="text-sm text-destructive text-center">{error}</p>}
            <div className="flex flex-col gap-2">
              <Button
                onClick={handleVerifyEntry}
                disabled={pin.length !== 4 || isLoading}
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {t("settings.pinUnlock", "Unlock")}
              </Button>
              <button
                type="button"
                className="text-sm text-muted-foreground hover:text-foreground flex items-center justify-center gap-1"
                onClick={showForgot}
              >
                <HelpCircle className="h-4 w-4" />
                {t("settings.pinForgot", "Forgot PIN?")}
              </button>
              <Button variant="ghost" onClick={onCancel}>
                {t("settings.cancel", "Cancel")}
              </Button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
