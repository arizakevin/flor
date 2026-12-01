import React from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useLocation } from "react-router-dom";
import LogoIcon from "@/components/LogoIcon";
import { scrollToTop } from "@/lib/scrollUtils";
import { useScrollRestorationContext } from "@/components/ScrollRestorationProvider";

interface FooterProps {
  readonly variant?: "landing" | "compact";
  readonly className?: string;
}

export default function Footer({
  variant = "landing",
  className = "",
}: FooterProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { markExplicitNavigation } = useScrollRestorationContext();

  // Check if we're currently on the landing page
  const isOnLandingPage = location.pathname === "/home";

  const handleHomeClick = () => {
    if (isOnLandingPage) {
      // Already on landing page, scroll to top
      scrollToTop();
    } else {
      // Navigate to landing page
      navigate("/home");
    }
  };

  const handlePrivacyClick = () => {
    markExplicitNavigation("/privacy");
    navigate("/privacy");
  };

  const handleFaqClick = () => {
    if (isOnLandingPage) {
      // Already on landing page, scroll to FAQ section and update URL
      const faqElement = document.getElementById("faq");
      if (faqElement) {
        faqElement.scrollIntoView({ behavior: "smooth" });
        // Update URL with hash
        window.history.pushState(null, "", "/home#faq");
      }
    } else {
      // Navigate to home page with FAQ hash
      navigate("/home#faq");
    }
  };

  const handleFeaturesClick = () => {
    if (isOnLandingPage) {
      // Already on landing page, scroll to features section and update URL
      const featuresElement = document.getElementById("features");
      if (featuresElement) {
        featuresElement.scrollIntoView({ behavior: "smooth" });
        // Update URL with hash
        window.history.pushState(null, "", "/home#features");
      }
    } else {
      // Navigate to home page with features hash
      navigate("/home#features");
    }
  };

  const paddingClass = variant === "compact" ? "py-8" : "py-12";

  return (
    <footer
      className={`bg-muted text-muted-foreground ${paddingClass} ${className}`}
    >
      <div className="container mx-auto px-4">
        <div className="grid md:grid-cols-3 gap-8">
          <div>
            <button
              onClick={handleHomeClick}
              className="flex items-center space-x-2 mb-4 hover:opacity-80 transition-opacity"
            >
              <LogoIcon size="md" />
              <span className="text-2xl font-bold text-foreground">Flor</span>
            </button>
            <p className="text-muted-foreground mb-4">
              {t("landing.footer.tagline")}
            </p>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {t("landing.footer.privacyInfo")}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("landing.footer.dataInfo")}
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-bold mb-4 text-foreground">
              {t("landing.footer.product")}
            </h3>
            <ul className="space-y-2 text-muted-foreground">
              <li>
                <button
                  onClick={() => {
                    markExplicitNavigation("/about");
                    navigate("/about");
                  }}
                  className="hover:text-foreground transition-colors text-left"
                >
                  {t("info.aboutFlor", "About Flor")}
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    markExplicitNavigation("/parents-guide");
                    navigate("/parents-guide");
                  }}
                  className="hover:text-foreground transition-colors text-left"
                >
                  {t("info.parentsGuide", "Parents Guide")}
                </button>
              </li>
              <li>
                <button
                  onClick={handleFeaturesClick}
                  className="hover:text-foreground transition-colors text-left"
                >
                  {t("landing.footer.features")}
                </button>
              </li>
              <li>
                <button
                  onClick={handlePrivacyClick}
                  className="hover:text-foreground transition-colors text-left"
                >
                  {t("landing.footer.privacy")}
                </button>
              </li>
              <li>
                <button
                  onClick={handleFaqClick}
                  className="hover:text-foreground transition-colors text-left"
                >
                  {t("landing.footer.faq")}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold mb-4 text-foreground">
              {t("landing.footer.company")}
            </h3>
            <div className="flex items-center space-x-2 mb-4">
              <div className="w-12 h-12 overflow-hidden flex items-center justify-center">
                <img
                  src="/chelonelabsIcon-96x96.png"
                  alt="Chelone Labs"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p className="font-semibold text-foreground">Chelone Labs</p>
                <a
                  href="https://chelonelabs.xyz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:text-primary/80 transition-colors"
                >
                  chelonelabs.xyz
                </a>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              {t("landing.footer.companyDescription")}
            </p>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">
                  {t("landing.footer.sourceCode")}
                </span>{" "}
                <a
                  href="https://github.com/arizakevin/flor"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:text-primary/80 transition-colors"
                >
                  github.com/arizakevin/flor
                </a>
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-border mt-8 pt-8 text-center text-muted-foreground">
          <p>
            © {new Date().getFullYear()} Flor. {t("landing.footer.copyright")}
          </p>
        </div>
      </div>
    </footer>
  );
}
