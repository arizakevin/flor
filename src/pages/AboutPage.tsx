import React from "react";
import { useTranslation } from "react-i18next";
import {
  Heart,
  Users,
  GraduationCap,
  Sparkles,
  Lightbulb,
  Brain,
  Leaf,
  Target,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function AboutPage() {
  const { t } = useTranslation();

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6 }
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      
      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-muted/30 py-16">
          <div className="container mx-auto px-4 text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <h1 className="text-4xl md:text-5xl font-bold mb-6 text-foreground">
                {t("info.aboutFlor", "About Flor")}
              </h1>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                {t("landing.hero.subtitle", "Your child's safe, educational, and fun AI companion.")}
              </p>
            </motion.div>
          </div>
        </section>

        <div className="container mx-auto px-4 py-12 max-w-5xl space-y-16">
          {/* Philosophy Section */}
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid gap-8 md:grid-cols-2"
          >
            <motion.div variants={itemVariants}>
              <Card className="h-full hover:shadow-lg transition-shadow border-primary/10">
                <CardHeader>
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-primary/10 rounded-full">
                      <Heart className="w-6 h-6 text-primary" />
                    </div>
                    <CardTitle className="text-xl text-foreground">{t("info.history", "Our Story")}</CardTitle>
                  </div>
                  <CardDescription className="text-base leading-relaxed">
                    {t("info.historyDescription", "Flor was born from a father's desire to give children a safe and intelligent companion. What started as a personal project has grown into a tool to help children everywhere learn and grow safely with AI.")}
                  </CardDescription>
                </CardHeader>
              </Card>
            </motion.div>

            <motion.div variants={itemVariants}>
              <Card className="h-full hover:shadow-lg transition-shadow border-primary/10">
                <CardHeader>
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-primary/10 rounded-full">
                      <Users className="w-6 h-6 text-primary" />
                    </div>
                    <CardTitle className="text-xl text-foreground">{t("info.roleClarification", "Not a Replacement")}</CardTitle>
                  </div>
                  <CardDescription className="text-base leading-relaxed">
                    {t("info.roleClarificationDescription", "Flor is designed to be a companion, not a replacement for parents or friends. She encourages offline play, respects family time, and always reminds children to ask their parents for help.")}
                  </CardDescription>
                </CardHeader>
              </Card>
            </motion.div>
          </motion.div>

          {/* Methodology Section */}
          <motion.section 
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="space-y-8"
          >
            <div className="text-center">
              <h2 className="text-3xl font-bold text-foreground flex items-center justify-center gap-3">
                <GraduationCap className="text-primary" size={32} />
                {t("info.teachingMethodology", "How Flor Teaches")}
              </h2>
              <p className="text-lg text-muted-foreground max-w-3xl mx-auto mt-4">
                {t("info.teachingMethodologyDescription", "Flor uses a Socratic approach, guiding children to answers rather than just giving them. This builds critical thinking and confidence.")}
              </p>
            </div>

            <motion.div variants={itemVariants}>
              <Card className="border-primary/10 bg-muted/30">
                <CardHeader>
                  <div className="flex items-center gap-3 mb-2">
                    <Sparkles className="w-6 h-6 text-primary" />
                    <CardTitle className="text-xl text-foreground">{t("info.aristotelianApproach", "The Aristotelian Approach")}</CardTitle>
                  </div>
                  <CardDescription className="text-base">
                    {t("info.aristotelianDescription", "We believe in virtue ethics. Flor models kindness, patience, and curiosity, helping children develop good character habits through interaction.")}
                  </CardDescription>
                </CardHeader>
              </Card>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-md transition-shadow border-primary/10">
                  <CardHeader>
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center mb-3">
                      <Lightbulb className="text-primary" size={20} />
                    </div>
                    <CardTitle className="text-lg text-foreground">{t("info.guidingQuestions", "Guiding Questions")}</CardTitle>
                    <CardDescription className="text-sm mt-1">
                      {t("info.guidingQuestionsDesc", "Asking 'Why do you think that is?' instead of just stating facts.")}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-md transition-shadow border-primary/10">
                  <CardHeader>
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center mb-3">
                      <Brain className="text-primary" size={20} />
                    </div>
                    <CardTitle className="text-lg text-foreground">{t("info.examplesAnalogies", "Analogies")}</CardTitle>
                    <CardDescription className="text-sm mt-1">
                      {t("info.examplesAnalogiesDesc", "Explaining complex topics using simple, relatable concepts.")}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-md transition-shadow border-primary/10">
                  <CardHeader>
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center mb-3">
                      <Leaf className="text-primary" size={20} />
                    </div>
                    <CardTitle className="text-lg text-foreground">{t("info.independentThinking", "Independent Thinking")}</CardTitle>
                    <CardDescription className="text-sm mt-1">
                      {t("info.independentThinkingDesc", "Encouraging children to form their own opinions and ideas.")}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-md transition-shadow border-primary/10">
                  <CardHeader>
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center mb-3">
                      <Target className="text-primary" size={20} />
                    </div>
                    <CardTitle className="text-lg text-foreground">{t("info.confidenceBuilding", "Confidence")}</CardTitle>
                    <CardDescription className="text-sm mt-1">
                      {t("info.confidenceBuildingDesc", "Celebrating small wins and encouraging effort over perfection.")}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>
            </div>
          </motion.section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
