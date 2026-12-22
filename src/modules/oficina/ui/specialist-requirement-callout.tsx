"use client";

import { Award } from "lucide-react";

interface SpecialistRequirementCalloutProps {
  title?: string;
  description: string;
}

export function SpecialistRequirementCallout({
  title = "Especialista necessário",
  description,
}: SpecialistRequirementCalloutProps) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/45 bg-amber-500/10 px-3.5 py-2.5 text-amber-950 dark:text-amber-200">
      <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-500/20 text-amber-700 dark:text-amber-300">
        <Award className="h-3.5 w-3.5" />
      </div>
      <div className="space-y-0.5 text-xs leading-relaxed">
        <p className="font-semibold text-amber-900 dark:text-amber-100">
          {title}
        </p>
        <p className="text-amber-900/90 dark:text-amber-200/90">
          {description}
        </p>
      </div>
    </div>
  );
}
