"use client";

import { ArrowUpRight, Zap, Plus, Settings, Shield, Trash2, Share2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '../ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Switch } from '../ui/switch';
import { Label } from '../ui/label';
import { Separator } from '../ui/separator';
import { usePreferences } from '@/contexts/PreferencesContext';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { CitaHeaderLink } from '@/components/cita/CitaHeaderLink';

/** Dani's Spanish conjugation site: a separate app, so it opens beside the song. */
const VERBS_URL = 'https://verbs.lyricsleap.com';

const navLinkClass = (active = false) =>
  cn(
    'inline-flex min-h-10 items-center whitespace-nowrap text-sm font-semibold underline-offset-8 decoration-2 transition-colors duration-200 hover:text-primary',
    active ? 'text-primary underline' : 'text-muted-foreground',
  );

function HeaderNav({ pathname, hideHome, className }: { pathname: string | null; hideHome?: boolean; className?: string }) {
  const onCitas = !!pathname?.startsWith('/cita');
  return (
    <nav aria-label="Main" className={cn('items-center', className)}>
      {!hideHome && (
        <Link href="/" className={navLinkClass(pathname === '/')}>
          Home
        </Link>
      )}
      <CitaHeaderLink active={onCitas} className={navLinkClass(onCitas)} />
      <a href={VERBS_URL} target="_blank" rel="noopener" className={navLinkClass()}>
        Spanish verbs
        <ArrowUpRight className="ml-0.5 h-3.5 w-3.5" aria-hidden />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
      <Link href="/about" className={navLinkClass(pathname === '/about')}>
        About
      </Link>
    </nav>
  );
}

interface LyricsLeapHeaderProps {
  onRestart?: () => void;
  onShare?: () => void;
}

export function LyricsLeapHeader({ onRestart, onShare }: LyricsLeapHeaderProps) {
  const pathname = usePathname();
  const { rememberSession, setRememberSession, forgetLocalData } = usePreferences();
  const { toast } = useToast();
  const showRestartButton = pathname === '/' && onRestart;
  const showShareButton = pathname === '/' && onShare;

  const handleForget = () => {
    forgetLocalData();
    toast({
      title: 'Saved song cleared',
      description: 'It was removed from this browser, and "Remember my song" is now off. This tab stays open, and your saved words stay in palabra cita.',
    });
  };

  return (
    <header className="py-5 px-6 bg-card/80 backdrop-blur-md border-b border-border/30">
      <div className="container mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 sm:gap-3 hover:opacity-90 transition-all duration-200 group">
          <div>
            <Zap className="h-9 w-9 text-primary transition-transform duration-200 group-hover:scale-110 group-hover:rotate-12" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            <span className="text-primary">Lyrics</span><span className="text-foreground/70">Leap</span>
          </h1>
        </Link>

        <div className="flex items-center gap-1 sm:gap-3">
            <HeaderNav pathname={pathname} className="hidden lg:flex gap-8 mr-2" />

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 rounded-full text-foreground/50 hover:bg-primary/10 hover:text-primary transition-colors"
                  aria-label="Privacy & settings"
                  title="Privacy & settings"
                >
                  <Settings className="h-5 w-5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80">
                <div className="space-y-4">
                  <div className="flex items-start gap-2">
                    <Shield className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold">Privacy & Storage</p>
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border/50">
                          {rememberSession ? 'Saved locally' : 'Temporary session'}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        {rememberSession 
                          ? 'Your song is saved on this device for your next visit.'
                          : 'Your song is cleared from this browser when you close the tab.'}{' '}
                        Flashcards you save (palabra cita) stay on this device, unless you sign in there to sync them to
                        your account.
                      </p>
                      <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                        Songs and text you open are sent to an AI (Claude, by Anthropic) to explain them, and a copy
                        is kept on our servers to check quality. Please don&apos;t paste anything private.
                      </p>
                      <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                        We count visits (with Cloudflare) and how often songs and features are used, without tracking
                        cookies and without recording who you are.
                      </p>
                    </div>
                  </div>

                  <Separator />

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <Label htmlFor="remember-session" className="text-sm font-medium">
                        Remember my song
                      </Label>
                      <p className="text-[11px] text-muted-foreground mt-1 leading-tight">
                        Keep my song here after I close the browser.
                      </p>
                    </div>
                    <Switch
                      id="remember-session"
                      checked={rememberSession}
                      onCheckedChange={setRememberSession}
                    />
                  </div>

                  <Separator />

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleForget}
                    className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10 h-8"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Clear saved song
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            {showShareButton && (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={onShare}
                    className="h-10 rounded-full px-3 text-foreground/70 hover:bg-primary/10 hover:text-primary transition-colors"
                    aria-label="Copy a link to this song"
                    title="Copy a link to this song"
                >
                    <Share2 className="h-4 w-4 sm:mr-2" />
                    <span className="hidden sm:inline">Share</span>
                </Button>
            )}

            {showRestartButton && (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={onRestart}
                    className="h-10 rounded-full px-3 text-primary hover:bg-primary/10 hover:text-primary transition-colors"
                    aria-label="Start over with a new song"
                    title="Start over with a new song"
                >
                    <Plus className="h-4 w-4 sm:mr-2" />
                    <span className="hidden sm:inline">New song</span>
                </Button>
            )}
        </div>
      </div>
      {/* Phones and tablets: the same links in a row of their own. The logo is the way home. */}
      <HeaderNav pathname={pathname} hideHome className="container mx-auto mt-2 -mb-3 flex justify-between gap-4 sm:justify-start sm:gap-8 lg:hidden" />
    </header>
  );
}
