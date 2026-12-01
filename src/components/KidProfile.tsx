import { useState } from "react";
import { usePreferences } from "@/lib/preferences";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "react-i18next";

export default function KidProfile() {
  const { t, ready } = useTranslation();
  const preferences = usePreferences();
  const [isEditing, setIsEditing] = useState(false);
  const [tempName, setTempName] = useState(preferences.kidName);

  const handleSave = () => {
    if (tempName.trim()) {
      preferences.setState((state) => ({
        ...state,
        kidName: tempName.trim(),
      }));
    }
    setIsEditing(false);
  };

  // Don't render if translations are not ready
  if (!ready) {
    return null;
  }

  if (!preferences.kidName && !isEditing) {
    return (
      <div className="flex flex-col items-center gap-4 p-4">
        <p className="text-lg">{t("profile.enterName")}</p>
        <Button onClick={() => setIsEditing(true)}>
          {t("profile.addName")}
        </Button>
      </div>
    );
  }

  if (isEditing) {
    return (
      <div className="flex items-center gap-4 p-4">
        <Input
          type="text"
          value={tempName}
          onChange={(e) => setTempName(e.target.value)}
          placeholder={t("profile.namePlaceholder")}
          className="max-w-[200px]"
          autoFocus
        />
        <Button onClick={handleSave}>{t("profile.save")}</Button>
        <Button variant="ghost" onClick={() => setIsEditing(false)}>
          {t("profile.cancel")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4 p-4">
      <p className="text-lg">
        {t("profile.welcome", { name: preferences.kidName })}
      </p>
      <Button variant="ghost" onClick={() => setIsEditing(true)}>
        {t("profile.edit")}
      </Button>
    </div>
  );
}
