import { useState, useEffect } from "react";
import { X, Smartphone, Monitor, Chrome } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "react-i18next";

export default function IOSCompatibilityWarning() {
  const [isVisible, setIsVisible] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    // Check if user is on iOS or Safari
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isSafari =
      /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
    const isIOSSafari = isIOS && isSafari;

    // Check if user has already dismissed the warning
    const hasSeenWarning =
      localStorage.getItem("flor_ios_warning_dismissed") === "true";

    // Show warning if on iOS/Safari and haven't seen it before
    if (isIOSSafari && !hasSeenWarning) {
      setIsVisible(true);
    }
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    localStorage.setItem("flor_ios_warning_dismissed", "true");
  };

  if (!isVisible) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center">
                <Smartphone className="w-4 h-4 text-amber-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">
                {t("iosWarning.title")}
              </h3>
            </div>
            <button
              onClick={handleDismiss}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="space-y-4">
            <p className="text-gray-600 text-sm leading-relaxed">
              {t("iosWarning.message")}
            </p>

            {/* Recommended devices */}
            <div className="space-y-3">
              <div className="flex items-center space-x-3 p-3 bg-green-50 rounded-lg">
                <Monitor className="w-5 h-5 text-green-600" />
                <div>
                  <p className="font-medium text-green-900 text-sm">
                    {t("iosWarning.desktop")}
                  </p>
                  <p className="text-green-700 text-xs">
                    {t("iosWarning.desktopDesc")}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3 p-3 bg-blue-50 rounded-lg">
                <Chrome className="w-5 h-5 text-blue-600" />
                <div>
                  <p className="font-medium text-blue-900 text-sm">
                    {t("iosWarning.android")}
                  </p>
                  <p className="text-blue-700 text-xs">
                    {t("iosWarning.androidDesc")}
                  </p>
                </div>
              </div>
            </div>

            {/* Continue button */}
            <div className="pt-2">
              <button
                onClick={handleDismiss}
                className="w-full bg-pink-500 hover:bg-pink-600 text-white font-medium py-3 px-4 rounded-xl transition-colors"
              >
                {t("iosWarning.continue")}
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
