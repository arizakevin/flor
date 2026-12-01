import React from "react";
import { Outlet } from "react-router-dom";
import { ScrollRestorationProvider } from "./ScrollRestorationProvider";
import { ScrollToTopButton } from "./ScrollToTopButton";
import { useLanguageSync } from "@/hooks/useLanguageSync";
import { AIErrorListener } from "@/components/AIErrorListener";
import { EngineChooserDialog } from "@/components/ai/EngineChooserDialog";

/**
 * Layout component that provides scroll restoration for all routes
 * This component is rendered inside the Router context
 */
export function AppLayout() {
  // Sync language changes from preferences to i18n
  useLanguageSync();

  return (
    <ScrollRestorationProvider
      restoreOnBackForward={true}
      scrollToTopOnNewPage={true}
      scrollDelay={100}
      behavior="smooth"
    >
      <div className="flex flex-col min-h-screen">
        <div className="flex-1">
          <Outlet />
        </div>
      </div>
      <ScrollToTopButton />
      <AIErrorListener />
      <EngineChooserDialog />
    </ScrollRestorationProvider>
  );
}

export default AppLayout;
