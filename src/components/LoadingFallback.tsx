import { useTranslation } from "react-i18next";

export const LoadingFallback = () => {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sky-100 to-blue-100 dark:from-gray-900 dark:to-gray-800">
      <div className="text-center">
        <div className="w-24 h-24 mx-auto mb-6 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
        <h2 className="text-2xl font-bold text-foreground mb-2">
          {t("loading.title")}
        </h2>
        <p className="text-muted-foreground mb-6">{t("loading.description")}</p>
      </div>
    </div>
  );
};
