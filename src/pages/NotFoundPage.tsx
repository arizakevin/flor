import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { Home, ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Header from "@/components/Header";
import { hasChildProfile } from "@/lib/onboarding";

export default function NotFoundPage() {
  const { t, ready } = useTranslation();
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(10);

  // Returning parents go to the app, everyone else to the landing page
  const hasProfile = hasChildProfile();
  const getRedirectPath = () => (hasProfile ? "/" : "/home");

  const getRedirectLabel = () =>
    hasProfile
      ? t("notFound.goToApp", "Go to App")
      : t("notFound.goToHome", "Go to Home");

  // Auto-redirect countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          navigate(getRedirectPath(), { replace: true });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [navigate, hasProfile]);

  const handleManualRedirect = () => {
    navigate(getRedirectPath(), { replace: true });
  };

  const handleGoBack = () => {
    navigate(-1);
  };

  // Show loading state while translations load
  if (!ready) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-secondary/10 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-lg text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header variant="landing" />

      <div className="min-h-[calc(100vh-80px)] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="w-full max-w-md"
        >
          <Card className="text-center">
            <CardHeader className="pb-4">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                className="mx-auto mb-4 w-16 h-16 bg-primary rounded-full flex items-center justify-center"
              >
                <Search className="w-8 h-8 text-white" />
              </motion.div>

              <CardTitle className="text-3xl font-bold text-foreground mb-2">
                404
              </CardTitle>

              <CardDescription className="text-lg">
                {t("notFound.title", "Page Not Found")}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
              <p className="text-muted-foreground">
                {t(
                  "notFound.description",
                  "Sorry, the page you're looking for doesn't exist or has been moved."
                )}
              </p>

              {/* Auto-redirect countdown */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="bg-muted/50 rounded-lg p-4"
              >
                <p className="text-sm text-muted-foreground mb-2">
                  {t("notFound.autoRedirect", "Automatically redirecting in")}
                </p>
                <div className="text-2xl font-bold text-primary">
                  {countdown}s
                </div>
              </motion.div>

              {/* Action buttons */}
              <div className="flex flex-col space-y-3">
                <Button
                  onClick={handleManualRedirect}
                  className="w-full"
                  size="lg"
                >
                  <Home className="w-4 h-4 mr-2" />
                  {getRedirectLabel()}
                </Button>

                <Button
                  onClick={handleGoBack}
                  variant="outline"
                  className="w-full"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  {t("notFound.goBack", "Go Back")}
                </Button>
              </div>

              {/* Additional help */}
              <div className="pt-4 border-t">
                <p className="text-xs text-muted-foreground">
                  {t(
                    "notFound.help",
                    "If you believe this is an error, please contact support."
                  )}
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
