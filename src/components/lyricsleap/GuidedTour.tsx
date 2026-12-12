
"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MousePointerClick, BookOpen, Layers } from "lucide-react";

interface GuidedTourProps {
  isOpen: boolean;
  onClose: () => void;
}

const TOUR_STEPS = [
  {
    icon: MousePointerClick,
    title: "Select a Line",
    description:
      "Click any line to see its translation and word breakdown. Each section loads as it's ready — no waiting!",
  },
  {
    icon: BookOpen,
    title: "Explore Words",
    description:
      "Click words in the Word by Word section to see meanings, then add them to your flashcard deck with one tap.",
  },
  {
    icon: Layers,
    title: "Review & Learn",
    description:
      "Use the flashcard deck below to review and lock in vocabulary. Print cards or get AI suggestions for more.",
  },
];

export function GuidedTour({ isOpen, onClose }: GuidedTourProps) {
  const [step, setStep] = useState(0);

  const handleClose = () => {
    setStep(0);
    onClose();
  };

  const currentStep = TOUR_STEPS[step];
  const Icon = currentStep.icon;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">
            Quick Guide
          </DialogTitle>
          <DialogDescription className="sr-only">
            Step {step + 1} of {TOUR_STEPS.length}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center text-center py-4 space-y-4">
          <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Icon className="h-8 w-8 text-primary" />
          </div>
          <div className="space-y-2">
            <h3 className="text-base font-semibold">{currentStep.title}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mx-auto">
              {currentStep.description}
            </p>
          </div>
          <div className="flex gap-1.5 pt-1">
            {TOUR_STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30"
                }`}
              />
            ))}
          </div>
        </div>

        <DialogFooter className="flex-row justify-between sm:justify-between">
          {step > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          ) : (
            <div />
          )}
          {step < TOUR_STEPS.length - 1 ? (
            <Button size="sm" onClick={() => setStep(step + 1)}>
              Next
            </Button>
          ) : (
            <Button size="sm" onClick={handleClose}>
              Got it!
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
