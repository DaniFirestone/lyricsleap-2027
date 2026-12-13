
"use client";

import { useState, type ChangeEvent, type FormEvent, useMemo, useRef, useEffect } from 'react';
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { UploadCloud, Type, Music, Pencil, X } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from '@/components/ui/separator';
import {
  LUX_ALBUM_SONGS,
  SAMPLE_SONG_NUEVAYOL,
  SAMPLE_SONG_TITI,
  SAMPLE_SONG_SAFAERA,
  SAMPLE_SONG_YO_PERREO,
  SAMPLE_SONG_DAKITI,
  SAMPLE_SONG_CALLAITA,
  SAMPLE_SONG_MOSCOW,
  SAMPLE_SONG_MONACO,
  SAMPLE_SONG_DTMF,
  SAMPLE_SONG_BAILE,
  SAMPLE_SONG_GUNJOU,
  SAMPLE_SONG_VISUR,
  SAMPLE_SONG_SYSTUR,
  SAMPLE_SONG_VAGLASKOGI,
} from '@/data/sample-songs';
import { cn } from '@/lib/utils';
import { useTheme } from '@/contexts/ThemeContext';

interface ContentUploaderProps {
  onContentSubmit: (text: string, language: string, fileNameForTitle?: string) => void;
  onLoadSampleSong: (song: { lyrics: string; language: string; title: string; artist: string; languages?: string }) => void;
  isLoading?: boolean;
  currentLanguage: string;
  onLanguageChange: (language: string) => void;
}

const OrSeparator = () => (
    <div className="relative my-4">
        <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">
            Or
            </span>
        </div>
    </div>
);


