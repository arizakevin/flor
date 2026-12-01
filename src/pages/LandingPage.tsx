import React, { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import Header from "@/components/Header";
import RobotCharacter from "@/components/RobotCharacter";
import Footer from "@/components/Footer";
import { RobotExpression } from "@/lib/types";
import { processTextForTTS } from "@/lib/emojiUtils";
import {
  Heart,
  Shield,
  Globe,
  MessageCircle,
  Mic,
  Brain,
  Star,
  ArrowRight,
  Volume2,
  Leaf,
  Droplets,
  AlertTriangle,
} from "lucide-react";
import { getStartedPath } from "@/lib/onboarding";

export default function LandingPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Debug mode check
  const isDebugMode = import.meta.env.VITE_DEBUG_MODE === "true";

  // Debug testing function
  const throwTestError = () => {
    throw new Error("Test error for error reporting system - Debug mode only");
  };

  // Scroll restoration is now handled by ScrollRestorationProvider
  // No need for manual scroll management here

  // Cancel any ongoing TTS when component unmounts or user navigates away
  useEffect(() => {
    return () => {
      // Cancel any ongoing speech synthesis when component unmounts
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);
  const [robotExpression, setRobotExpression] =
    useState<RobotExpression>("normal");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentMessage, setCurrentMessage] = useState("");
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const currentMessageIndex = useRef<number>(0);

  // Load voices on component mount
  React.useEffect(() => {
    const loadVoices = () => {
      if (!("speechSynthesis" in window) || !window.speechSynthesis) {
        return;
      }
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setVoicesLoaded(true);
      } else {
        // Voices not ready yet, try again after a short delay
        setTimeout(loadVoices, 100);
      }
    };

    // Load voices immediately
    loadVoices();

    // Also listen for voiceschanged event
    const handleVoicesChanged = () => {
      if (!("speechSynthesis" in window) || !window.speechSynthesis) {
        return;
      }
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setVoicesLoaded(true);
      }
    };

    if ("speechSynthesis" in window && window.speechSynthesis) {
      window.speechSynthesis.addEventListener(
        "voiceschanged",
        handleVoicesChanged
      );
    }

    return () => {
      if ("speechSynthesis" in window && window.speechSynthesis) {
        window.speechSynthesis.removeEventListener(
          "voiceschanged",
          handleVoicesChanged
        );
      }
    };
  }, []);

  const handleGetStarted = () => {
    // New visitors set up the child profile, returning ones open the app
    navigate(getStartedPath());
  };

  // Detect iOS Safari
  const isIOSSafari =
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    /Safari/.test(navigator.userAgent);

  // Spanish voice selection logic
  const selectSpanishVoice = (voices: SpeechSynthesisVoice[]) => {
    // First try to find a female Spanish voice specifically
    let spanishVoices = voices.filter(
      (voice) =>
        voice.lang.includes("es") &&
        (voice.name.includes("Female") ||
          voice.name.includes("Girl") ||
          voice.name.includes("Samantha") ||
          voice.name.includes("Monica") ||
          voice.name.includes("Paulina") ||
          voice.name.includes("Lucia"))
    );

    // Special case for iOS - it has different voice naming
    if (isIOSSafari && spanishVoices.length === 0) {
      spanishVoices = voices.filter(
        (voice) =>
          voice.lang.includes("es") &&
          (voice.name.includes("Mónica") ||
            voice.name.includes("Paulina") ||
            voice.name.includes("es-ES") ||
            voice.name.includes("Mexico") ||
            voice.name.includes("Spanish") ||
            voice.name.includes("España"))
      );
    }

    // If no specific female Spanish voice, try any Spanish voice that doesn't say Male
    if (spanishVoices.length === 0) {
      spanishVoices = voices.filter(
        (voice) => voice.lang.includes("es") && !voice.name.includes("Male")
      );
    }

    // Last resort - any Spanish voice
    if (spanishVoices.length === 0) {
      spanishVoices = voices.filter((voice) => voice.lang.includes("es"));
    }

    return spanishVoices[0] || null;
  };

  // English voice selection logic for iOS
  const selectEnglishVoiceIOS = (voices: SpeechSynthesisVoice[]) => {
    // For iOS Safari, prioritize feminine voices
    let englishVoices = voices.filter(
      (voice) =>
        voice.lang.includes("en") &&
        (voice.name.toLowerCase().includes("female") ||
          voice.name.toLowerCase().includes("woman") ||
          voice.name.toLowerCase().includes("girl") ||
          voice.name.toLowerCase().includes("samantha") ||
          voice.name.toLowerCase().includes("susan") ||
          voice.name.toLowerCase().includes("karen") ||
          voice.name.toLowerCase().includes("helen"))
    );

    // If no specific feminine voice found, try any English voice
    if (englishVoices.length === 0) {
      englishVoices = voices.filter((voice) => voice.lang.includes("en"));
    }

    return englishVoices[0] || null;
  };

  // English voice selection logic for desktop
  const selectEnglishVoiceDesktop = (
    voices: SpeechSynthesisVoice[],
    currentLanguage: string
  ) => {
    let preferredVoices = voices.filter(
      (voice) =>
        voice.name.includes("Girl") ||
        (voice.name.includes("Female") && voice.name.includes("Child")) ||
        (voice.name.toLowerCase().includes("samantha") &&
          !voice.name.includes("Junior"))
    );

    if (preferredVoices.length === 0) {
      preferredVoices = voices.filter(
        (voice) =>
          (voice.name.includes("Female") && !voice.name.includes("Male")) ||
          voice.name.toLowerCase().includes("victoria") ||
          voice.name.toLowerCase().includes("siri") ||
          voice.name.toLowerCase().includes("karen") ||
          voice.name.toLowerCase().includes("tessa")
      );
    }

    if (preferredVoices.length === 0) {
      preferredVoices = voices.filter(
        (voice) =>
          voice.name.includes("Kid") ||
          voice.name.includes("Child") ||
          voice.name.includes("Junior")
      );
    }

    const langCode = currentLanguage === "es" ? "es" : "en";
    preferredVoices.sort((a, b) => {
      const aMatchesLang = a.lang.startsWith(langCode);
      const bMatchesLang = b.lang.startsWith(langCode);

      if (aMatchesLang && !bMatchesLang) return -1;
      if (!aMatchesLang && bMatchesLang) return 1;
      return 0;
    });

    return preferredVoices[0] || null;
  };

  // Apply voice settings based on selected voice
  const applyVoiceSettings = (
    utterance: SpeechSynthesisUtterance,
    voice: SpeechSynthesisVoice | null,
    currentLanguage: string
  ) => {
    if (voice) {
      utterance.voice = voice;

      if (currentLanguage === "es") {
        utterance.pitch = 2.0;
        utterance.rate = 0.9;
      } else {
        // English voice settings
        utterance.pitch = 2.0;
        if (voice.name.includes("Samantha")) {
          utterance.rate = 0.9;
        } else if (voice.name.includes("Female")) {
          utterance.rate = 0.85;
        } else {
          utterance.rate = 0.95;
        }
      }
    } else {
      // Fallback voice settings
      utterance.lang = currentLanguage === "en" ? "en-US" : "es-ES";
      utterance.pitch = 2.0;
      utterance.rate = 0.9;
    }
  };

  // Voice selection logic - exact copy from InteractionArea
  const setupVoiceForUtterance = (
    utterance: SpeechSynthesisUtterance,
    voices: SpeechSynthesisVoice[],
    currentLanguage: string
  ) => {
    if (voices.length === 0) {
      // Set basic parameters when no voices are available
      utterance.lang = currentLanguage === "es" ? "es-ES" : "en-US";
      utterance.rate = isIOSSafari ? 1.0 : 0.9;
      utterance.pitch = isIOSSafari ? 1.0 : 1.5;
      return;
    }

    let selectedVoice: SpeechSynthesisVoice | null = null;

    if (currentLanguage === "es") {
      selectedVoice = selectSpanishVoice(voices);
    } else if (isIOSSafari) {
      selectedVoice = selectEnglishVoiceIOS(voices);
    } else {
      selectedVoice = selectEnglishVoiceDesktop(voices, currentLanguage);
    }

    applyVoiceSettings(utterance, selectedVoice, currentLanguage);

    // Always set the language explicitly based on our app language
    utterance.lang = currentLanguage === "es" ? "es-ES" : "en-US";
  };

  const handleSpeechTest = () => {
    if (isSpeaking) return; // Prevent multiple simultaneous speeches

    // Wait for voices to be loaded before proceeding
    if (!voicesLoaded) {
      // If voices aren't loaded yet, try to load them and retry
      if (!("speechSynthesis" in window) || !window.speechSynthesis) {
        return;
      }
      const voices = window.speechSynthesis.getVoices();
      if (voices.length === 0) {
        // Still no voices, show a message or try again later
        return;
      } else {
        setVoicesLoaded(true);
      }
    }

    // Get speech test messages from translations
    const messages = t("speechTest.messages", {
      returnObjects: true,
    }) as string[];

    // Cycle through messages sequentially
    const messageIndex = currentMessageIndex.current;
    const selectedMessage = messages[messageIndex];

    // Move to next message for next time, wrapping around at the end
    currentMessageIndex.current = (messageIndex + 1) % messages.length;

    setCurrentMessage(selectedMessage);
    setIsSpeaking(true);
    setRobotExpression("listening");

    // Use speech synthesis with exact same voice selection logic as main app
    if ("speechSynthesis" in window && window.speechSynthesis) {
      // Process text for TTS (remove emojis and add pauses)
      const cleanMessage = processTextForTTS(selectedMessage);
      const utterance = new SpeechSynthesisUtterance(cleanMessage);
      const voices = window.speechSynthesis.getVoices();

      // Use the exact same voice setup function as the main app
      const currentLang = i18n.language || "es";
      setupVoiceForUtterance(utterance, voices, currentLang);

      utterance.onstart = () => {
        setRobotExpression("listening");
      };

      utterance.onend = () => {
        setIsSpeaking(false);
        setRobotExpression("happy");
        setTimeout(() => setRobotExpression("normal"), 2000);
      };

      utterance.onerror = () => {
        setIsSpeaking(false);
        setRobotExpression("normal");
      };

      window.speechSynthesis.speak(utterance);
    } else {
      // Fallback if speech synthesis is not available
      setIsSpeaking(false);
      setRobotExpression("normal");
    }
  };

  const features = [
    {
      icon: MessageCircle,
      title: t("landing.features.naturalConversations.title"),
      description: t("landing.features.naturalConversations.description"),
    },
    {
      icon: Mic,
      title: t("landing.features.voiceInteraction.title"),
      description: t("landing.features.voiceInteraction.description"),
    },
    {
      icon: Brain,
      title: t("landing.features.learningMemory.title"),
      description: t("landing.features.learningMemory.description"),
    },
    {
      icon: Heart,
      title: t("landing.features.emotionalIntelligence.title"),
      description: t("landing.features.emotionalIntelligence.description"),
    },
    {
      icon: Star,
      title: t("landing.features.educationalContent.title"),
      description: t("landing.features.educationalContent.description"),
    },
    {
      icon: Globe,
      title: t("landing.features.proactiveLearning.title"),
      description: t("landing.features.proactiveLearning.description"),
    },
  ];

  const steps = [
    {
      title: t("landing.steps.signUp.title"),
      description: t("landing.steps.signUp.description"),
    },
    {
      title: t("landing.steps.meetFlor.title"),
      description: t("landing.steps.meetFlor.description"),
    },
    {
      title: t("landing.steps.learnGrow.title"),
      description: t("landing.steps.learnGrow.description"),
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <Header
        variant="landing"
        showLanguageSwitcher={true}
        showGetStarted={true}
        onGetStarted={handleGetStarted}
      />

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-16">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left side - Text content */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center lg:text-left"
          >
            <h1 className="text-5xl md:text-7xl font-bold mb-6 text-white">
              {t("landing.heroTitle")}
            </h1>

            <p className="text-xl md:text-2xl text-muted-foreground mb-8 max-w-3xl mx-auto lg:mx-0">
              {t("landing.heroSubtitle")}
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start items-center">
              <Button
                size="lg"
                className="text-lg px-8 py-6 bg-primary hover:bg-primary/90 text-primary-foreground"
                onClick={handleGetStarted}
              >
                {t("landing.startTalking")}
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </div>
          </motion.div>

          {/* Right side - Robot character */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="flex justify-center lg:justify-end"
          >
            <div className="relative">
              <RobotCharacter
                expression={robotExpression}
                statusMessage={currentMessage}
                status="normal"
                isSpeaking={isSpeaking}
                isSleeping={false}
                setRobotExpression={setRobotExpression}
                disableAudio={true}
                alwaysSmile={true}
              />

              {/* Speech Test Button */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.4 }}
                className="mt-6 flex justify-center"
              >
                <Button
                  onClick={handleSpeechTest}
                  disabled={isSpeaking || !voicesLoaded}
                  className="bg-gradient-to-r from-pink-400 to-pink-500 hover:from-pink-500 hover:to-pink-600 text-white font-semibold px-6 py-3 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                >
                  <Volume2 className="w-5 h-5 mr-2" />
                  {(() => {
                    if (isSpeaking) return t("landing.florIsSpeaking");
                    if (!voicesLoaded) return "Loading voices...";
                    return t("landing.listenToFlor");
                  })()}
                </Button>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Philosophy Section */}
      <section className="bg-muted/30 py-16">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4 text-white">
              {t("landing.philosophy.title")}
            </h2>
            <p className="text-xl text-white/90 max-w-3xl mx-auto">
              {t("landing.philosophy.subtitle")}
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-2 gap-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 }}
              className="bg-card p-6 rounded-lg border shadow-sm"
            >
              <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mb-4">
                <Brain className="w-6 h-6 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-primary">
                {t("landing.philosophy.aristotelianMethod.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("landing.philosophy.aristotelianMethod.description")}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="bg-card p-6 rounded-lg border shadow-sm"
            >
              <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mb-4">
                <Heart className="w-6 h-6 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-primary">
                {t("landing.philosophy.holisticDevelopment.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("landing.philosophy.holisticDevelopment.description")}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="bg-card p-6 rounded-lg border shadow-sm"
            >
              <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mb-4">
                <Shield className="w-6 h-6 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-primary">
                {t("landing.philosophy.safety.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("landing.philosophy.safety.description")}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="bg-card p-6 rounded-lg border shadow-sm"
            >
              <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mb-4">
                <Leaf className="w-6 h-6 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-primary">
                {t("landing.philosophy.environmentalConsciousness.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("landing.philosophy.environmentalConsciousness.description")}
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="container mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold mb-4 text-white">
            {t("landing.whyKidsLove")}
          </h2>
          <p className="text-xl text-white/90 max-w-2xl mx-auto">
            {t("landing.whyKidsLoveSubtitle")}
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 * index }}
            >
              <Card className="h-full hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mb-4">
                    <feature.icon className="w-6 h-6 text-primary-foreground" />
                  </div>
                  <CardTitle className="text-xl">{feature.title}</CardTitle>
                  <CardDescription className="text-base">
                    {feature.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section className="bg-gray-50 py-16">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              {t("landing.howItWorks")}
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              {t("landing.howItWorksSubtitle")}
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {steps.map((step, index) => (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.1 * index }}
                className="text-center"
              >
                <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-6 text-primary-foreground text-2xl font-bold">
                  {index + 1}
                </div>
                <h3 className="text-2xl font-bold mb-4 text-primary">
                  {step.title}
                </h3>
                <p className="text-muted-foreground text-lg">
                  {step.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Safety & Privacy Section */}
      <section className="container mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold mb-4 text-white">
            {t("landing.safeAndSecure")}
          </h2>
          <p className="text-xl max-w-2xl mx-auto text-white/90">
            {t("landing.safeAndSecureSubtitle")}
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
          <Card>
            <CardHeader>
              <Shield className="w-12 h-12 text-green-600 mb-4" />
              <CardTitle className="text-xl">
                {t("landing.safety.parentalControls.title")}
              </CardTitle>
              <CardDescription className="text-base">
                {t("landing.safety.parentalControls.description")}
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Heart className="w-12 h-12 text-pink-600 mb-4" />
              <CardTitle className="text-xl">
                {t("landing.safety.childFriendlyAI.title")}
              </CardTitle>
              <CardDescription className="text-base">
                {t("landing.safety.childFriendlyAI.description")}
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Droplets className="w-12 h-12 text-blue-600 mb-4" />
              <CardTitle className="text-xl">
                {t("landing.safety.healthReminders.title")}
              </CardTitle>
              <CardDescription className="text-base">
                {t("landing.safety.healthReminders.description")}
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <AlertTriangle className="w-12 h-12 text-orange-600 mb-4" />
              <CardTitle className="text-xl">
                {t("landing.safety.inappropriateContent.title")}
              </CardTitle>
              <CardDescription className="text-base">
                {t("landing.safety.inappropriateContent.description")}
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-primary py-16">
        <div className="container mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
              {t("landing.readyToMeet")}
            </h2>
            <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">
              {t("landing.readyToMeetSubtitle")}
            </p>
            <Button
              size="lg"
              variant="secondary"
              className="text-lg px-8 py-6 bg-primary-foreground text-primary hover:bg-primary-foreground/90"
              onClick={handleGetStarted}
            >
              {t("landing.getStarted", "Get Started")}
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </motion.div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="bg-muted/30 py-16">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4 text-white">
              {t("landing.faq.title")}
            </h2>
            <p className="text-xl text-white/90 max-w-3xl mx-auto">
              {t("landing.faq.subtitle")}
            </p>
          </motion.div>

          <div className="max-w-4xl mx-auto space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 }}
              className="bg-card p-6 rounded-lg border shadow-sm"
            >
              <h3 className="text-xl font-bold mb-3 text-primary">
                {t("landing.faq.privacy.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("landing.faq.privacy.answer")}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="bg-card p-6 rounded-lg border shadow-sm"
            >
              <h3 className="text-xl font-bold mb-3 text-primary">
                {t("landing.faq.data.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("landing.faq.data.answer")}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="bg-card p-6 rounded-lg border shadow-sm"
            >
              <h3 className="text-xl font-bold mb-3 text-primary">
                {t("landing.faq.age.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("landing.faq.age.answer")}
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Privacy & Security Section */}
      <section id="privacy" className="bg-muted/30 py-16">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4 text-white">
              {t("landing.privacy.title")}
            </h2>
            <p className="text-xl text-white/90 max-w-3xl mx-auto mb-6">
              {t("landing.privacy.subtitle")}
            </p>
            <a
              href="/privacy"
              className="inline-flex items-center text-primary hover:text-primary/80 transition-colors text-sm font-medium"
            >
              {t("landing.privacy.readMore")} →
            </a>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 }}
              className="bg-card p-6 rounded-lg border shadow-sm"
            >
              <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mb-4">
                <Shield className="w-6 h-6 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-primary">
                {t("landing.privacy.local.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("landing.privacy.local.description")}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="bg-card p-6 rounded-lg border shadow-sm"
            >
              <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mb-4">
                <Heart className="w-6 h-6 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-primary">
                {t("landing.privacy.noData.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("landing.privacy.noData.description")}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="bg-card p-6 rounded-lg border shadow-sm"
            >
              <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center mb-4">
                <Globe className="w-6 h-6 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-primary">
                {t("landing.privacy.minimalThirdParty.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("landing.privacy.minimalThirdParty.description")}
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <Footer variant="landing" />

      {/* Debug Testing Button - Only visible in debug mode */}
      {isDebugMode && (
        <div className="fixed bottom-4 left-4 z-50">
          <button
            onClick={throwTestError}
            className="bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-600 transition-colors shadow-lg"
            title="Test Error Reporting System (Debug Mode Only)"
          >
            🧪 Test Error Reporting
          </button>
        </div>
      )}
    </div>
  );
}

// Features and steps are now defined inside the component to access translations
