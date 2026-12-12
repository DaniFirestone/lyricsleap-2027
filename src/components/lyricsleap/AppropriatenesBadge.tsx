"use client";

import { Badge } from "@/components/ui/badge";
import { AlertTriangle, MessageCircle, Briefcase, Flame } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface AppropriatenesBadgeProps {
  level?: "formal" | "casual" | "vulgar" | "offensive";
  className?: string;
}

const appropriatenessConfig = {
  formal: {
    label: "Formal",
    icon: Briefcase,
    color: "bg-green-100 text-green-800 border-green-300 dark:bg-green-900 dark:text-green-100",
    description: "Appropriate for formal settings and professional contexts"
  },
  casual: {
    label: "Casual",
    icon: MessageCircle,
    color: "bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-900 dark:text-blue-100",
    description: "Informal language, common in everyday conversation"
  },
  vulgar: {
    label: "Vulgar",
    icon: Flame,
    color: "bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-900 dark:text-orange-100",
    description: "Crude or coarse language; avoid in polite company"
  },
  offensive: {
    label: "Offensive",
    icon: AlertTriangle,
    color: "bg-red-100 text-red-800 border-red-300 dark:bg-red-900 dark:text-red-100",
    description: "Potentially offensive; use with extreme caution"
  }
};

export function AppropriatenesBadge({ level, className }: AppropriatenesBadgeProps) {
  if (!level) {
    return null;
  }

  const config = appropriatenessConfig[level];
  const Icon = config.icon;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            variant="outline"
            className={cn(
              "text-xs font-medium border gap-1 cursor-help",
              config.color,
              className
            )}
          >
            <Icon className="h-3 w-3" />
            {config.label}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <p className="text-sm">{config.description}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
