import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  GraduationCap,
  Brain,
  Sparkles,
  Heart,
  Shield,
  Users,
  Home,
  CheckCircle,
  Lightbulb,
  Target,
  Leaf,
  Award,
} from "lucide-react";

interface InfoDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function InfoDialog({ isOpen, onClose }: InfoDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] p-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle className="text-2xl font-bold">
            {t("info.aboutFlor")}
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh]">
          <div className="p-6 space-y-6">
            <Tabs defaultValue="philosophy" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="philosophy">
                  {t("info.philosophy")}
                </TabsTrigger>
                <TabsTrigger value="features">{t("info.features")}</TabsTrigger>
              </TabsList>

              <TabsContent value="philosophy" className="space-y-6 mt-6">
                {/* History Section */}
                <div className="space-y-4 p-6 bg-gradient-to-r from-pink-50 to-blue-50 rounded-lg border shadow-sm">
                  <h3 className="text-xl font-semibold text-foreground flex items-center">
                    <div className="bg-pink-500 rounded-full p-2 mr-3">
                      <Heart className="text-white" size={20} />
                    </div>
                    {t("info.history")}
                  </h3>
                  <p className="text-muted-foreground leading-relaxed text-sm">
                    {t("info.historyDescription")}
                  </p>
                </div>

                {/* Role Clarification */}
                <div className="space-y-4 p-6 bg-gradient-to-r from-amber-50 to-orange-50 rounded-lg border shadow-sm">
                  <h3 className="text-xl font-semibold text-foreground flex items-center">
                    <div className="bg-amber-500 rounded-full p-2 mr-3">
                      <Users className="text-white" size={20} />
                    </div>
                    {t("info.roleClarification")}
                  </h3>
                  <p className="text-muted-foreground leading-relaxed text-sm">
                    {t("info.roleClarificationDescription")}
                  </p>
                </div>

                {/* Teaching Methodology */}
                <div className="space-y-4 p-6 bg-card rounded-lg border shadow-sm">
                  <div className="space-y-4">
                    <h3 className="text-xl font-semibold text-foreground flex items-center">
                      <div className="bg-blue-500 rounded-full p-2 mr-3">
                        <GraduationCap className="text-white" size={20} />
                      </div>
                      {t("info.teachingMethodology")}
                    </h3>
                    <p className="text-muted-foreground leading-relaxed">
                      {t("info.teachingMethodologyDescription")}
                    </p>

                    <div className="space-y-4">
                      <div className="p-4 bg-muted/50 rounded-lg border">
                        <h4 className="font-semibold text-foreground mb-3 flex items-center">
                          <Sparkles className="mr-2 text-blue-500" size={16} />
                          {t("info.aristotelianApproach")}
                        </h4>
                        <p className="text-muted-foreground text-sm leading-relaxed">
                          {t("info.aristotelianDescription")}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-start space-x-3 p-3 bg-muted/30 rounded-lg">
                          <div className="bg-blue-100 rounded-full p-1">
                            <Lightbulb className="text-blue-600" size={16} />
                          </div>
                          <div>
                            <h5 className="font-medium text-foreground text-sm">
                              {t("info.guidingQuestions")}
                            </h5>
                            <p className="text-muted-foreground text-xs mt-1">
                              {t("info.guidingQuestionsDesc")}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start space-x-3 p-3 bg-muted/30 rounded-lg">
                          <div className="bg-blue-100 rounded-full p-1">
                            <Brain className="text-blue-600" size={16} />
                          </div>
                          <div>
                            <h5 className="font-medium text-foreground text-sm">
                              {t("info.examplesAnalogies")}
                            </h5>
                            <p className="text-muted-foreground text-xs mt-1">
                              {t("info.examplesAnalogiesDesc")}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start space-x-3 p-3 bg-muted/30 rounded-lg">
                          <div className="bg-blue-100 rounded-full p-1">
                            <Leaf className="text-blue-600" size={16} />
                          </div>
                          <div>
                            <h5 className="font-medium text-foreground text-sm">
                              {t("info.independentThinking")}
                            </h5>
                            <p className="text-muted-foreground text-xs mt-1">
                              {t("info.independentThinkingDesc")}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start space-x-3 p-3 bg-muted/30 rounded-lg">
                          <div className="bg-blue-100 rounded-full p-1">
                            <Target className="text-blue-600" size={16} />
                          </div>
                          <div>
                            <h5 className="font-medium text-foreground text-sm">
                              {t("info.confidenceBuilding")}
                            </h5>
                            <p className="text-muted-foreground text-xs mt-1">
                              {t("info.confidenceBuildingDesc")}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Educational Benefits */}
                <div className="space-y-4 p-6 bg-card rounded-lg border shadow-sm">
                  <h3 className="text-xl font-semibold text-foreground flex items-center">
                    <div className="bg-green-500 rounded-full p-2 mr-3">
                      <Award className="text-white" size={20} />
                    </div>
                    {t("info.educationalBenefits")}
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center p-4 bg-muted/30 rounded-lg">
                      <div className="bg-green-100 rounded-full p-3 w-fit mx-auto mb-3">
                        <Brain className="text-green-600" size={24} />
                      </div>
                      <h4 className="font-semibold text-foreground text-sm mb-2">
                        {t("info.criticalThinking")}
                      </h4>
                      <p className="text-muted-foreground text-xs">
                        {t("info.criticalThinkingDesc")}
                      </p>
                    </div>

                    <div className="text-center p-4 bg-muted/30 rounded-lg">
                      <div className="bg-green-100 rounded-full p-3 w-fit mx-auto mb-3">
                        <Heart className="text-green-600" size={24} />
                      </div>
                      <h4 className="font-semibold text-foreground text-sm mb-2">
                        {t("info.confidence")}
                      </h4>
                      <p className="text-muted-foreground text-xs">
                        {t("info.confidenceDesc")}
                      </p>
                    </div>

                    <div className="text-center p-4 bg-muted/30 rounded-lg">
                      <div className="bg-green-100 rounded-full p-3 w-fit mx-auto mb-3">
                        <Sparkles className="text-green-600" size={24} />
                      </div>
                      <h4 className="font-semibold text-foreground text-sm mb-2">
                        {t("info.lifelongLearning")}
                      </h4>
                      <p className="text-muted-foreground text-xs">
                        {t("info.lifelongLearningDesc")}
                      </p>
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="features" className="space-y-6 mt-6">
                {/* Smart Features */}
                <div className="space-y-4 p-6 bg-card rounded-lg border shadow-sm">
                  <h3 className="text-xl font-semibold text-foreground flex items-center">
                    <div className="bg-purple-500 rounded-full p-2 mr-3">
                      <Brain className="text-white" size={20} />
                    </div>
                    {t("info.smartFeatures")}
                  </h3>
                  <p className="text-muted-foreground leading-relaxed">
                    {t("info.smartFeaturesDescription")}
                  </p>

                  <div className="grid grid-cols-1 gap-4">
                    <div className="flex items-start space-x-4 p-4 bg-muted/30 rounded-lg">
                      <div className="bg-purple-100 rounded-full p-2">
                        <Brain className="text-purple-600" size={20} />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-semibold text-foreground mb-2">
                          {t("info.adaptiveIntelligence")}
                        </h4>
                        <p className="text-muted-foreground text-sm mb-2">
                          {t("info.adaptiveIntelligenceDesc")}
                        </p>
                        <Badge
                          variant="secondary"
                          className="bg-purple-100 text-purple-800"
                        >
                          {t("info.alwaysActive")}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex items-start space-x-4 p-4 bg-muted/30 rounded-lg">
                      <div className="bg-purple-100 rounded-full p-2">
                        <Sparkles className="text-purple-600" size={20} />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-semibold text-foreground mb-2">
                          {t("info.confettiEffects")}
                        </h4>
                        <p className="text-muted-foreground text-sm mb-2">
                          {t("info.confettiEffectsDesc")}
                        </p>
                        <Badge
                          variant="secondary"
                          className="bg-purple-100 text-purple-800"
                        >
                          {t("info.alwaysActive")}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex items-start space-x-4 p-4 bg-muted/30 rounded-lg">
                      <div className="bg-purple-100 rounded-full p-2">
                        <Heart className="text-purple-600" size={20} />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-semibold text-foreground mb-2">
                          {t("info.mannersReminders")}
                        </h4>
                        <p className="text-muted-foreground text-sm mb-2">
                          {t("info.mannersRemindersDesc")}
                        </p>
                        <Badge
                          variant="secondary"
                          className="bg-purple-100 text-purple-800"
                        >
                          {t("info.alwaysActive")}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Safety & Privacy */}
                <div className="space-y-4 p-6 bg-card rounded-lg border shadow-sm">
                  <h3 className="text-xl font-semibold text-foreground flex items-center">
                    <div className="bg-amber-500 rounded-full p-2 mr-3">
                      <Shield className="text-white" size={20} />
                    </div>
                    {t("info.safetyPrivacy")}
                  </h3>

                  <div className="space-y-3">
                    <div className="flex items-start space-x-3 p-3 bg-muted/30 rounded-lg">
                      <div className="bg-amber-100 rounded-full p-1">
                        <Shield className="text-amber-600" size={16} />
                      </div>
                      <div>
                        <h4 className="font-medium text-foreground text-sm">
                          {t("info.ageAppropriate")}
                        </h4>
                        <p className="text-muted-foreground text-xs mt-1">
                          {t("info.ageAppropriateDesc")}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start space-x-3 p-3 bg-muted/30 rounded-lg">
                      <div className="bg-amber-100 rounded-full p-1">
                        <Users className="text-amber-600" size={16} />
                      </div>
                      <div>
                        <h4 className="font-medium text-foreground text-sm">
                          {t("info.parentalControl")}
                        </h4>
                        <p className="text-muted-foreground text-xs mt-1">
                          {t("info.parentalControlDesc")}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start space-x-3 p-3 bg-muted/30 rounded-lg">
                      <div className="bg-amber-100 rounded-full p-1">
                        <Home className="text-amber-600" size={16} />
                      </div>
                      <div>
                        <h4 className="font-medium text-foreground text-sm">
                          {t("info.localStorage")}
                        </h4>
                        <p className="text-muted-foreground text-xs mt-1">
                          {t("info.localStorageDesc")}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </ScrollArea>

        <div className="px-6 py-4 border-t bg-muted/50">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground flex items-center">
              {t("info.madeWithLove")}
            </p>
            <Button
              onClick={onClose}
              className="bg-primary hover:bg-primary/90"
            >
              {t("info.close")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default InfoDialog;
