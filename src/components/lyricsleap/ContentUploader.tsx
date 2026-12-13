"use client";

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Music, Disc3, ArrowLeft } from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LUX_ALBUM_SONGS } from '@/data/sample-songs';
import { SAMPLE_SONGS_BY_LANGUAGE } from '@/lib/sample-song-slugs';
import { cn } from '@/lib/utils';
import { useTheme } from '@/contexts/ThemeContext';

interface ContentUploaderProps {
  onContentSubmit: (text: string, language: string, fileNameForTitle?: string) => void;
  onLoadSampleSong: (song: { lyrics: string; language: string; title: string; artist: string; languages?: string }) => void;
  isLoading?: boolean;
  currentLanguage: string;
  onLanguageChange: (language: string) => void;
}

/** Languages that have sample songs get a chip; every language can be pasted. */
const SAMPLE_LANGUAGES = Object.keys(SAMPLE_SONGS_BY_LANGUAGE);
const PASTE_LANGUAGES = ['Spanish', 'Icelandic', 'Japanese', 'English', 'French', 'German', 'Korean', 'Dutch'];
const LUX_SONGS = LUX_ALBUM_SONGS.filter(song => song.lyrics?.trim());

/**
 * Start screen: songs first, then one paste box. Song language (chips) and the
 * pasted text's language (dropdown in the paste box) are separate choices.
 */
export function ContentUploader({
  onContentSubmit,
  onLoadSampleSong,
  isLoading = false,
  currentLanguage,
  onLanguageChange,
}: ContentUploaderProps) {
  const [plainText, setPlainText] = useState<string>("");
  const [browseLanguage, setBrowseLanguage] = useState<string>(
    SAMPLE_LANGUAGES.includes(currentLanguage) ? currentLanguage : 'Spanish'
  );
  const [showLuxAlbum, setShowLuxAlbum] = useState(false);
  const { toast } = useToast();
  const { setTheme } = useTheme();

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!plainText.trim()) return;
    onContentSubmit(plainText, currentLanguage, "Pasted Content");
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.type !== "text/plain") {
      toast({ title: "Invalid File Type", description: "Please upload a plain text (.txt) file.", variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const fileContent = event.target?.result as string;
      onContentSubmit(fileContent, currentLanguage, file.name.replace(/\.[^/.]+$/, ""));
    };
    reader.readAsText(file);
  };

  const openLuxAlbum = (open: boolean) => {
    setShowLuxAlbum(open);
    setTheme(open ? 'lux' : 'default');
  };

  const handleLuxSongClick = (song: typeof LUX_ALBUM_SONGS[0]) => {
    onLoadSampleSong({
      lyrics: song.lyrics,
      language: song.languages.split(',')[0].trim(),
      title: song.title,
      artist: song.artist,
      languages: song.languages,
    });
  };

  const songButtonClass = "w-full h-auto min-h-11 py-2.5 justify-start text-left whitespace-normal";

  if (showLuxAlbum) {
    return (
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => openLuxAlbum(false)} disabled={isLoading} className="-ml-2">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> All songs
            </Button>
          </div>
          <div>
            <h2 className="font-semibold text-lg">Rosalía · LUX</h2>
            <p className="text-sm text-muted-foreground">Each song mixes several languages.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {LUX_SONGS.map((song) => (
              <Button
                key={song.title}
                onClick={() => handleLuxSongClick(song)}
                disabled={isLoading}
                variant="outline"
                className={cn(songButtonClass, "flex-col items-start")}
              >
                <span className="font-semibold text-sm">{song.title}</span>
                <span className="text-xs text-muted-foreground font-normal">{song.languages}</span>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-8 pt-6">
        <section className="space-y-4" aria-labelledby="pick-song-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="pick-song-heading" className="font-semibold text-lg">Pick a song</h2>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Song language">
              {SAMPLE_LANGUAGES.map(lang => (
                <Button
                  key={lang}
                  size="sm"
                  variant={browseLanguage === lang ? "default" : "outline"}
                  aria-pressed={browseLanguage === lang}
                  onClick={() => setBrowseLanguage(lang)}
                  disabled={isLoading}
                  className="h-8 rounded-full px-3 text-xs"
                >
                  {lang}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SAMPLE_SONGS_BY_LANGUAGE[browseLanguage].map((song) => (
              <Button
                key={song.title}
                onClick={() => onLoadSampleSong(song)}
                disabled={isLoading}
                variant="outline"
                className={songButtonClass}
              >
                <Music className="mr-2 h-4 w-4 shrink-0 text-primary" />
                <span className="font-semibold text-sm">{song.title}</span>
                <span className="ml-auto pl-2 text-xs text-muted-foreground font-normal">{song.artist}</span>
              </Button>
            ))}
            {browseLanguage === 'Spanish' && LUX_SONGS.length > 0 && (
              <Button
                onClick={() => openLuxAlbum(true)}
                disabled={isLoading}
                variant="outline"
                className={songButtonClass}
              >
                <Disc3 className="mr-2 h-4 w-4 shrink-0 text-primary" />
                <span className="font-semibold text-sm">Rosalía · LUX album</span>
                <span className="ml-auto pl-2 text-xs text-muted-foreground font-normal">{LUX_SONGS.length} songs</span>
              </Button>
            )}
          </div>
        </section>

        <form onSubmit={handleTextSubmit} className="space-y-3 border-t border-border/50 pt-6" aria-labelledby="paste-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="paste-heading" className="font-semibold text-lg">Or paste your own</h2>
            <div className="flex items-center gap-2">
              <Label htmlFor="paste-language" className="text-xs text-muted-foreground">Language</Label>
              <Select value={currentLanguage} onValueChange={onLanguageChange} disabled={isLoading}>
                <SelectTrigger id="paste-language" className="h-8 w-[140px] text-xs">
                  <SelectValue placeholder="Language" />
                </SelectTrigger>
                <SelectContent>
                  {PASTE_LANGUAGES.map(lang => <SelectItem key={lang} value={lang}>{lang}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Textarea
            id="paste-text-area"
            placeholder="Paste lyrics or a short story…"
            value={plainText}
            onChange={(e) => setPlainText(e.target.value)}
            rows={5}
            className="bg-background"
            disabled={isLoading}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Label htmlFor="file-upload" className="text-xs text-muted-foreground cursor-pointer hover:text-primary underline-offset-4 hover:underline">
              or upload a .txt file
            </Label>
            <Input id="file-upload" type="file" accept=".txt" onChange={handleFileChange} className="sr-only" disabled={isLoading} />
            <Button type="submit" disabled={isLoading || !plainText.trim()}>
              {isLoading ? "Loading…" : "Start reading"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
