
"use client";

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Printer, AlertTriangle, FileText, ZoomIn, ZoomOut, Type } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { cn } from '@/lib/utils';
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { readPrintHash } from '@/lib/url-state';

interface SongPrintData {
  originalLines: string[];
  translatedLines: string[] | null;
  sourceLanguage: string;
  title: string;
  artist?: string;
}

type FontSize = 'sm' | 'md' | 'lg';

const PrintSongPage = () => {
  const [songData, setSongData] = useState<SongPrintData | null>(null);
  const [isClient, setIsClient] = useState(false);
  const [fontSize, setFontSize] = useState<FontSize>('md');
  const { toast } = useToast();

  useEffect(() => {
    setIsClient(true);
    const payload = readPrintHash<SongPrintData>(window.location.hash);
    if (payload) {
      setSongData(payload);
    } else if (window.location.hash) {
      toast({
        title: "Error Loading Print Data",
        description: "Could not decode the print data from the URL. Please try again from the main app.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const handlePrint = () => {
    window.print();
  };

  const fontSizeClasses = {
    sm: {
      title: 'text-xl print:text-xl',
      artist: 'text-base print:text-base',
      original: 'text-xs print:text-xs',
      translation: 'text-xs print:text-xs',
    },
    md: {
      title: 'text-2xl print:text-2xl',
      artist: 'text-lg print:text-lg',
      original: 'text-sm print:text-sm',
      translation: 'text-sm print:text-sm',
    },
    lg: {
      title: 'text-4xl print:text-4xl',
      artist: 'text-2xl print:text-2xl',
      original: 'text-lg print:text-lg',
      translation: 'text-lg print:text-lg',
    },
  };
  
  const currentFontSize = fontSizeClasses[fontSize];

  if (!isClient) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4 bg-white text-black">
        <p className="text-lg">Loading song for printing...</p>
      </div>
    );
  }

  return (
    <div className="bg-white text-black font-body print-song-page-container">
      <header className="py-4 px-6 shadow-md bg-slate-100 no-print">
        <div className="container mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <FileText className="h-8 w-8 text-primary" />
            <h1 className="text-2xl sm:text-3xl font-headline font-bold text-primary">
              {songData?.title || "Print Song / Lyrics"}
            </h1>
          </div>
          <div className="flex items-center gap-4">
              <ToggleGroup type="single" value={fontSize} onValueChange={(value: FontSize) => { if(value) setFontSize(value)}}>
                <ToggleGroupItem value="sm" aria-label="Small font"><ZoomOut className="h-4 w-4" /></ToggleGroupItem>
                <ToggleGroupItem value="md" aria-label="Medium font"><Type className="h-4 w-4" /></ToggleGroupItem>
                <ToggleGroupItem value="lg" aria-label="Large font"><ZoomIn className="h-4 w-4" /></ToggleGroupItem>
              </ToggleGroup>
            <Button onClick={handlePrint} className="bg-primary hover:bg-primary/90 text-primary-foreground">
              <Printer className="mr-2 h-5 w-5" /> Print
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-4 sm:p-0 printable-area">
        {!songData || songData.originalLines.length === 0 ? (
          <div className="text-center py-12 flex flex-col items-center">
            <AlertTriangle className="h-16 w-16 text-yellow-500 mb-4" />
            <h2 className="text-2xl font-semibold mb-2">No Song Data Found</h2>
            <p className="text-slate-600 max-w-md">
              It seems there&apos;s no song data to print. Please go back to the main LyricsLeap app,
              load some content, and use the &quot;Print Song &amp; Translation&quot; option from the translation view.
            </p>
            <Button onClick={() => window.close()} variant="outline" className="mt-6 border-slate-400 hover:bg-slate-50">
              Close Tab
            </Button>
          </div>
        ) : (
          <>
            <h1 className={cn("font-headline text-center mb-2 song-title-print", currentFontSize.title)}>
                {songData.title || "Song Lyrics & Translation"}
            </h1>
            {songData.artist && (
              <p className={cn("font-headline text-center text-slate-700 mb-6 song-artist-print", currentFontSize.artist)}>
                by {songData.artist}
              </p>
            )}
            <div className="mb-4 no-print">
              <p className="text-sm text-slate-500">
                Displaying lyrics in {songData.sourceLanguage} {songData.translatedLines ? "with English translation." : "."}
              </p>
              <p className="text-xs text-slate-400">
                Use your browser&apos;s print dialog (Ctrl/Cmd + P) to adjust layout, margins, and save as PDF.
              </p>
            </div>
            
            <div className="space-y-3 print:space-y-1">
              {songData.originalLines.map((originalLine, index) => {
                const translatedLine = songData.translatedLines ? songData.translatedLines[index] : null;

                // For a two-column layout, we'll use a grid
                if (songData.translatedLines) {
                  return (
                    <div key={`print-line-${index}`} className="print-song-grid-pair">
                      <p className={cn("print-song-original-line", currentFontSize.original)}>
                        {originalLine.trim() ? originalLine : <span className="italic text-slate-400">[Empty Line]</span>}
                      </p>
                      <p className={cn("print-song-translation-line", currentFontSize.translation)}>
                        {translatedLine?.trim() ? translatedLine : <span className="italic text-slate-400">[No translation]</span>}
                      </p>
                    </div>
                  );
                }
                
                // Fallback for original-only printing
                return (
                  <div key={`print-line-${index}`} className="print-song-line-pair">
                    <p className={cn("print-song-original-line", currentFontSize.original)}>
                      {originalLine.trim() ? originalLine : <span className="italic text-slate-400">[Empty Line]</span>}
                    </p>
                  </div>
                );
              })}
            </div>

            {songData.translatedLines && (
                <p className="print-song-caveat mt-8 text-xs text-slate-500 italic">
                AI-generated translations are for informational purposes and may not be perfectly accurate. Always consult with a native speaker for critical translations.
                </p>
            )}
          </>
        )}
      </main>
      <footer className="text-center p-4 text-xs text-slate-500 border-t border-slate-200 mt-auto no-print">
        LyricsLeap &copy; {new Date().getFullYear()}
      </footer>
    </div>
  );
};

export default PrintSongPage;
