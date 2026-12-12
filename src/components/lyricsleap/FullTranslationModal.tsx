
"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Languages } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const TranslationSkeleton = ({ rowCount }: { rowCount: number }) => (
  <div className="space-y-2 px-1">
    {Array.from({ length: Math.min(Math.max(rowCount, 4), 20) }).map((_, i) => (
      <Skeleton key={i} className="h-5 w-full" />
    ))}
  </div>
);

interface FullTranslationModalProps {
  isOpen: boolean;
  onClose: () => void;
  originalLines: string[];
  translatedLines: string[] | null;
  isLoading: boolean;
  sourceLanguage: string;
  contentTitle?: string; 
  contentArtist?: string;
}

export function FullTranslationModal({
  isOpen,
  onClose,
  originalLines,
  translatedLines,
  isLoading,
  sourceLanguage,
  contentTitle = "Imported Content",
  contentArtist,
}: FullTranslationModalProps) {

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl md:max-w-3xl lg:max-w-4xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-headline text-2xl">
            <Languages className="h-6 w-6 text-primary" />
            Full Text Translation
          </DialogTitle>
          <DialogDescription>
            Showing {sourceLanguage} text: &ldquo;{contentTitle}&rdquo; {contentArtist ? `by ${contentArtist}` : ''} with line-by-line English translation.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-grow py-4 overflow-y-auto">
          {isLoading && <TranslationSkeleton rowCount={originalLines.length} />}
          {!isLoading && translatedLines && originalLines.length > 0 && (
            <ScrollArea className="h-[55vh] pr-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
                 {/* Original Language Column */}
                <div className="space-y-2">
                    <h3 className="font-headline text-lg text-primary sticky top-0 bg-background/95 backdrop-blur py-1">{sourceLanguage}</h3>
                    {originalLines.map((originalLine, index) => (
                         <p key={`orig-line-${index}`} className="text-foreground/90 whitespace-pre-wrap min-h-[1.5rem]">
                            {originalLine || <span className="italic text-muted-foreground">[Empty Line]</span>}
                         </p>
                    ))}
                </div>
                {/* Translated Language Column */}
                <div className="space-y-2">
                    <h3 className="font-headline text-lg text-primary sticky top-0 bg-background/95 backdrop-blur py-1">English</h3>
                    {translatedLines.map((translatedLine, index) => (
                         <p key={`trans-line-${index}`} className="text-primary/90 italic whitespace-pre-wrap min-h-[1.5rem]">
                            {translatedLine || <span className="not-italic text-muted-foreground">[No translation]</span>}
                         </p>
                    ))}
                </div>
              </div>
            </ScrollArea>
          )}
          {!isLoading && (!translatedLines || originalLines.length === 0) && (
             <div className="flex flex-col items-center justify-center h-full p-6 text-center">
              <p className="text-muted-foreground">No translation data available or text is empty.</p>
            </div>
          )}
        </div>
        
        <DialogFooter className="pt-4 border-t">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Close
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
