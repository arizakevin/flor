import React, { useState, useEffect } from "react";
import { Settings } from "lucide-react";
import { SettingsDialog } from "./SettingsDialog";
import { useSafetyLog } from "@/lib/ai/safety";
import { useTranslation } from "react-i18next";
import { useNavigate, useLocation } from "react-router-dom";

export type SettingsTab =
  | "general"
  | "preferences"
  | "time"
  | "conversations";

// Export the openSettings function for use by other components
export const useSettingsMenu = () => {
  // This hook is now deprecated - components should use the SettingsMenu component directly
  // But keeping it for backwards compatibility with a simple implementation
  const openSettings = (tab: SettingsTab = "general") => {
    // This will trigger a custom event that the SettingsMenu can listen to
    window.dispatchEvent(new CustomEvent("openSettings", { detail: { tab } }));
  };

  return { openSettings };
};

export default function SettingsMenu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  // Small neutral dot (no text) after a serious safety match; only parents know what it means
  const safetyBadge = useSafetyLog((s) => s.badge);
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");

  // Function to open settings with specific tab (no URL update for internal use)
  const openSettings = (tab: SettingsTab = "general") => {
    setActiveTab(tab);
    setIsOpen(true);
  };

  // Handler for Dialog onOpenChange (open: boolean)
  const handleSettingsOpenChange = (open: boolean) => {
    setIsOpen(open);
  };

  // Function to change tab (no URL update for smooth transitions)
  const changeTab = (tab: SettingsTab) => {
    setActiveTab(tab);
  };

  // Open a settings tab from a ?settings=<tab> URL parameter
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const settingsParam = searchParams.get("settings") as SettingsTab;

    if (
      settingsParam &&
      ["general", "preferences", "time", "conversations"].includes(settingsParam)
    ) {
      // External return detected - open settings with the specified tab
      setActiveTab(settingsParam);
      setIsOpen(true);

      // Clean up the URL to avoid affecting internal navigation
      const newSearchParams = new URLSearchParams(location.search);
      newSearchParams.delete("settings");
      const newSearch = newSearchParams.toString();
      const newPath = newSearch ? `/?${newSearch}` : "/";

      // Use replace: true to clean URL without adding to history
      navigate(newPath, { replace: true });
    }
  }, [location.search, navigate]);

  // Listen for custom events from useSettingsMenu hook
  useEffect(() => {
    const handleOpenSettings = (event: CustomEvent<{ tab: SettingsTab }>) => {
      openSettings(event.detail.tab);
    };

    window.addEventListener(
      "openSettings",
      handleOpenSettings as EventListener
    );
    return () => {
      window.removeEventListener(
        "openSettings",
        handleOpenSettings as EventListener
      );
    };
  }, [openSettings]);

  return (
    <>
      <div className="flex space-x-2">
        <button
          className="relative bg-card rounded-full p-2 shadow-sm hover:shadow-md transition-all"
          onClick={() => openSettings("general")}
          title={t("settings.title")}
        >
          <Settings className="text-foreground" size={24} />
          {safetyBadge && (
            <span
              data-testid="safety-badge"
              className="absolute top-0.5 right-0.5 h-2.5 w-2.5 rounded-full bg-orange-500 ring-2 ring-card"
            />
          )}
        </button>
      </div>
      <SettingsDialog
        open={isOpen}
        onOpenChange={handleSettingsOpenChange}
        initialTab={activeTab}
        onTabChange={changeTab}
      />
    </>
  );
}
