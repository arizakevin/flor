import { OnboardingForm } from "@/components/onboarding/OnboardingForm";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

/** Local-only child profile setup (no account is created anywhere). */
export default function OnboardingPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header variant="auth" showLanguageSwitcher={true} showGetStarted={false} />
      <div className="min-h-[calc(100vh-80px)] flex items-start justify-center px-4 py-8">
        <div className="w-full max-w-lg lg:max-w-4xl">
          <OnboardingForm />
        </div>
      </div>
      <Footer variant="landing" />
    </div>
  );
}
