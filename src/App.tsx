import React from "react";
import { ThemeProvider } from "@/lib/ThemeContext";
import { useLanguageDetection } from "@/hooks/useLanguageDetection";
import { AppLayout } from "@/components/AppLayout";
import { LoadingFallback } from "@/components/LoadingFallback";
import Home from "@/pages/Home";
import LandingPage from "@/pages/LandingPage";
import OnboardingPage from "@/pages/OnboardingPage";
import NotFoundPage from "@/pages/NotFoundPage";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import { Toaster } from "@/components/ui/toaster";
import { ErrorBoundary, RouteErrorFallback } from "@/components/ErrorBoundary";
import { createBrowserRouter, RouterProvider } from "react-router-dom";

// Lazy-loaded pages
const AboutPage = React.lazy(() => import("@/pages/AboutPage"));
const ParentsGuidePage = React.lazy(() => import("@/pages/ParentsGuidePage"));

// Create router configuration
const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    errorElement: <RouteErrorFallback />,
    hydrateFallbackElement: <LoadingFallback />,
    children: [
      {
        path: "home",
        element: <LandingPage />,
      },
      {
        path: "about",
        element: <AboutPage />,
      },
      {
        path: "parents-guide",
        element: <ParentsGuidePage />,
      },
      {
        path: "setup",
        element: <OnboardingPage />,
      },
      {
        path: "privacy",
        element: <PrivacyPolicy />,
      },
      {
        path: "",
        index: true,
        element: <Home />,
      },
      // Catch-all route for 404
      {
        path: "*",
        element: <NotFoundPage />,
      },
    ],
  },
]);

function AppContent() {
  // Detect browser language on app initialization
  useLanguageDetection();

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <RouterProvider router={router} />
        <Toaster />
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default function App() {
  return <AppContent />;
}
