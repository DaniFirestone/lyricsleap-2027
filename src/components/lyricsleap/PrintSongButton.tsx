
"use client";

import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

interface PrintSongButtonProps {
  onClick: () => void;
}

export function PrintSongButton({ onClick }: PrintSongButtonProps) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      aria-label="Print lyrics and translation"
      className="w-full sm:w-auto"
    >
      <Printer className="mr-2 h-4 w-4" />
      Print
    </Button>
  );
}
