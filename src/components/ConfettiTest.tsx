import React from "react";
import { Button } from "@/components/ui/button";
import { useConfetti } from "@/hooks/useConfetti";
import { ConfettiType } from "@/lib/confettiService";

const confettiTypes: {
  type: ConfettiType;
  label: string;
  description: string;
}[] = [
  {
    type: "celebration",
    label: "General Celebration",
    description: "Basic confetti burst",
  },
  {
    type: "achievement",
    label: "Learning Achievement",
    description: "Golden confetti for achievements",
  },
  {
    type: "correct_answer",
    label: "Correct Answer",
    description: "Green confetti for correct answers",
  },
  {
    type: "great_question",
    label: "Great Question",
    description: "Purple confetti for smart questions",
  },
  {
    type: "concept_grasped",
    label: "Concept Grasped",
    description: "Blue confetti for understanding",
  },
  {
    type: "persistence",
    label: "Persistence",
    description: "Orange confetti for effort",
  },
  {
    type: "creativity",
    label: "Creativity",
    description: "Pink confetti for creative thinking",
  },
  {
    type: "connection",
    label: "Making Connections",
    description: "Teal confetti for connections",
  },
  {
    type: "completion",
    label: "Topic Completion",
    description: "Multi-color confetti for completion",
  },
  {
    type: "breakthrough",
    label: "Breakthrough",
    description: "Epic confetti cannon for breakthroughs",
  },
];

export default function ConfettiTest() {
  const {
    triggerConfetti,
    triggerMultiPointConfetti,
    triggerConfettiCannon,
    isEnabled,
  } = useConfetti();

  if (!isEnabled) {
    return (
      <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
        <p className="text-yellow-800">
          Confetti is disabled. Enable it in settings to test effects.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">🎉 Confetti Effects Test</h2>
        <p className="text-gray-600">
          Click the buttons below to test different confetti effects!
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {confettiTypes.map(({ type, label, description }) => (
          <div key={type} className="p-4 border rounded-lg space-y-2">
            <h3 className="font-semibold">{label}</h3>
            <p className="text-sm text-gray-600">{description}</p>
            <Button
              onClick={() => triggerConfetti(type)}
              className="w-full"
              variant="outline"
            >
              Test {label}
            </Button>
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Special Effects</h3>
        <div className="flex gap-4 flex-wrap">
          <Button
            onClick={() => triggerMultiPointConfetti("celebration")}
            variant="secondary"
          >
            Multi-Point Confetti
          </Button>
          <Button
            onClick={() => triggerConfettiCannon("breakthrough")}
            variant="secondary"
          >
            Confetti Cannon
          </Button>
        </div>
      </div>
    </div>
  );
}
