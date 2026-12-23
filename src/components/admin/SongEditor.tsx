"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { declineSuggestion, finishPreparing, prepareSongPart, publishSong, removeSong, saveSong } from '@/app/admin/songs/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { TEXT_LANGUAGES } from '@/lib/languages';
import { STATUS_LABELS, type LibrarySong } from '@/lib/library/library-song';

const PARALLEL_PARTS = 3;

/** Add or edit one library song. Without `song` it is a new one. */
export function SongEditor({ song }: { song?: LibrarySong }) {
  const router = useRouter();
  const [title, setTitle] = useState(song?.title ?? '');
  const [artist, setArtist] = useState(song?.artist ?? '');
  const [language, setLanguage] = useState(song?.language ?? 'Spanish');
  const [lyrics, setLyrics] = useState(song?.lyrics ?? '');
  const [status, setStatus] = useState(song?.status ?? 'draft');
  const published = status === 'published';
  const waiting = status === 'waiting';
  const [version, setVersion] = useState(song?.version ?? 0);
  const [preparedVersion, setPreparedVersion] = useState(song?.preparedVersion ?? 0);
  const [saved, setSaved] = useState({ title, artist, language, lyrics });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dirty = title !== saved.title || artist !== saved.artist || language !== saved.language || lyrics !== saved.lyrics;

  const run = async (label: string, work: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    setNotice(null);
    try {
      await work();
    } catch {
      setError('Something went wrong. Check your connection and try again.');
    } finally {
      setBusy(null);
    }
  };

  /** Translates the song part by part and keeps the answers, so readers never wait for them. */
  const prepare = async (slug: string, forVersion: number) => {
    setBusy('Saving translations…');
    const first = await prepareSongPart(slug, 0);
    if ('error' in first) return setError(first.error);
    let next = 1;
    let done = 1;
    let failed: string | null = null;
    const worker = async () => {
      while (next < first.parts && !failed) {
        const part = next++;
        const res = await prepareSongPart(slug, part);
        if ('error' in res) failed = res.error;
        else setBusy(`Saving translations… ${++done} of ${first.parts}`);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_PARTS }, worker));
    if (failed) return setError(`Some translations were not saved. Readers can still open the song. ${failed}`);
    const finished = await finishPreparing(slug, forVersion);
    if ('error' in finished) return setError(finished.error);
    setPreparedVersion(forVersion);
    setNotice('Saved. Translations are ready for readers.');
  };

  /** Saves the form; returns the song's slug and version, or null after showing the error. */
  const save = async () => {
    const values = { title, artist, language, lyrics };
    const res = await saveSong(song?.slug ?? null, values);
    if ('error' in res) {
      setError(res.error);
      return null;
    }
    setSaved(values);
    setVersion(res.version);
    setPreparedVersion(res.preparedVersion);
    return res;
  };

  const handleSave = () => run('Saving…', async () => {
    const res = await save();
    if (!res) return;
    if (!song) return router.replace(`/admin/songs/${res.slug}`);
    if (published && res.version !== res.preparedVersion) await prepare(res.slug, res.version);
    else setNotice('Saved.');
  });

  const handlePublish = () => run('Publishing…', async () => {
    if (!song) return;
    const res = dirty ? await save() : { slug: song.slug, version, preparedVersion };
    if (!res) return;
    const live = await publishSong(song.slug, true);
    if ('error' in live) return setError(live.error);
    setStatus('published');
    if (res.version !== res.preparedVersion) await prepare(res.slug, res.version);
    else setNotice('Published.');
  });

  const handleUnpublish = () => run('Unpublishing…', async () => {
    if (!song) return;
    const res = await publishSong(song.slug, false);
    if ('error' in res) return setError(res.error);
    setStatus('draft');
    setNotice('Unpublished. Only you can open it now.');
  });

  const handleDecline = () => run('Declining…', async () => {
    if (!song) return;
    const res = await declineSuggestion(song.slug);
    if ('error' in res) return setError(res.error);
    router.replace('/admin/songs');
  });

  const handleDelete = () => run('Deleting…', async () => {
    if (!song) return;
    const res = await removeSong(song.slug);
    if ('error' in res) return setError(res.error);
    router.replace('/admin/songs');
  });

  const needsPreparing = published && !dirty && version !== preparedVersion;

  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold font-headline">{song ? saved.title : 'Add a song'}</h1>
        {song && <Badge variant={published ? 'default' : 'secondary'}>{STATUS_LABELS[status]}</Badge>}
      </div>

      {song && song.requests > 0 && status !== 'declined' && (
        <div className="space-y-1 rounded-lg border border-border/50 p-4 text-sm">
          <p>
            {song.cleared
              ? 'The submitter says this song is cleared to publish. That is their word, so check when in doubt.'
              : 'A request only: the submitter did not say it is cleared, so no lyrics came with it.'}
          </p>
          <p className="text-muted-foreground">
            Suggested {song.requests === 1 ? 'once' : `${song.requests} times`}
            {song.email && <> · <a href={`mailto:${song.email}`} className="text-primary hover:underline">{song.email}</a></>}
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="song-title">Title</Label>
          <Input id="song-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} disabled={!!busy} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="song-artist">Artist</Label>
          <Input id="song-artist" value={artist} onChange={(e) => setArtist(e.target.value)} maxLength={200} disabled={!!busy} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="song-language">Language</Label>
        <Select value={language} onValueChange={setLanguage} disabled={!!busy}>
          <SelectTrigger id="song-language" className="sm:w-[220px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {TEXT_LANGUAGES.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="song-lyrics">Lyrics</Label>
        <Textarea
          id="song-lyrics"
          value={lyrics}
          onChange={(e) => setLyrics(e.target.value)}
          rows={16}
          maxLength={20000}
          className="bg-background text-base leading-relaxed"
          disabled={!!busy}
        />
        <p className="text-xs text-muted-foreground">
          Publish lyrics only if they are cleared: yours, used with permission, or in the public domain.
        </p>
      </div>

      <div aria-live="polite" className="min-h-5 text-sm">
        {error ? <p className="text-destructive">{error}</p>
          : <p className="text-muted-foreground">{busy ?? notice ?? (dirty && song ? 'You have unsaved changes.' : '')}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={song ? 'outline' : 'default'} disabled={!!busy || !dirty}>
          {song ? 'Save changes' : 'Save draft'}
        </Button>
        {song && (
          <>
            {!dirty && saved.lyrics && (
              <Button asChild variant="outline">
                <Link href={`/?song=${song.slug}`} target="_blank">{published ? 'Open' : 'Preview'}</Link>
              </Button>
            )}
            {needsPreparing && !busy && (
              <Button type="button" variant="outline" onClick={() => run('Saving translations…', () => prepare(song.slug, version))}>
                Save translations
              </Button>
            )}
            {published
              ? <Button type="button" variant="outline" onClick={handleUnpublish} disabled={!!busy}>Unpublish</Button>
              : <Button type="button" onClick={handlePublish} disabled={!!busy || !lyrics.trim()}>{waiting ? 'Approve and publish' : 'Publish'}</Button>}
            {waiting && <Button type="button" variant="outline" onClick={handleDecline} disabled={!!busy}>Decline</Button>}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button type="button" variant="ghost" className="text-destructive sm:ml-auto" disabled={!!busy}>Delete</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete “{saved.title}”?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This removes the song, its lyrics, its saved translations and its AI log entries. It can&apos;t be undone. To only hide it, unpublish it instead.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDelete}>Delete song</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </div>
    </form>
  );
}