export function ContentUploader({
  onContentSubmit,
  onLoadSampleSong,
  isLoading = false,
  currentLanguage,
  onLanguageChange
}: ContentUploaderProps) {
  const [plainText, setPlainText] = useState<string>("");
  const [showPasteArea, setShowPasteArea] = useState(false);
  const pasteTextAreaRef = useRef<HTMLTextAreaElement>(null);
  const [isEditingLanguage, setIsEditingLanguage] = useState(false);
  const { toast } = useToast();
  const { setTheme } = useTheme();
  const [showLuxAlbum, setShowLuxAlbum] = useState(false);


  useEffect(() => {
    if (showPasteArea && pasteTextAreaRef.current) {
      pasteTextAreaRef.current.focus();
      pasteTextAreaRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [showPasteArea]);

  // Show all Bad Bunny sample songs
  const spanishSongs = useMemo(() => {
    return [
      SAMPLE_SONG_NUEVAYOL,
      SAMPLE_SONG_TITI,
      SAMPLE_SONG_SAFAERA,
      SAMPLE_SONG_YO_PERREO,
      SAMPLE_SONG_DAKITI,
      SAMPLE_SONG_CALLAITA,
      SAMPLE_SONG_MOSCOW,
      SAMPLE_SONG_MONACO,
      SAMPLE_SONG_DTMF,
      SAMPLE_SONG_BAILE,
    ];
  }, []);

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!plainText.trim()) {
      toast({ title: "Input Required", description: "Please enter some text.", variant: "destructive" });
      return;
    }
    onContentSubmit(plainText, currentLanguage, "Pasted Content"); 
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === "text/plain") {
        const reader = new FileReader();
        reader.onload = (event) => {
          const fileContent = event.target?.result as string;
          setPlainText(fileContent);
          const fileNameForTitle = file.name.replace(/\.[^/.]+$/, "");
          onContentSubmit(fileContent, currentLanguage, fileNameForTitle); 
        };
        reader.readAsText(file);
      } else {
        toast({ title: "Invalid File Type", description: "Please upload a plain text (.txt) file.", variant: "destructive" });
      }
      e.target.value = ""; 
    }
  };
  
  const handleLanguageSelect = (newLanguage: string) => {
    onLanguageChange(newLanguage);
    setIsEditingLanguage(false);
  };
  
  const LanguageLink = ({ language, children }: { language: string; children: React.ReactNode }) => (
    <button
        onClick={() => onLanguageChange(language)}
        disabled={isLoading}
        className={cn(
            "text-primary underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-ring rounded-sm disabled:no-underline disabled:opacity-70",
            currentLanguage === language && "font-bold text-primary"
        )}
    >
        {children}
    </button>
  );

 const handleLuxAlbumToggle = () => {
    const isShowing = !showLuxAlbum;
    setShowLuxAlbum(isShowing);
    if (isShowing) {
        setTheme('lux');
    } else {
        setTheme('default');
    }
  };

  const handleLuxSongClick = (song: typeof LUX_ALBUM_SONGS[0]) => {
    // Check if the song has lyrics
    if (song.lyrics && song.lyrics.trim()) {
      // Extract primary language (first one in the list)
      const primaryLanguage = song.languages.split(',')[0].trim();

      // Load the song into the main interface
      onLoadSampleSong({
        lyrics: song.lyrics,
        language: primaryLanguage,
        title: song.title,
        artist: song.artist,
        languages: song.languages // Pass all languages for display
      });
    } else {
      // Show preview for songs without lyrics
      toast({
        title: song.title,
        description: `Languages: ${song.languages}. Lyrics coming soon!`,
      });
    }
  };

  return (
    <Card>
      <CardContent className="space-y-6 pt-6">
          <div className="space-y-4">
            {/* LUX Album Song List */}
            {showLuxAlbum ? (
              <>
                <div className="space-y-3 animate-accordion-down">
                  <Label className="font-semibold text-lg">ROSALÍA - LUX</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {LUX_ALBUM_SONGS.map((song) => (
                      <Button
                        key={song.title}
                        onClick={() => handleLuxSongClick(song)}
                        disabled={isLoading}
                        variant="outline"
                        className="w-full h-auto py-3 flex flex-col items-start text-left"
                      >
                        <div className="font-semibold text-sm mb-1">{song.title}</div>
                        <div className="text-xs text-muted-foreground">{song.languages}</div>
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="flex justify-center">
                  <Button
                    onClick={handleLuxAlbumToggle}
                    disabled={isLoading}
                    variant="default"
                    className="bg-primary hover:bg-primary/90 text-primary-foreground"
                    size="sm"
                  >
                    Go Back
                  </Button>
                </div>
              </>
            ) : (
             <>
              {/* Language Selector at Top */}
              <div className="space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <Label className="font-semibold">Content Language:</Label>
                  {!isEditingLanguage ? (
                    <div className="flex items-center gap-2">
                      <p className="text-foreground text-lg font-medium">{currentLanguage}</p>
                      <Button variant="ghost" size="icon" onClick={() => setIsEditingLanguage(true)} disabled={isLoading} aria-label="Change language">
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Select value={currentLanguage} onValueChange={handleLanguageSelect} disabled={isLoading}>
                        <SelectTrigger className="w-full md:w-[240px]">
                          <SelectValue placeholder="Select language" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Spanish">Spanish</SelectItem>
                          <SelectItem value="Icelandic">Icelandic</SelectItem>
                          <SelectItem value="Japanese">Japanese</SelectItem>
                          <SelectItem value="English">English</SelectItem>
                          <SelectItem value="French">French</SelectItem>
                          <SelectItem value="German">German</SelectItem>
                          <SelectItem value="Korean">Korean</SelectItem>
                          <SelectItem value="Dutch">Dutch</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button variant="ghost" size="icon" onClick={() => setIsEditingLanguage(false)} aria-label="Cancel changing language">
                        <X className="h-5 w-5"/>
                      </Button>
                    </div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Choose a language to start with a sample song, or bring your own content.
                </p>
              </div>

              <Separator className="my-2" />

              {/* Go to LUX Button */}
              <div className="flex justify-center">
                <Button
                  onClick={handleLuxAlbumToggle}
                  disabled={isLoading}
                  variant="outline"
                  className="bg-[#7f93a4] hover:bg-[#626A71] text-white"
                  size="sm"
                >
                  Go to LUX
                </Button>
              </div>

              {/* Sample Songs with Labels */}
              {currentLanguage === 'Spanish' && (
                <div className="space-y-3 animate-accordion-down">
                  <Label className="font-semibold">Start with a Sample Song</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {spanishSongs.map((song) => (
                      <Button
                        key={song.title}
                        onClick={() => onLoadSampleSong(song)}
                        disabled={isLoading}
                        variant="outline"
                        className="w-full"
                      >
                        <Music className="mr-2 h-4 w-4" />
                        {song.title}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {currentLanguage === 'Icelandic' && (
                 <div className="space-y-3 animate-accordion-down">
                  <Label className="font-semibold">Start with a Sample Song</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Button onClick={() => onLoadSampleSong(SAMPLE_SONG_VISUR)} disabled={isLoading} variant="outline" className="w-full">
                        <Music className="mr-2 h-4 w-4" />
                        Vísur Vatnsenda-Rósu
                      </Button>
                      <Button onClick={() => onLoadSampleSong(SAMPLE_SONG_SYSTUR)} disabled={isLoading} variant="outline" className="w-full">
                        <Music className="mr-2 h-4 w-4" />
                        Með hækkandi sól
                      </Button>
                      <Button onClick={() => onLoadSampleSong(SAMPLE_SONG_VAGLASKOGI)} disabled={isLoading} variant="outline" className="w-full">
                        <Music className="mr-2 h-4 w-4" />
                        Vor í Vaglaskógi
                      </Button>
                  </div>
                </div>
              )}

              {currentLanguage === 'Japanese' && (
                 <div className="space-y-3 animate-accordion-down">
                  <Label className="font-semibold">Start with a Sample Song</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Button onClick={() => onLoadSampleSong(SAMPLE_SONG_GUNJOU)} disabled={isLoading} variant="outline" className="w-full">
                        <Music className="mr-2 h-4 w-4" />
                        群青 (Gunjou)
                      </Button>
                  </div>
                </div>
              )}

              <Separator className="my-4" />

              {/* Import Your Own Content Section */}
              <div className="space-y-4">
                <div>
                  <h3 className="font-headline text-2xl mb-2 flex items-center gap-2">
                    <UploadCloud className="h-6 w-6 text-primary" />
                    ...Or Bring Your Own
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Upload File Card */}
                  <div className="border-2 border-dashed border-border rounded-lg p-6 flex flex-col items-center justify-center text-center space-y-4 hover:bg-secondary/30 transition-colors">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                      <UploadCloud className="h-8 w-8 text-primary" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-lg mb-1">Upload TXT File</h4>
                      <p className="text-sm text-muted-foreground">Drag & drop or click below</p>
                    </div>
                    <Label htmlFor="file-upload" className="cursor-pointer">
                      <Button variant="secondary" size="default" disabled={isLoading} asChild>
                        <span>Choose File</span>
                      </Button>
                    </Label>
                    <Input
                      id="file-upload"
                      type="file"
                      accept=".txt"
                      onChange={handleFileChange}
                      className="sr-only"
                      disabled={isLoading}
                    />
                  </div>

                  {/* Paste Text Card */}
                  <div className="border-2 border-dashed border-border rounded-lg p-6 flex flex-col items-center justify-center text-center space-y-4 hover:bg-secondary/30 transition-colors">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                      <Type className="h-8 w-8 text-primary" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-lg mb-1">Paste from Clipboard</h4>
                      <p className="text-sm text-muted-foreground">Paste text from any source</p>
                    </div>
                    <Button
                      variant="secondary"
                      size="default"
                      disabled={isLoading}
                      onClick={() => setShowPasteArea(true)}
                    >
                      Enter Text
                    </Button>
                  </div>
                </div>

                {/* Text Area (conditionally rendered) */}
                {showPasteArea && (
                  <form onSubmit={handleTextSubmit} className="space-y-2">
                    <div>
                      <Textarea
                        id="paste-text-area"
                        ref={pasteTextAreaRef}
                        placeholder="Paste your lyrics or story here..."
                        value={plainText}
                        onChange={(e) => setPlainText(e.target.value)}
                        rows={6}
                        className="mt-1 bg-background"
                        disabled={isLoading}
                      />
                    </div>
                    {plainText.trim() && (
                      <Button type="submit" disabled={isLoading} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground">
                        {isLoading ? "Analyzing..." : "Analyze Text"}
                      </Button>
                    )}
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
