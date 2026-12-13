"use client";

import { WordDeepDive } from "@/types/lyricsleap";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Info, HelpCircle, BookOpen } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const WordDeepDiveSkeleton = () => (
  <div className="space-y-8 pb-10">
    <div className="space-y-2">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-5 w-1/3" />
    </div>
    {[0, 1, 2].map(i => (
      <section key={i} className="space-y-2">
        <Skeleton className="h-3 w-1/4" />
        <Skeleton className="h-20 w-full rounded-md" />
      </section>
    ))}
  </div>
);

interface WordDeepDivePanelProps {
  word: string | null;
  data: WordDeepDive | null;
  isLoading: boolean;
  onClose: () => void;
}

export function WordDeepDivePanel({
  word,
  data,
  isLoading,
  onClose,
}: WordDeepDivePanelProps) {
  // Slides over from the right only while a word is open, so the reading
  // layout never reserves an empty column for it.
  return (
    <Sheet open={!!word || isLoading} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader className="pb-4 border-b border-border/40 text-left">
          <SheetTitle className="text-xl font-bold tracking-tight font-headline">Word detail</SheetTitle>
          <SheetDescription className="sr-only">Meaning, nuances and examples for the selected word.</SheetDescription>
        </SheetHeader>
        <div className="pt-6">
          {isLoading ? (
            <WordDeepDiveSkeleton />
          ) : data ? (
            <div className="space-y-8 pb-10">
              <div className="space-y-1">
                <h2 className="text-4xl font-bold tracking-tighter text-primary">{word}</h2>
                <p className="text-lg text-muted-foreground font-medium italic">{data.partOfSpeech}</p>
              </div>

              {data.analysis && (
                <section className="space-y-2">
                  <h4 className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-2">
                    <Info className="h-3 w-3" /> Core Meaning
                  </h4>
                  <p className="text-sm text-foreground/90 leading-relaxed font-medium">{data.analysis}</p>
                </section>
              )}

              {data.etymology && (
                <section className="space-y-2 p-4 rounded-xl bg-muted/5 border border-border/20">
                  <h4 className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Etymology</h4>
                  <p className="text-sm text-foreground/80 leading-relaxed italic">{data.etymology}</p>
                </section>
              )}

              {data.nuances && (
                <section className="space-y-2">
                  <h4 className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-2">
                    <HelpCircle className="h-3 w-3" /> Nuances & Connotations
                  </h4>
                  <p className="text-sm text-foreground/90 leading-relaxed">{data.nuances}</p>
                </section>
              )}

              {data.usageExamples && data.usageExamples.length > 0 && (
                <section className="space-y-3">
                  <h4 className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-2">
                    <BookOpen className="h-3 w-3" /> Usage Examples
                  </h4>
                  <div className="space-y-2">
                    {data.usageExamples.map((ex, i) => (
                      <div key={i} className="p-3 bg-accent/[0.02] border-l-2 border-accent/20 rounded-r-lg text-sm italic leading-relaxed">
                        {ex}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {(data.synonyms?.length || data.antonyms?.length) && (
                <div className="grid grid-cols-2 gap-4">
                  {data.synonyms && data.synonyms.length > 0 && (
                    <section className="space-y-2">
                      <h4 className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Synonyms</h4>
                      <div className="flex flex-wrap gap-1">
                        {data.synonyms.map((s, i) => <Badge key={i} variant="secondary" className="text-[10px] font-medium">{s}</Badge>)}
                      </div>
                    </section>
                  )}
                  {data.antonyms && data.antonyms.length > 0 && (
                    <section className="space-y-2">
                      <h4 className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Antonyms</h4>
                      <div className="flex flex-wrap gap-1">
                        {data.antonyms.map((a, i) => <Badge key={i} variant="secondary" className="text-[10px] font-medium">{a}</Badge>)}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="py-20 text-center text-sm text-muted-foreground">
              Select a word to see its deep analysis.
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
