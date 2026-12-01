import React from "react";
import { useTranslation } from "react-i18next";
import {
  Shield,
  Users,
  Home,
  Brain,
  Heart,
  Sparkles,
  Lock,
  Eye,
  MessageCircle,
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

export default function ParentsGuidePage() {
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
                {t("info.parentsGuide", "Parents Guide")}
              </h1>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                Everything you need to know about safety, privacy, and how to get the most out of Flor.
              </p>
            </motion.div>
          </div>
        </section>

        <div className="container mx-auto px-4 py-12 max-w-6xl space-y-16">
          {/* Safety First Section */}
          <motion.section 
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="space-y-8"
          >
            <div className="text-center">
              <h2 className="text-3xl font-bold text-foreground flex items-center justify-center gap-3">
                <Shield className="text-primary" size={32} />
                Safety & Privacy First
              </h2>
            </div>
            
            <div className="grid gap-6 md:grid-cols-3">
              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-lg transition-shadow border-primary/10">
                  <CardHeader>
                    <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                      <Shield className="text-primary" size={24} />
                    </div>
                    <CardTitle className="text-xl text-foreground">{t("info.ageAppropriate", "Age Appropriate")}</CardTitle>
                    <CardDescription className="text-base mt-2">
                      {t("info.ageAppropriateDesc", "Content is strictly filtered. Flor will never discuss inappropriate topics, violence, or adult themes.")}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-lg transition-shadow border-primary/10">
                  <CardHeader>
                    <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                      <Users className="text-primary" size={24} />
                    </div>
                    <CardTitle className="text-xl text-foreground">{t("info.parentalControl", "Parental Control")}</CardTitle>
                    <CardDescription className="text-base mt-2">
                      {t("info.parentalControlDesc", "You are in charge. You can review chat history, set limits, and customize the experience.")}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-lg transition-shadow border-primary/10">
                  <CardHeader>
                    <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                      <Home className="text-primary" size={24} />
                    </div>
                    <CardTitle className="text-xl text-foreground">{t("info.localStorage", "Data Privacy")}</CardTitle>
                    <CardDescription className="text-base mt-2">
                      {t("info.localStorageDesc", "We prioritize local storage. Your child's conversations are private and secure.")}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>
            </div>
          </motion.section>

          {/* Educational Benefits */}
          <motion.section 
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="space-y-8"
          >
            <div className="text-center">
              <h2 className="text-3xl font-bold text-foreground flex items-center justify-center gap-3">
                <Brain className="text-primary" size={32} />
                Educational Benefits
              </h2>
            </div>
            
            <div className="grid gap-6 md:grid-cols-3">
              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-lg transition-shadow border-primary/10">
                  <CardHeader>
                    <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                      <Brain className="text-primary" size={24} />
                    </div>
                    <CardTitle className="text-xl text-foreground">{t("info.criticalThinking", "Critical Thinking")}</CardTitle>
                    <CardDescription className="text-base mt-2">
                      {t("info.criticalThinkingDesc", "Flor asks questions that make kids think, rather than just giving answers.")}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-lg transition-shadow border-primary/10">
                  <CardHeader>
                    <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                      <Heart className="text-primary" size={24} />
                    </div>
                    <CardTitle className="text-xl text-foreground">{t("info.confidence", "Emotional Intelligence")}</CardTitle>
                    <CardDescription className="text-base mt-2">
                      {t("info.confidenceDesc", "Flor models empathy and kindness, helping children understand and express their feelings.")}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-lg transition-shadow border-primary/10">
                  <CardHeader>
                    <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                      <Sparkles className="text-primary" size={24} />
                    </div>
                    <CardTitle className="text-xl text-foreground">{t("info.lifelongLearning", "Curiosity")}</CardTitle>
                    <CardDescription className="text-base mt-2">
                      {t("info.lifelongLearningDesc", "By making learning fun and conversational, Flor encourages a lifelong love of discovery.")}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>
            </div>
          </motion.section>

          {/* Tips for Parents */}
          <motion.section 
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="space-y-8"
          >
            <div className="text-center">
              <h2 className="text-3xl font-bold text-foreground flex items-center justify-center gap-3">
                <MessageCircle className="text-primary" size={32} />
                Tips for Parents
              </h2>
            </div>
            
            <div className="grid gap-6 md:grid-cols-2">
              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-lg transition-shadow border-primary/10 bg-muted/30">
                  <CardHeader>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="p-2 bg-primary/10 rounded-full">
                        <Eye className="w-6 h-6 text-primary" />
                      </div>
                      <CardTitle className="text-xl text-foreground">Supervise Initially</CardTitle>
                    </div>
                    <CardDescription className="text-base">
                      Sit with your child for the first few sessions to understand how they interact with Flor and guide them on appropriate topics.
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>
              
              <motion.div variants={itemVariants}>
                <Card className="h-full hover:shadow-lg transition-shadow border-primary/10 bg-muted/30">
                  <CardHeader>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="p-2 bg-primary/10 rounded-full">
                        <Lock className="w-6 h-6 text-primary" />
                      </div>
                      <CardTitle className="text-xl text-foreground">Set Boundaries</CardTitle>
                    </div>
                    <CardDescription className="text-base">
                      Explain that Flor is an AI, not a human. Remind them never to share personal information like home address or phone numbers.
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
