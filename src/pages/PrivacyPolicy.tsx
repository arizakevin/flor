import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Database, Send, Ban, SlidersHorizontal, Scale, Mic, ShieldCheck } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getStartedPath } from "@/lib/onboarding";

export default function PrivacyPolicy() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const list = (keys: string[], base: string) => (
    <ul className="list-disc list-inside space-y-1 text-muted-foreground">
      {keys.map((k) => (
        <li key={k}>{t(`${base}.${k}`)}</li>
      ))}
    </ul>
  );

  return (
    <div className="min-h-screen bg-background">
      <Header
        variant="landing"
        showLanguageSwitcher={true}
        showGetStarted={true}
        onGetStarted={() => navigate(getStartedPath())}
      />

      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <div className="w-16 h-16 bg-primary rounded-lg flex items-center justify-center mx-auto mb-6">
            <Shield className="w-8 h-8 text-primary-foreground" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-white">
            {t("legal.privacy.title")}
          </h1>
          <p className="text-xl text-white/90 max-w-3xl mx-auto">
            {t("legal.privacy.subtitle")}
          </p>
          <p className="text-sm text-muted-foreground mt-4">
            {t("legal.privacy.lastUpdated")}
          </p>
        </div>

        <div className="max-w-4xl mx-auto space-y-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-primary">
                {t("legal.privacy.introduction.title")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                {t("legal.privacy.introduction.content")}
              </p>
              <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 p-4 rounded-lg">
                <p className="text-sm text-green-800 dark:text-green-200">
                  <strong>{t("legal.privacy.introduction.highlight")}</strong>{" "}
                  {t("legal.privacy.introduction.highlightContent")}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-primary flex items-center">
                <Database className="w-6 h-6 mr-2" />
                {t("legal.privacy.device.title")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                {t("legal.privacy.device.content")}
              </p>
              {list(["profile", "memory", "key", "pin"], "legal.privacy.device.items")}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-primary flex items-center">
                <Send className="w-6 h-6 mr-2" />
                {t("legal.privacy.engines.title")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                {t("legal.privacy.engines.content")}
              </p>
              {list(["webllm", "openai", "openrouter", "ollama"], "legal.privacy.engines.items")}
              <p className="text-sm text-muted-foreground">
                {t("legal.privacy.engines.note")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-primary flex items-center">
                <Mic className="w-6 h-6 mr-2" />
                {t("legal.privacy.voice.title")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {t("legal.privacy.voice.content")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-primary flex items-center">
                <ShieldCheck className="w-6 h-6 mr-2" />
                {t("legal.privacy.safety.title")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {t("legal.privacy.safety.content")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-primary flex items-center">
                <Ban className="w-6 h-6 mr-2" />
                {t("legal.privacy.none.title")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {list(
                ["accounts", "analytics", "servers", "thirdParty"],
                "legal.privacy.none.items"
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-primary flex items-center">
                <SlidersHorizontal className="w-6 h-6 mr-2" />
                {t("legal.privacy.control.title")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {t("legal.privacy.control.content")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-primary flex items-center">
                <Scale className="w-6 h-6 mr-2" />
                {t("legal.privacy.warranty.title")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {t("legal.privacy.warranty.content")}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Footer variant="landing" />
    </div>
  );
}
