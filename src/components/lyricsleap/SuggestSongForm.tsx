"use client";

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { suggestSong } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { TEXT_LANGUAGES } from '@/lib/languages';

const EMPTY = { title: '', artist: '', lyrics: '', email: '' };

/** Public form: artist, title, language, and the lyrics if the song is cleared to publish. */
export function SuggestSongForm() {
  const [fields, setFields] = useState(EMPTY);
  const [language, setLanguage] = useState<string>('Spanish');
  const [cleared, setCleared] = useState(false);
  const [website, setWebsite] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<'saved' | 'listed' | null>(null);

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setFields((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const res = await suggestSong({ ...fields, language, cleared }, website);
      if ('error' in res) setError(res.error);
      else setDone(res.result);
    } catch {
      setError('Could not send your suggestion. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  const startAnother = () => {
    setFields(EMPTY);
    setCleared(false);
    setDone(null);
  };

  if (done) {
    return (
      <Card>
        <CardContent className="space-y-4 pt-6" role="status">
          <h1 className="text-lg font-semibold">{done === 'listed' ? 'We already have this one' : 'Thanks for the suggestion'}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {done === 'listed'
              ? 'You can find it under “Pick a song” on the start screen.'
              : 'Every song is checked first. If it’s approved, it appears under “Pick a song”.'}
            {done === 'saved' && !cleared && ' To read it now, paste the lyrics on the start screen. They won’t be published.'}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild><Link href="/">Go to the start screen</Link></Button>
            <Button variant="outline" onClick={startAnother}>Suggest another</Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <h1 className="text-lg font-semibold">Suggest a song</h1>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="suggest-artist">Artist</Label>
              <Input id="suggest-artist" value={fields.artist} onChange={set('artist')} maxLength={200} required disabled={sending} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="suggest-title">Song title</Label>
              <Input id="suggest-title" value={fields.title} onChange={set('title')} maxLength={200} required disabled={sending} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="suggest-language">Language</Label>
            <Select value={language} onValueChange={setLanguage} disabled={sending}>
              <SelectTrigger id="suggest-language" className="sm:w-[220px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TEXT_LANGUAGES.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-start gap-3 py-1">
            <Checkbox id="suggest-cleared" checked={cleared} onCheckedChange={(v) => setCleared(v === true)} disabled={sending} className="mt-0.5 h-5 w-5" />
            <Label htmlFor="suggest-cleared" className="cursor-pointer text-sm font-normal leading-relaxed">
              This song is cleared to publish: I wrote it, I have permission, or it&apos;s in the public domain.
            </Label>
          </div>

          {cleared ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="suggest-lyrics">Lyrics</Label>
                <Textarea id="suggest-lyrics" value={fields.lyrics} onChange={set('lyrics')} rows={10} maxLength={20000} required className="bg-background text-base leading-relaxed" disabled={sending} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="suggest-email">Email (optional)</Label>
                <Input id="suggest-email" type="email" value={fields.email} onChange={set('email')} maxLength={200} disabled={sending} />
                <p className="text-xs text-muted-foreground">Only used if there&apos;s a question about this song. Never shown publicly.</p>
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">Not sure? Leave it unchecked and send just the artist and title.</p>
          )}

          {/* Hidden from people; bots that fill it in are ignored. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor="suggest-website">Website</label>
            <input id="suggest-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={sending}>{sending ? 'Sending…' : 'Send suggestion'}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
